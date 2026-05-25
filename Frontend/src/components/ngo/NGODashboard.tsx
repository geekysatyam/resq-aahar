import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Truck, Clock, Upload, AlertTriangle, Star, Settings2 } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { useToast } from "@/hooks/use-toast";
import { api, apiBase } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { connectSocket, disconnectSocket } from "@/lib/socket";
import { KPIStatCard } from "@/components/shared/KPIStatCard";
import { GamificationPanel } from "@/components/shared/GamificationPanel";
import { DashboardSection } from "@/components/shared/DashboardSection";

const FOOD_TYPES = ["VEG", "NON_VEG", "BAKED", "PACKAGED", "COOKED"] as const;
type FoodType = (typeof FOOD_TYPES)[number];

type Inbound = {
  id: string;
  dropoff_otp: string | null;
  status: string;
  claimed_at: string;
  donation_id: string;
  donation_status: string;
  driver_name: string;
  completed_at?: string | null;
  volunteer_id?: string | null;
  ai_payload: { items?: { name?: string }[] };
};

type NGOView = "journey" | "inbound" | "stats" | "profile";

export const NGODashboard = ({ view = "journey" }: { view?: NGOView }) => {
  const { user, refreshMe } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [otpFlash, setOtpFlash] = useState<Record<string, string>>({});

  // Rate volunteer state
  const [rateTarget, setRateTarget] = useState<Inbound | null>(null);
  const [ratings, setRatings] = useState({ punctuality: 5, condition: 5, behaviour: 5 });

  // Food prefs edit state
  const [foodPrefs, setFoodPrefs] = useState<FoodType[]>([]);
  const [foodPrefsOpen, setFoodPrefsOpen] = useState(false);

  // Operating hours edit state
  const [hoursOpen, setHoursOpen] = useState(false);
  const [hoursForm, setHoursForm] = useState({ open: "09:00", close: "21:00" });

  const receiving = user?.capacity_status ?? true;
  const shortageMode = user?.shortage_mode ?? false;

  useEffect(() => {
    setFoodPrefs((user?.food_type_preferences as FoodType[]) ?? ["VEG", "BAKED", "COOKED"]);
    setHoursForm({
      open: user?.operating_hours?.open ?? "09:00",
      close: user?.operating_hours?.close ?? "21:00",
    });
  }, [user?.food_type_preferences, user?.operating_hours]);

  const capMut = useMutation({
    mutationFn: (v: boolean) =>
      api("/api/me/capacity", { method: "PATCH", body: JSON.stringify({ capacity_status: v }) }),
    onSuccess: async () => { await refreshMe(); toast({ title: "Capacity updated" }); },
    onError: (e: Error) => toast({ title: "Update failed", description: e.message, variant: "destructive" }),
  });

  const shortageMut = useMutation({
    mutationFn: (v: boolean) =>
      api("/api/me/shortage", { method: "PATCH", body: JSON.stringify({ shortage_mode: v }) }),
    onSuccess: async () => {
      await refreshMe();
      toast({ title: shortageMode ? "Shortage mode disabled" : "Shortage mode enabled — volunteers notified" });
    },
    onError: (e: Error) => toast({ title: "Update failed", description: e.message, variant: "destructive" }),
  });

  const resetMut = useMutation({
    mutationFn: () => api("/api/me/inventory-reset", { method: "PATCH" }),
    onSuccess: async () => { await refreshMe(); toast({ title: "Inventory marked as distributed" }); },
    onError: (e: Error) => toast({ title: "Reset failed", description: e.message, variant: "destructive" }),
  });

  const savePrefs = useMutation({
    mutationFn: (prefs: string[]) =>
      api("/api/me/profile", { method: "PATCH", body: JSON.stringify({ food_type_preferences: prefs }) }),
    onSuccess: async () => {
      await refreshMe();
      setFoodPrefsOpen(false);
      toast({ title: "Food preferences saved" });
    },
    onError: (e: Error) => toast({ title: "Save failed", description: e.message, variant: "destructive" }),
  });

  const saveHours = useMutation({
    mutationFn: (hours: { open: string; close: string }) =>
      api("/api/me/profile", { method: "PATCH", body: JSON.stringify({ operating_hours: hours }) }),
    onSuccess: async () => {
      await refreshMe();
      setHoursOpen(false);
      toast({ title: "Operating hours saved" });
    },
    onError: (e: Error) => toast({ title: "Save failed", description: e.message, variant: "destructive" }),
  });

  const rateVolunteer = useMutation({
    mutationFn: ({ deliveryId, r }: { deliveryId: string; r: typeof ratings }) =>
      api(`/api/deliveries/${deliveryId}/rate-volunteer`, {
        method: "POST",
        body: JSON.stringify(r),
      }),
    onSuccess: () => {
      setRateTarget(null);
      toast({ title: "Rating submitted — thank you!" });
    },
    onError: (e: Error) => toast({ title: "Rating failed", description: e.message, variant: "destructive" }),
  });

  const kycOk = user?.kyc_status === "APPROVED";

  const { data: inbound = [] } = useQuery({
    queryKey: ["deliveries", "inbound-ngo"],
    queryFn: () => api<Inbound[]>("/api/deliveries/inbound-ngo"),
    enabled: !!user && user.role === "ngo" && kycOk,
    refetchInterval: 20_000,
  });

  useEffect(() => {
    if (!user?.id || user.role !== "ngo" || !kycOk) return;
    const s = connectSocket();
    if (!s) return;
    const onOtp = (payload: { deliveryId: string; otp: string }) => {
      setOtpFlash((m) => ({ ...m, [payload.deliveryId]: payload.otp }));
      toast({ title: "Drop-off OTP", description: `Code: ${payload.otp} (tell driver)` });
      qc.invalidateQueries({ queryKey: ["deliveries", "inbound-ngo"] });
    };
    const onSpoil = () => {
      toast({ title: "Alert", description: "A donation in transit was marked spoiled.", variant: "destructive" });
    };
    const onShortage = (payload: { ngo_id: string; name: string }) => {
      if (payload.ngo_id !== user.id)
        toast({ title: "Shortage alert", description: `${payload.name} has enabled shortage mode.`, variant: "destructive" });
    };
    s.on("dropoff_otp_ready", onOtp);
    s.on("donation_spoiled", onSpoil);
    s.on("ngo_shortage", onShortage);
    return () => {
      s.off("dropoff_otp_ready", onOtp);
      s.off("donation_spoiled", onSpoil);
      s.off("ngo_shortage", onShortage);
      disconnectSocket();
    };
  }, [user?.id, user?.role, qc, kycOk]);

  const kycUpload = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append("document", file);
      return api<{ kyc_doc_url: string }>("/api/kyc/document", { method: "POST", body: fd });
    },
    onSuccess: async () => { await refreshMe(); toast({ title: "Document uploaded", description: "Pending admin review." }); },
    onError: (e: Error) => toast({ title: "Upload failed", description: e.message, variant: "destructive" }),
  });

  const capacityUsed = user ? Math.round(((user.current_inventory_kg ?? 0) / (user.max_capacity_kg || 1)) * 100) : 0;
  const capacityData = [
    { name: "Used", value: capacityUsed },
    { name: "Free", value: 100 - capacityUsed },
  ];

  const kycLabel =
    user?.kyc_status === "APPROVED"
      ? "Verified NGO"
      : user?.kyc_status === "REJECTED"
        ? `KYC rejected${user?.kyc_rejection_reason ? ` — ${user.kyc_rejection_reason}` : " — re-upload"}`
        : "KYC pending";
  const inboundCompleted = inbound.filter((d) => d.status === "DELIVERED").length;
  const healthDays = Math.max(1, Math.round(((user?.max_capacity_kg ?? 500) - (user?.current_inventory_kg ?? 0)) / 20));

  const rateableDeliveries = inbound.filter((d) => {
    if (d.status !== "DELIVERED" || !d.volunteer_id) return false;
    if (!d.completed_at) return true;
    const hoursAgo = (Date.now() - new Date(d.completed_at).getTime()) / 3_600_000;
    return hoursAgo <= 2;
  });

  if (!kycOk) {
    return (
      <div className="space-y-6">
        <div className="p-4 rounded-xl bg-gradient-to-r from-secondary/10 to-primary/10 border">
          <h2 className="text-lg font-bold">{user?.name ?? "NGO"}</h2>
          <p className="text-sm text-muted-foreground">{kycLabel}</p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Upload className="h-4 w-4" /> Verification Required
            </CardTitle>
            <CardDescription>
              {user?.kyc_status === "REJECTED"
                ? "Your KYC was rejected. Please re-upload valid documents."
                : "Upload your registration document so an admin can verify your NGO."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Input
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) kycUpload.mutate(f);
              }}
            />
            {user?.kyc_doc_url && (
              <a
                href={user.kyc_doc_url.startsWith("http") ? user.kyc_doc_url : `${apiBase}${user.kyc_doc_url}`}
                className="text-xs text-primary underline mt-2 inline-block"
                target="_blank"
                rel="noreferrer"
              >
                View uploaded file
              </a>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── Header with capacity + shortage toggles ──────────────────────────── */}
      <div className="p-4 rounded-xl bg-gradient-to-r from-secondary/10 to-primary/10 border space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-lg font-bold">{user?.name ?? "NGO"}</h2>
            <p className="text-sm text-muted-foreground">{kycLabel}</p>
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Receiving</span>
              <Switch
                checked={receiving}
                onCheckedChange={(v) => capMut.mutate(v)}
                disabled={capMut.isPending}
              />
            </div>
            <div className="flex items-center gap-2">
              {shortageMode && <AlertTriangle className="h-4 w-4 text-amber-500" />}
              <span className="text-xs text-muted-foreground">Shortage Mode</span>
              <Switch
                checked={shortageMode}
                onCheckedChange={(v) => shortageMut.mutate(v)}
                disabled={shortageMut.isPending}
                className="data-[state=checked]:bg-amber-500"
              />
            </div>
          </div>
        </div>
        {shortageMode && (
          <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-400 rounded-lg px-3 py-2 border border-amber-200 dark:border-amber-800">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            Shortage mode is ON — nearby volunteers and donors are alerted to prioritize your NGO.
          </div>
        )}
      </div>

      {/* ── Rate volunteer prompt ─────────────────────────────────────────────── */}
      {rateableDeliveries.length > 0 && (
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Star className="h-4 w-4 text-primary" /> Rate your recent driver
            </CardTitle>
            <CardDescription>Rate within 2 hours of delivery to keep feedback relevant.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {rateableDeliveries.map((d) => (
              <div key={d.id} className="flex items-center justify-between gap-2">
                <p className="text-sm">{d.driver_name}</p>
                <Button size="sm" onClick={() => { setRateTarget(d); setRatings({ punctuality: 5, condition: 5, behaviour: 5 }); }}>
                  Rate
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {(view === "journey" || view === "stats") && (
        <GamificationPanel
          streakDays={user?.streak_days ?? 0}
          level={user?.level ?? 1}
          badges={user?.badges ?? []}
          weeklyProgress={user?.weekly_progress ?? 0}
          weeklyGoal={user?.weekly_goal ?? 100}
          quests={[
            { label: "Keep receiving enabled", done: !!receiving },
            { label: "Process one inbound", done: inboundCompleted > 0 },
            { label: "Stay under 80% capacity", done: capacityUsed < 80 },
          ]}
        />
      )}

      {(view === "journey" || view === "stats") && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <KPIStatCard icon={Truck} label="Inbound active" value={inbound.length} subtitle="Drivers currently approaching" />
          <KPIStatCard icon={Clock} tone="secondary" label="Capacity health" value={`${healthDays} days`} subtitle="Estimated until full" />
          <KPIStatCard icon={Upload} label="Impact today" value={inboundCompleted} subtitle="Completed inbound deliveries" />
        </div>
      )}

      {view === "profile" && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Organization profile</CardTitle>
              <CardDescription>Manage verification status and registration document.</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground space-y-1">
              <p><span className="font-medium text-foreground">Name:</span> {user?.name ?? "NGO"}</p>
              <p><span className="font-medium text-foreground">Status:</span> {kycLabel}</p>
              {user?.trust_score != null && (
                <p><span className="font-medium text-foreground">Trust Score:</span> {user.trust_score} / 5</p>
              )}
              {user?.beneficiary_count != null && (
                <p><span className="font-medium text-foreground">Beneficiaries:</span> {user.beneficiary_count}</p>
              )}
            </CardContent>
          </Card>

          {/* Food preferences */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Settings2 className="h-4 w-4" /> Food Type Preferences
                </CardTitle>
                <Button size="sm" variant="outline" onClick={() => setFoodPrefsOpen(true)}>Edit</Button>
              </div>
              <CardDescription>Volunteers and donors see which food types you accept.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {((user?.food_type_preferences ?? []) as string[]).length === 0 ? (
                  <p className="text-xs text-muted-foreground">No preferences set.</p>
                ) : (
                  ((user?.food_type_preferences ?? []) as string[]).map((f) => (
                    <Badge key={f} variant="secondary" className="text-xs">{f}</Badge>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Operating hours */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Clock className="h-4 w-4" /> Operating Hours
                </CardTitle>
                <Button size="sm" variant="outline" onClick={() => setHoursOpen(true)}>Edit</Button>
              </div>
              <CardDescription>Shown to volunteers when selecting a drop-off NGO.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm">
                {user?.operating_hours?.open ?? "09:00"} — {user?.operating_hours?.close ?? "21:00"}
              </p>
            </CardContent>
          </Card>

          {user?.kyc_status !== "APPROVED" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Upload className="h-4 w-4" /> Registration document
                </CardTitle>
                <CardDescription>
                  Upload proof so an admin can verify your NGO.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Input
                  type="file"
                  accept="image/*,.pdf"
                  capture="environment"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) kycUpload.mutate(f);
                  }}
                />
                {user?.kyc_doc_url && (
                  <a
                    href={user.kyc_doc_url.startsWith("http") ? user.kyc_doc_url : `${apiBase}${user.kyc_doc_url}`}
                    className="text-xs text-primary underline mt-2 inline-block"
                    target="_blank"
                    rel="noreferrer"
                  >
                    View uploaded file
                  </a>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}

      {(view === "inbound" || view === "stats") && (
        <div className="grid md:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Storage Capacity</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-center">
              <ResponsiveContainer width={140} height={140}>
                <PieChart>
                  <Pie
                    data={capacityData}
                    innerRadius={45}
                    outerRadius={60}
                    dataKey="value"
                    startAngle={90}
                    endAngle={-270}
                  >
                    <Cell fill={capacityUsed >= 90 ? "hsl(0,70%,50%)" : capacityUsed >= 70 ? "hsl(35,90%,50%)" : "hsl(145,60%,30%)"} />
                    <Cell fill="hsl(30,10%,90%)" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="ml-4 space-y-2">
                <div>
                  <p className="text-2xl font-bold">{capacityUsed}%</p>
                  <p className="text-xs text-muted-foreground">{user?.current_inventory_kg ?? 0} kg / {user?.max_capacity_kg ?? 500} kg</p>
                </div>
                <Button size="sm" variant="outline" disabled={resetMut.isPending} onClick={() => resetMut.mutate()}>
                  Mark Inventory Distributed
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Truck className="h-4 w-4" /> Inbound drivers
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {inbound.length === 0 && (
                <p className="text-sm text-muted-foreground">No active inbound deliveries.</p>
              )}
              {inbound.map((d) => {
                const food = d.ai_payload?.items?.map((i) => i.name).join(", ") || "Food";
                const showOtp = d.dropoff_otp || otpFlash[d.id];
                return (
                  <div key={d.id} className="flex items-center gap-3 p-2 rounded-lg border">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{d.driver_name}</p>
                      <p className="text-xs text-muted-foreground">{food}</p>
                      {showOtp && (
                        <p className="text-lg font-mono font-bold text-primary mt-1">OTP: {showOtp}</p>
                      )}
                    </div>
                    <Badge variant="outline" className="flex items-center gap-1 shrink-0">
                      <Clock className="h-3 w-3" /> {d.status}
                    </Badge>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}

      {view === "inbound" && (
        <DashboardSection title="Recent inbound" description="Live view of active drivers and drop-off OTPs.">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Driver</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>OTP</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {inbound.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="text-xs">{d.driver_name}</TableCell>
                  <TableCell className="text-xs">{d.status}</TableCell>
                  <TableCell className="text-xs font-mono">
                    {d.dropoff_otp || otpFlash[d.id] || "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DashboardSection>
      )}

      {/* ── Food preferences dialog ───────────────────────────────────────────── */}
      <Dialog open={foodPrefsOpen} onOpenChange={setFoodPrefsOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Food Type Preferences</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {FOOD_TYPES.map((ft) => (
              <div key={ft} className="flex items-center gap-3">
                <Checkbox
                  id={`ft-${ft}`}
                  checked={foodPrefs.includes(ft)}
                  onCheckedChange={(checked) => {
                    setFoodPrefs((prev) =>
                      checked ? [...prev, ft] : prev.filter((x) => x !== ft)
                    );
                  }}
                />
                <Label htmlFor={`ft-${ft}`} className="cursor-pointer">{ft}</Label>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFoodPrefsOpen(false)}>Cancel</Button>
            <Button disabled={savePrefs.isPending} onClick={() => savePrefs.mutate(foodPrefs)}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Operating hours dialog ───────────────────────────────────────────── */}
      <Dialog open={hoursOpen} onOpenChange={setHoursOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Operating Hours</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="space-y-1">
              <Label htmlFor="hours-open">Opens</Label>
              <Input
                id="hours-open"
                type="time"
                value={hoursForm.open}
                onChange={(e) => setHoursForm((h) => ({ ...h, open: e.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="hours-close">Closes</Label>
              <Input
                id="hours-close"
                type="time"
                value={hoursForm.close}
                onChange={(e) => setHoursForm((h) => ({ ...h, close: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHoursOpen(false)}>Cancel</Button>
            <Button disabled={saveHours.isPending} onClick={() => saveHours.mutate(hoursForm)}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Rate volunteer dialog ─────────────────────────────────────────────── */}
      <Dialog open={!!rateTarget} onOpenChange={(open) => { if (!open) setRateTarget(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Rate {rateTarget?.driver_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {(["punctuality", "condition", "behaviour"] as const).map((axis) => (
              <div key={axis} className="space-y-1">
                <Label className="capitalize">{axis} (1–5)</Label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((v) => (
                    <button
                      key={v}
                      onClick={() => setRatings((r) => ({ ...r, [axis]: v }))}
                      className={`h-8 w-8 rounded-full border text-xs font-bold transition-colors ${
                        ratings[axis] >= v
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-muted-foreground"
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRateTarget(null)}>Cancel</Button>
            <Button
              disabled={rateVolunteer.isPending}
              onClick={() => { if (rateTarget) rateVolunteer.mutate({ deliveryId: rateTarget.id, r: ratings }); }}
            >
              Submit rating
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
