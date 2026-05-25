import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Settings, Save } from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

type Config = {
  welcome_banner: string;
  max_volunteer_radius_km: number;
  min_donation_kg: number;
  points_per_delivery: number;
  points_per_kg: number;
  grace_period_minutes: number;
  maintenance_mode: boolean;
  maintenance_message: string;
  contact_email: string;
};

export const SuperAdminConfig = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [form, setForm] = useState<Config | null>(null);

  const { data } = useQuery<Config>({
    queryKey: ["superadmin", "config"],
    queryFn: () => api("/api/superadmin/config"),
  });

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  const saveMut = useMutation({
    mutationFn: (cfg: Config) =>
      api("/api/superadmin/config", { method: "PATCH", body: JSON.stringify(cfg) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["superadmin", "config"] });
      toast({ title: "Platform config saved" });
    },
    onError: (e: Error) => toast({ title: "Save failed", description: e.message, variant: "destructive" }),
  });

  if (!form) return <p className="text-sm text-muted-foreground">Loading config…</p>;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm flex items-center gap-2">
          <Settings className="h-4 w-4" /> Platform Configuration
        </CardTitle>
        <CardDescription>Tune platform-wide constants — changes take effect immediately.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label>Welcome Banner Text</Label>
            <Input value={form.welcome_banner} onChange={(e) => setForm((f) => f && ({ ...f, welcome_banner: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label>Contact Email</Label>
            <Input type="email" value={form.contact_email} onChange={(e) => setForm((f) => f && ({ ...f, contact_email: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label>Max Volunteer Radius (km)</Label>
            <Input type="number" min={1} max={100} value={form.max_volunteer_radius_km} onChange={(e) => setForm((f) => f && ({ ...f, max_volunteer_radius_km: Number(e.target.value) }))} />
          </div>
          <div className="space-y-1">
            <Label>Min Donation Weight (kg)</Label>
            <Input type="number" min={0.1} step={0.1} value={form.min_donation_kg} onChange={(e) => setForm((f) => f && ({ ...f, min_donation_kg: Number(e.target.value) }))} />
          </div>
          <div className="space-y-1">
            <Label>Points per Delivery</Label>
            <Input type="number" min={1} value={form.points_per_delivery} onChange={(e) => setForm((f) => f && ({ ...f, points_per_delivery: Number(e.target.value) }))} />
          </div>
          <div className="space-y-1">
            <Label>Points per kg Rescued</Label>
            <Input type="number" min={1} value={form.points_per_kg} onChange={(e) => setForm((f) => f && ({ ...f, points_per_kg: Number(e.target.value) }))} />
          </div>
          <div className="space-y-1">
            <Label>Grace Period (minutes)</Label>
            <Input type="number" min={1} max={60} value={form.grace_period_minutes} onChange={(e) => setForm((f) => f && ({ ...f, grace_period_minutes: Number(e.target.value) }))} />
          </div>
          <div className="space-y-1">
            <Label>Maintenance Message</Label>
            <Input
              placeholder="Shown when maintenance mode is ON"
              value={form.maintenance_message}
              onChange={(e) => setForm((f) => f && ({ ...f, maintenance_message: e.target.value }))}
            />
          </div>
        </div>

        <div className="flex items-center gap-3 p-3 rounded-lg border border-destructive/30 bg-destructive/5">
          <div className="flex-1">
            <p className="text-sm font-medium">Maintenance Mode</p>
            <p className="text-xs text-muted-foreground">Puts the platform in read-only maintenance state.</p>
          </div>
          <Switch
            checked={form.maintenance_mode}
            onCheckedChange={(v) => setForm((f) => f && ({ ...f, maintenance_mode: v }))}
            className="data-[state=checked]:bg-destructive"
          />
        </div>

        <Button
          className="w-full"
          disabled={saveMut.isPending}
          onClick={() => saveMut.mutate(form)}
        >
          <Save className="h-4 w-4 mr-2" /> Save Configuration
        </Button>
      </CardContent>
    </Card>
  );
};
