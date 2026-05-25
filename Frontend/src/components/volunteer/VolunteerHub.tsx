import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { GamificationHeader } from "@/components/shared/GamificationHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { MapPin, Clock, ArrowRight, Store, Truck, Building2, Route } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { volunteerRankFromPoints } from "@/lib/gamification";
import { connectSocket, disconnectSocket } from "@/lib/socket";
import { KPIStatCard } from "@/components/shared/KPIStatCard";
import { GamificationPanel } from "@/components/shared/GamificationPanel";
import { DashboardSection } from "@/components/shared/DashboardSection";
import { useLocationPermission } from "@/hooks/useLocationPermission";
import { APP_CONSTRAINTS } from "@/config/appConstraints";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Scanner } from "@yudiel/react-qr-scanner";
import { RouteMap } from "./RouteMap";

function getDistM(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

type Nearby = {
  id: string;
  donor_name: string;
  ai_payload: { items?: { name?: string }[] };
  expiry_time: string | null;
  distance_m: number;
};

type NgoOpt = { id: string; name: string; distance_m: number };

type ActiveDel = {
  id: string;
  donation_id: string;
  ngo_id: string;
  donation_status: string;
  status: string;
  donor_name: string;
  ngo_name: string;
  ai_payload: unknown;
  route_polyline?: unknown;
  ngo_location?: { type: "Point"; coordinates: [number, number] };
};

function foodSummary(ai: { items?: { name?: string }[] }) {
  return ai?.items?.map((i) => i.name).filter(Boolean).join(", ") || "Food pickup";
}

function pushLocation() {
  return new Promise<GeolocationPosition>((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation not available"));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: APP_CONSTRAINTS.permissions.geolocationTimeoutMs,
    });
  });
}

function parsePolyline(raw: unknown): [number, number][] | null {
  if (!raw) return null;
  if (Array.isArray(raw)) return raw as [number, number][];
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as [number, number][];
    } catch {
      return null;
    }
  }
  return null;
}

type VolunteerView = "journey" | "pickups" | "active" | "stats";

