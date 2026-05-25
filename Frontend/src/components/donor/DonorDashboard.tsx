import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import QRCode from "react-qr-code";
import { GamificationHeader } from "@/components/shared/GamificationHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Camera, Utensils, Leaf, TrendingUp, Clock, Truck, CheckCircle2, Package } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { api, apiBase } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { donorRankFromPoints } from "@/lib/gamification";
import { DashboardSection } from "@/components/shared/DashboardSection";
import { KPIStatCard } from "@/components/shared/KPIStatCard";
import { GamificationPanel } from "@/components/shared/GamificationPanel";
import { useLocationPermission } from "@/hooks/useLocationPermission";
import { APP_CONSTRAINTS } from "@/config/appConstraints";

type DonationRow = {
  id: string;
  image_url?: string | null;
  ai_payload: { items?: { name?: string; quantity_estimate?: string }[]; weight_kg?: number };
  status: string;
  created_at: string;
  driver_name?: string | null;
  ngo_name?: string | null;
  delivery_status?: string | null;
  co2_saved?: number | null;
};

type DonorAnalytics = {
  total_food_kg_rescued: number;
  total_co2_saved_kg: number;
  last_6_months: { month: string; foodKg: number }[];
};

function foodLabel(ai: DonationRow["ai_payload"]) {
  const items = ai?.items;
  if (!items?.length) return "Food donation";
  return items.map((i) => [i.name, i.quantity_estimate].filter(Boolean).join(" ")).join(", ");
}

function mapUiStatus(row: DonationRow): "waiting" | "en_route" | "delivered" | "ended" {
  if (row.status === "DELIVERED") return "delivered";
  if (row.status === "PENDING") return "waiting";
  if (row.status === "CANCELLED" || row.status === "SPOILED") return "ended";
  return "en_route";
}

const statusConfig = {
  waiting: { label: "Waiting for Volunteer", icon: Clock, color: "text-primary" },
  en_route: { label: "Volunteer En Route / In Transit", icon: Truck, color: "text-secondary" },
  delivered: { label: "Delivered", icon: CheckCircle2, color: "text-secondary" },
  ended: { label: "Closed", icon: Package, color: "text-muted-foreground" },
};

type DonorView = "journey" | "log" | "stats" | "tracking";

export const DonorDashboard = ({ view = "journey" }: { view?: DonorView }) => {
  const { user, refreshMe } = useAuth();
  const [previewQr, setPreviewQr] = useState<{ donationId: string; raw: string } | null>(null);
  const { toast } = useToast();
  const qc = useQueryClient();
  const locationPermission = useLocationPermission();

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        api("/api/me/location", {
          method: "PATCH",
          body: JSON.stringify({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          }),
        }).catch(() => {});
      },
      () => {},
      { enableHighAccuracy: true, timeout: APP_CONSTRAINTS.permissions.geolocationTimeoutMs }
    );
  }, []);

  const rank = donorRankFromPoints(user?.points ?? 0);

  const { data: donations = [] } = useQuery({
    queryKey: ["donations", "mine"],
    queryFn: () => api<DonationRow[]>("/api/donations/mine"),
    enabled: !!user,
    refetchInterval: 25_000,
  });

  const { data: analytics } = useQuery({
    queryKey: ["donors", "analytics"],
    queryFn: () => api<DonorAnalytics>("/api/donors/analytics"),
    enabled: !!user,
  });

  const createDonation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append("image", file);
      return api<{ donation: DonationRow; pickup_qr_raw: string }>("/api/donations", {
        method: "POST",
        body: fd,
      });
    },
    onSuccess: async (data) => {
      setPreviewQr({ donationId: data.donation.id, raw: data.pickup_qr_raw });
      await refreshMe();
      qc.invalidateQueries({ queryKey: ["donations", "mine"] });
      qc.invalidateQueries({ queryKey: ["donors", "analytics"] });
      toast({ title: "Listed", description: "Volunteers nearby are being notified." });
    },
    onError: (e: Error) => {
      toast({ title: "Upload failed", description: e.message, variant: "destructive" });
    },
  });

  const cancelMut = useMutation({
    mutationFn: (id: string) =>
      api(`/api/donations/${id}/cancel`, { method: "POST", body: JSON.stringify({}) }),
    onSuccess: async (data: { donor_penalty_applied?: boolean }) => {
      await refreshMe();
      qc.invalidateQueries({ queryKey: ["donations", "mine"] });
      qc.invalidateQueries({ queryKey: ["donors", "analytics"] });
      toast({
        title: "Donation cancelled",
        description: data?.donor_penalty_applied
          ? "−15 points applied (volunteer was already assigned)."
          : undefined,
        variant: data?.donor_penalty_applied ? "destructive" : "default",
      });
    },
    onError: (e: Error) => toast({ title: "Cancel failed", description: e.message, variant: "destructive" }),
  });

  const regenerateQrMut = useMutation({
    mutationFn: (id: string) =>
      api<{ pickup_qr_raw: string }>(`/api/donations/${id}/regenerate-pickup-qr`, {
        method: "POST",
        body: JSON.stringify({}),
      }),
    onSuccess: (data, donationId) => {
      setPreviewQr({ donationId, raw: data.pickup_qr_raw });
      toast({ title: "Pickup QR ready", description: "Show this QR to the rider for pickup confirmation." });
    },
    onError: (e: Error) => toast({ title: "QR generation failed", description: e.message, variant: "destructive" }),
  });

  const totals = useMemo(() => {
    const count = donations.length;
    const foodKg = analytics?.total_food_kg_rescued ?? 0;
    const co2 = analytics?.total_co2_saved_kg ?? 0;
    const mealsEst = Math.round(foodKg * 2) || count * 10;
    return { count, meals: mealsEst, co2: Math.round(co2 * 10) / 10 };
  }, [donations.length, analytics]);
  const monthlyTargetKg = 25;
  const monthlyProgressKg = Math.min(monthlyTargetKg, analytics?.total_food_kg_rescued ?? 0);
  const toNextRank = Math.max(0, (rank.nextRankPoints ?? user?.points ?? 0) - (user?.points ?? 0));

  const canCancel = (d: DonationRow) =>
    d.status !== "DELIVERED" &&
    d.status !== "CANCELLED" &&
    d.status !== "SPOILED";

  return (
    <div className="space-y-6">
      <GamificationHeader
        name={user?.name ?? "Donor"}
        badge={rank.badge}
        rank={rank.rank}
        points={user?.points ?? 0}
        nextRankPoints={rank.nextRankPoints}
        nextRank={rank.nextRank}
      />
      {previewQr && (
        <Card className="border-secondary">
          <CardHeader>
            <CardTitle className="text-sm">Pickup QR (show this to rider)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 flex flex-col items-center">
            <div className="bg-white p-2 rounded-lg inline-block shadow-sm">
              <QRCode value={previewQr.raw} size={220} />
            </div>
            <p className="text-xs text-muted-foreground break-all">{previewQr.raw}</p>
            <Button size="sm" variant="outline" className="w-full" onClick={() => setPreviewQr(null)}>
              Dismiss
            </Button>
          </CardContent>
        </Card>
      )}
      {view === "journey" && (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 space-y-4">
          <GamificationPanel
            streakDays={user?.streak_days ?? 0}
            level={user?.level ?? 1}
            badges={user?.badges ?? []}
            weeklyProgress={user?.weekly_progress ?? 0}
            weeklyGoal={user?.weekly_goal ?? 120}
            quests={[
              { label: "Create 2 listings", done: donations.length >= 2 },
              { label: "Complete 1 delivery", done: donations.some((d) => d.status === "DELIVERED") },
              { label: "Avoid cancellations", done: !donations.some((d) => d.status === "CANCELLED") },
            ]}
          />
        </div>
        <div className="xl:col-span-4 space-y-4">
          <KPIStatCard
            icon={TrendingUp}
            label="Next rank goal"
            value={toNextRank}
            subtitle={rank.nextRank ? `${rank.nextRank} in reach` : "Top tier achieved"}
            hint={toNextRank > 0 ? `${toNextRank} more points to rank up` : "You are at the highest donor tier"}
          />
          <KPIStatCard
            icon={Utensils}
            tone="secondary"
            label="Monthly mission"
            value={`${monthlyProgressKg.toFixed(1)} / ${monthlyTargetKg} kg`}
            subtitle="Mission: rescue 25 kg this month"
            hint={monthlyProgressKg >= monthlyTargetKg ? "Mission completed" : "Keep listing to complete mission"}
          />
        </div>
      </div>
      )}

      {view === "stats" && (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KPIStatCard icon={Package} label="Listings" value={totals.count} subtitle="Total donations created" />
        <KPIStatCard
          icon={Utensils}
          tone="secondary"
          label="Food rescued (kg)"
          value={(analytics?.total_food_kg_rescued ?? 0).toFixed(1)}
          subtitle="Lifetime rescued amount"
        />
        <KPIStatCard
          icon={Leaf}
          label="CO2 saved (kg eq.)"
          value={String(totals.co2)}
          subtitle="Estimated climate impact"
        />
      </div>
      )}

      {view === "stats" && (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Leaf className="h-5 w-5 text-primary" /> Food rescued — last 6 months
          </CardTitle>
        </CardHeader>
        <CardContent>
          {analytics?.last_6_months?.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={analytics.last_6_months}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} label={{ value: "kg", angle: -90, position: "insideLeft" }} />
                <Tooltip />
                <Bar dataKey="foodKg" name="Food (kg)" fill="hsl(30,90%,55%)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-muted-foreground">Complete deliveries to see your rescue history here.</p>
          )}
        </CardContent>
      </Card>
      )}

      {view === "tracking" && (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" /> Live Tracking
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {donations.length === 0 && (
            <p className="text-sm text-muted-foreground">No donations yet. List surplus food to get started.</p>
          )}
          {donations.map((d) => {
            const ui = mapUiStatus(d);
            const sc = statusConfig[ui];
            const img = d.image_url?.startsWith("http") ? d.image_url : `${apiBase}${d.image_url}`;
            return (
              <div key={d.id} className="flex items-start gap-3 p-3 rounded-lg border">
                {d.image_url && (
                  <img src={img} alt="" className="h-14 w-14 rounded object-cover shrink-0" />
                )}
                <sc.icon className={`h-5 w-5 mt-0.5 shrink-0 ${sc.color}`} />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm">{foodLabel(d.ai_payload)}</p>
                  <p className="text-xs text-muted-foreground">
                    {ui === "ended"
                      ? d.status === "SPOILED"
                        ? "Spoiled"
                        : d.status === "CANCELLED"
                          ? "Cancelled"
                          : "Closed"
                      : sc.label}
                  </p>
                  {(d.driver_name || d.ngo_name) && (
                    <p className="text-xs mt-1">
                      🚗 {d.driver_name ?? "—"} → {d.ngo_name ?? "—"}
                    </p>
                  )}
                  {d.status === "DELIVERED" && d.co2_saved != null && (
                    <p className="text-xs mt-1 text-secondary">CO₂ saved: {Number(d.co2_saved).toFixed(2)} kg eq.</p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <Badge
                    variant={ui === "delivered" ? "secondary" : ui === "ended" ? "destructive" : "outline"}
                    className="text-xs"
                  >
                    {new Date(d.created_at).toLocaleString()}
                  </Badge>
                  {canCancel(d) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive h-7 text-xs"
                      disabled={cancelMut.isPending}
                      onClick={() => cancelMut.mutate(d.id)}
                    >
                      Cancel
                    </Button>
                  )}
                  {d.status === "CLAIMED" && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="h-7 text-xs"
                      disabled={regenerateQrMut.isPending}
                      onClick={() => regenerateQrMut.mutate(d.id)}
                    >
                      Show pickup QR
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
      )}

      {view === "log" && (
        <DashboardSection
          title="Log Surplus Food"
          description="Use live camera capture for fast donation listing and automated item analysis."
        >
          <CardTitle className="flex items-center gap-2 text-sm">
            <Camera className="h-5 w-5 text-primary" /> Log Surplus Food
          </CardTitle>
          <div className="space-y-3">
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="block w-full text-sm"
              disabled={createDonation.isPending || !locationPermission.granted}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) createDonation.mutate(f);
              }}
            />
            {!locationPermission.granted && (
              <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                Location access is mandatory before listing food. Enable location and retry.
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-2 w-full"
                  onClick={() => locationPermission.request()}
                >
                  Enable location
                </Button>
              </div>
            )}
            {createDonation.isPending && <p className="text-sm text-muted-foreground">Uploading & analyzing…</p>}
          </div>
        </DashboardSection>
      )}
    </div>
  );
};