export const VolunteerHub = ({ view = "journey" }: { view?: VolunteerView }) => {
  const { user, refreshMe } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [ngoPick, setNgoPick] = useState<Record<string, string>>({});
  const [isScanning, setIsScanning] = useState(false);
  const [qrRaw, setQrRaw] = useState("");
  const [otp, setOtp] = useState("");
  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);
  const locationPermission = useLocationPermission();
  const rank = volunteerRankFromPoints(user?.points ?? 0);

  useEffect(() => {
    let watchId: number;
    pushLocation()
      .then((pos) => {
        setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        api("/api/me/location", {
          method: "PATCH",
          body: JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        });
      })
      .catch(() => {});
      
    if (navigator.geolocation) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => setUserLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => {},
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 15_000 }
      );
    }
    return () => {
      if (watchId) navigator.geolocation.clearWatch(watchId);
    };
  }, []);

  useEffect(() => {
    if (!user?.id || user.role !== "volunteer") return;
    const s = connectSocket();
    if (!s) return;
    const onNew = () => qc.invalidateQueries({ queryKey: ["donations", "nearby"] });
    const onCancel = () => {
      qc.invalidateQueries({ queryKey: ["deliveries", "active"] });
      qc.invalidateQueries({ queryKey: ["donations", "nearby"] });
      toast({ title: "A donor cancelled a pickup you were assigned to" });
    };
    s.on("new_pickup", onNew);
    s.on("donation_cancelled", onCancel);
    return () => {
      s.off("new_pickup", onNew);
      s.off("donation_cancelled", onCancel);
      disconnectSocket();
    };
  }, [user?.id, user?.role, qc]);

  const { data: nearby = [] } = useQuery({
    queryKey: ["donations", "nearby"],
    queryFn: () => api<Nearby[]>("/api/donations/nearby"),
    enabled: !!user,
    refetchInterval: 60_000,
  });

  const { data: ngos = [] } = useQuery({
    queryKey: ["ngos", "nearby"],
    queryFn: () => api<NgoOpt[]>("/api/ngos/nearby"),
    enabled: !!user,
  });

  const { data: active = [] } = useQuery({
    queryKey: ["deliveries", "active"],
    queryFn: () => api<ActiveDel[]>("/api/deliveries/active-driver"),
    enabled: !!user,
    refetchInterval: 30_000,
  });

  const acceptedQueue = useMemo(() => active.filter((a) => a.status === "ACCEPTED"), [active]);
  const enRoute = useMemo(() => active.find((a) => a.status === "EN_ROUTE_NGO"), [active]);
  const primary = enRoute ?? acceptedQueue[0];

  const mapPolyline = useMemo(() => {
    for (const a of active) {
      const p = parsePolyline(a.route_polyline);
      if (p?.length) return p;
    }
    return null;
  }, [active]);

  const claimMut = useMutation({
    mutationFn: ({ id, ngo_id }: { id: string; ngo_id: string }) =>
      api(`/api/donations/${id}/claim`, { method: "POST", body: JSON.stringify({ ngo_id }) }),
    onSuccess: async () => {
      await refreshMe();
      qc.invalidateQueries({ queryKey: ["donations", "nearby"] });
      qc.invalidateQueries({ queryKey: ["deliveries", "active"] });
      toast({ title: "Added to your queue" });
    },
    onError: (e: Error) => toast({ title: "Claim failed", description: e.message, variant: "destructive" }),
  });

  const planBatchMut = useMutation({
    mutationFn: (delivery_ids: string[]) =>
      api<{ polyline: [number, number][] }>("/api/deliveries/plan-batch-route", {
        method: "POST",
        body: JSON.stringify({ delivery_ids }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["deliveries", "active"] });
      toast({ title: "Multi-stop route computed" });
    },
    onError: (e: Error) => toast({ title: "Route planning failed", description: e.message, variant: "destructive" }),
  });

  const confirmQr = useMutation({
    mutationFn: ({ donationId, raw }: { donationId: string; raw: string }) =>
      api(`/api/donations/${donationId}/confirm-pickup`, {
        method: "POST",
        body: JSON.stringify({ qr_raw: raw }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["deliveries", "active"] });
      setQrRaw("");
      toast({ title: "Pickup verified — route unlocked" });
    },
    onError: (e: Error) => toast({ title: "QR failed", description: e.message, variant: "destructive" }),
  });

  const pingLoop = async (deliveryId: string) => {
    try {
      const pos = await pushLocation();
      await api(`/api/deliveries/${deliveryId}/ping`, {
        method: "POST",
        body: JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      });
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    const acc = active.filter((a) => a.status === "ACCEPTED");
    if (!acc.length) return;
    acc.forEach((a) => pingLoop(a.id));
    const t = setInterval(() => acc.forEach((a) => pingLoop(a.id)), 60_000);
    return () => clearInterval(t);
  }, [active]);

  const requestOtp = useMutation({
    mutationFn: async (deliveryId: string) => {
      const pos = await pushLocation();
      return api(`/api/deliveries/${deliveryId}/request-dropoff-otp`, {
        method: "POST",
        body: JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      });
    },
    onSuccess: () => toast({ title: "OTP sent to NGO screen" }),
    onError: (e: Error) => toast({ title: "OTP request failed", description: e.message, variant: "destructive" }),
  });

  const completeMut = useMutation({
    mutationFn: async ({ deliveryId, otp: code }: { deliveryId: string; otp: string }) => {
      const pos = await pushLocation();
      return api(`/api/deliveries/${deliveryId}/complete-dropoff`, {
        method: "POST",
        body: JSON.stringify({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          otp: code,
        }),
      });
    },
    onSuccess: async () => {
      await refreshMe();
      qc.invalidateQueries({ queryKey: ["deliveries", "active"] });
      qc.invalidateQueries({ queryKey: ["donations", "nearby"] });
      qc.invalidateQueries({ queryKey: ["donors", "analytics"] });
      setOtp("");
      toast({ title: "Delivery complete" });
    },
    onError: (e: Error) => toast({ title: "Complete failed", description: e.message, variant: "destructive" }),
  });

  const inTransitBlock = active.some((a) => a.status === "EN_ROUTE_NGO");

  const canPlanBatch =
    acceptedQueue.length >= 2 &&
    new Set(acceptedQueue.map((a) => a.ngo_id)).size === 1 &&
    !planBatchMut.isPending;

  const ngoLoc = primary?.ngo_location?.coordinates; // [lng, lat]
  const distToNgo = (userLoc && ngoLoc) ? getDistM(userLoc.lat, userLoc.lng, ngoLoc[1], ngoLoc[0]) : null;
  const inRangeForOtp = distToNgo !== null && distToNgo < APP_CONSTRAINTS.volunteer.ngoOtpRequestRangeMeters;

  return (
    <div className="space-y-6">
      <GamificationHeader
        name={user?.name ?? "Volunteer"}
        badge={rank.badge}
        rank={rank.rank}
        stat={{ label: "Your points", value: user?.points ?? 0 }}
      />
      {!locationPermission.granted && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardHeader>
            <CardTitle className="text-sm text-destructive">Location permission required</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-destructive">
              Location sharing is mandatory for claiming pickups, requesting NGO OTP, and completing drop-off.
            </p>
            <Button size="sm" variant="outline" className="mt-3" onClick={() => locationPermission.request()}>
              Enable location
            </Button>
          </CardContent>
        </Card>
      )}
      {(view === "journey" || view === "stats") && (
      <GamificationPanel
        streakDays={user?.streak_days ?? 0}
        level={user?.level ?? 1}
        badges={user?.badges ?? []}
        weeklyProgress={user?.weekly_progress ?? 0}
        weeklyGoal={user?.weekly_goal ?? 140}
        quests={[
          { label: "Claim 2 pickups", done: acceptedQueue.length >= 2 },
          { label: "Complete a drop-off", done: active.some((a) => a.status === "COMPLETED") },
          { label: "Stay cancellation-free", done: !active.some((a) => a.status === "CANCELLED") },
        ]}
      />
      )}

      {(view === "journey" || view === "stats") && (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KPIStatCard
          icon={Truck}
          label="Active deliveries"
          value={active.length}
          subtitle="Current load"
          tone="secondary"
        />
        <KPIStatCard
          icon={Route}
          label="Queue depth"
          value={acceptedQueue.length}
          subtitle="Pickups awaiting route"
        />
        <KPIStatCard
          icon={Clock}
          label="Reliability score"
          value={Math.max(50, 100 - acceptedQueue.length * 5)}
          subtitle="Based on active completion discipline"
          hint="Keep OTP + drop-off flow clean to stay above 90."
        />
      </div>
      )}

      {(view === "active") && acceptedQueue.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Route className="h-4 w-4" /> Queued pickups ({acceptedQueue.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Claim multiple pending listings (same NGO), then compute one optimized path before scanning QR at each stop.
            </p>
            <ul className="text-sm space-y-1">
              {acceptedQueue.map((q) => (
                <li key={q.id}>
                  • {q.donor_name} → {q.ngo_name}
                </li>
              ))}
            </ul>
            <Button
              type="button"
              size="sm"
              disabled={!canPlanBatch}
              onClick={() => planBatchMut.mutate(acceptedQueue.map((d) => d.id))}
            >
              Plan multi-stop route
            </Button>
          </CardContent>
        </Card>
      )}

      {(view === "active") && mapPolyline && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Route map</CardTitle>
          </CardHeader>
          <CardContent>
            <RouteMap polyline={mapPolyline} />
          </CardContent>
        </Card>
      )}

      {(view === "active") && primary && (
        <Card className="border-secondary">
          <CardHeader>
            <CardTitle className="text-secondary flex items-center gap-2">
              <Truck className="h-5 w-5" /> Active delivery
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              {[
                { icon: Store, label: primary.donor_name, sub: "Pickup", color: "bg-primary" },
                { icon: Truck, label: "You", sub: primary.status, color: "bg-secondary" },
                { icon: Building2, label: primary.ngo_name, sub: "Drop-off", color: "bg-secondary" },
              ].map((step, i) => (
                <div key={i} className="flex items-center gap-2 flex-1 min-w-0">
                  <div className={`h-10 w-10 rounded-full ${step.color} flex items-center justify-center shrink-0`}>
                    <step.icon className="h-5 w-5 text-white" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate">{step.label}</p>
                    <p className="text-xs text-muted-foreground">{step.sub}</p>
                  </div>
                  {i < 2 && <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0 mx-1" />}
                </div>
              ))}
            </div>
            {primary.status === "ACCEPTED" && (
              <div className="space-y-4">
                <p className="text-sm">Scan donor's QR code to confirm pickup.</p>
                {isScanning ? (
                  <div className="max-w-xs mx-auto overflow-hidden rounded-lg bg-black">
                    <Scanner
                      onScan={(detected) => {
                        if (detected && detected.length > 0 && detected[0].rawValue) {
                           setIsScanning(false);
                           setQrRaw(detected[0].rawValue);
                           confirmQr.mutate({ donationId: primary.donation_id, raw: detected[0].rawValue });
                        }
                      }}
                    />
                    <Button variant="outline" className="w-full rounded-t-none" onClick={() => setIsScanning(false)}>Close Camera</Button>
                  </div>
                ) : (
                  <Button type="button" onClick={() => setIsScanning(true)}>
                    Open Scanner
                  </Button>
                )}
                <div className="flex gap-2 flex-wrap items-center pt-2">
                  <span className="text-xs text-muted-foreground">or manually:</span>
                  <Input value={qrRaw} onChange={(e) => setQrRaw(e.target.value)} placeholder="QR Code Token" className="w-40" />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => confirmQr.mutate({ donationId: primary.donation_id, raw: qrRaw })}
                    disabled={!qrRaw.trim()}
                  >
                    Confirm
                  </Button>
                </div>
              </div>
            )}
            {primary.status === "EN_ROUTE_NGO" && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground mb-2">
                  {distToNgo !== null ? `Distance: ${distToNgo.toFixed(0)}m` : "Calculating GPS..."}
                </p>
                <Button
                  type="button"
                  variant={inRangeForOtp ? "default" : "secondary"}
                  onClick={() => requestOtp.mutate(primary.id)}
                  disabled={!inRangeForOtp || !locationPermission.granted}
                >
                  {inRangeForOtp ? "Request drop-off OTP" : `Must be within ${APP_CONSTRAINTS.volunteer.ngoOtpRequestRangeMeters}m of NGO`}
                </Button>
                <div className="flex gap-2 flex-wrap">
                  <Input value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="4-digit OTP from NGO" />
                  <Button
                    type="button"
                    onClick={() => completeMut.mutate({ deliveryId: primary.id, otp })}
                    disabled={otp.length < 4 || !locationPermission.granted}
                  >
                    Complete
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {(view === "pickups") && (
      <DashboardSection
        title="Nearby radar"
        description="Prioritize urgent pickups and assign the closest NGO before claiming."
      >
        <div className="space-y-3">
          {nearby.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No pending pickups in {APP_CONSTRAINTS.volunteer.nearbyRadiusKmLabel}km. Turn on location and check back.
            </p>
          )}
          {nearby.map((p) => {
            const urgent =
              p.expiry_time && new Date(p.expiry_time).getTime() - Date.now() < 60 * 60 * 1000;
            const sel = ngoPick[p.id] || (ngos[0]?.id ?? "");
            return (
              <Card
                key={p.id}
                className={`transition-all hover:shadow-md ${urgent ? "animate-pulse-glow" : ""}`}
              >
                <CardContent className="p-4">
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-semibold text-sm truncate">{p.donor_name}</p>
                          {urgent && (
                            <Badge className="bg-destructive text-destructive-foreground text-[10px] px-1.5">
                              Urgent
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">{foodSummary(p.ai_payload)}</p>
                        <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {(p.distance_m / 1000).toFixed(1)} km
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {p.expiry_time ? new Date(p.expiry_time).toLocaleString() : "—"}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                      <Select
                        value={sel}
                        onValueChange={(v) => setNgoPick((m) => ({ ...m, [p.id]: v }))}
                        disabled={ngos.length === 0}
                      >
                        <SelectTrigger className="w-full sm:w-[220px]">
                          <SelectValue placeholder="Choose NGO" />
                        </SelectTrigger>
                        <SelectContent>
                          {ngos.map((n) => (
                            <SelectItem key={n.id} value={n.id}>
                              {n.name} ({Math.round(n.distance_m)}m)
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        size="sm"
                        disabled={inTransitBlock || !sel || claimMut.isPending || !locationPermission.granted}
                        onClick={() => claimMut.mutate({ id: p.id, ngo_id: sel })}
                        className="shrink-0"
                      >
                        Add to queue
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </DashboardSection>
      )}
    </div>
  );
};
