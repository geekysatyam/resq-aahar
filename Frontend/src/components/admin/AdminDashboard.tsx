import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Users, Store, Building2, Utensils, TrendingUp, Check, X,
  UserCheck, Truck, Package, AlertTriangle, ChevronLeft, ChevronRight,
  ShieldCheck,
} from "lucide-react";
import { api, apiBase } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { AdminArticlesSection } from "./AdminArticlesSection";
import { VolunteerRatingsPanel } from "./VolunteerRatingsPanel";
import { SuperAdminConfig } from "./SuperAdminConfig";
import { useAuth } from "@/contexts/AuthContext";
import { formatDistanceToNow } from "date-fns";

type KycRow = {
  id: string;
  name: string;
  email: string;
  kyc_doc_url: string | null;
  created_at: string;
};

type PlatformStats = {
  total_donors: number;
  total_volunteers: number;
  total_ngos: number;
  completed_donations: number;
  active_donors_30d: number;
  active_volunteers_30d: number;
  total_kg_this_month: number;
};

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  kyc_status: string;
  is_active: boolean;
  points: number;
  created_at: string;
  last_active_date: string | null;
};

type UsersResponse = {
  users: UserRow[];
  total: number;
  page: number;
  pages: number;
};

type FlaggedDonation = {
  id: string;
  status: string;
  donor_name: string;
  donor_email: string;
  weight_kg: number | null;
  created_at: string;
};

type FlaggedResponse = {
  donations: FlaggedDonation[];
  total: number;
  page: number;
  pages: number;
};

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  sub?: string;
}) {
  return (
    <Card className="text-center">
      <CardContent className="pt-5 pb-4">
        <Icon className="h-6 w-6 mx-auto mb-2 text-primary" />
        <p className="text-2xl font-bold">{value ?? "—"}</p>
        <p className="text-xs font-medium text-foreground">{label}</p>
        {sub && <p className="text-[10px] text-muted-foreground mt-0.5">{sub}</p>}
      </CardContent>
    </Card>
  );
}

type EligibleDonor = {
  id: string;
  name: string;
  email: string;
  points: number;
  verified_badge?: boolean;
};

export const AdminDashboard = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const isSuperAdmin = user?.role === "super_admin";

  // KYC reject modal state
  const [rejectTarget, setRejectTarget] = useState<KycRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  // User management state
  const [userSearch, setUserSearch] = useState("");
  const [userRole, setUserRole] = useState("ALL");
  const [userPage, setUserPage] = useState(1);

  // Flagged donations state
  const [flagPage, setFlagPage] = useState(1);

  const { data: live } = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: () => api<PlatformStats>("/api/admin/stats"),
    refetchInterval: 60_000,
  });

  const { data: pending = [] } = useQuery({
    queryKey: ["admin", "kyc"],
    queryFn: () => api<KycRow[]>("/api/admin/kyc/pending"),
  });

  const { data: usersData } = useQuery<UsersResponse>({
    queryKey: ["admin", "users", userSearch, userRole, userPage],
    queryFn: () =>
      api(`/api/admin/users?q=${encodeURIComponent(userSearch)}&role=${userRole}&page=${userPage}&limit=15`),
    placeholderData: (prev) => prev,
  });

  const { data: flaggedData } = useQuery<FlaggedResponse>({
    queryKey: ["admin", "donations", "flagged", flagPage],
    queryFn: () => api(`/api/admin/donations/flagged?page=${flagPage}&limit=15`),
    placeholderData: (prev) => prev,
  });

  const kycAct = useMutation({
    mutationFn: ({ id, action, rejection_reason }: { id: string; action: "approve" | "reject"; rejection_reason?: string }) =>
      api(`/api/admin/kyc/${id}`, { method: "POST", body: JSON.stringify({ action, rejection_reason }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "kyc"] });
      qc.invalidateQueries({ queryKey: ["admin", "stats"] });
      toast({ title: "KYC updated" });
      setRejectTarget(null);
      setRejectReason("");
    },
    onError: (e: Error) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const userStatusMut = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "deactivate" | "reactivate" }) =>
      api(`/api/admin/users/${id}/status`, { method: "PATCH", body: JSON.stringify({ action }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      toast({ title: "User status updated" });
    },
    onError: (e: Error) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const verifyBadgeMut = useMutation({
    mutationFn: ({ id, grant }: { id: string; grant: boolean }) =>
      api(`/api/admin/users/${id}/verify-badge`, { method: "PATCH", body: JSON.stringify({ grant }) }),
    onSuccess: (data: { name: string; verified_badge: boolean }) => {
      qc.invalidateQueries({ queryKey: ["admin", "donors", "eligible"] });
      toast({ title: `${data.name}: verified badge ${data.verified_badge ? "granted" : "revoked"}` });
    },
    onError: (e: Error) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const { data: eligibleDonors = [] } = useQuery<EligibleDonor[]>({
    queryKey: ["admin", "donors", "eligible"],
    queryFn: () =>
      api<{ users: EligibleDonor[] }>("/api/admin/users?role=DONOR&limit=50").then((r) =>
        r.users.filter((u) => (u.points ?? 0) >= 200)
      ),
    refetchInterval: 120_000,
  });

  const statCards = [
    { icon: Store, label: "Total Donors", value: live?.total_donors, sub: undefined },
    { icon: Truck, label: "Total Volunteers", value: live?.total_volunteers, sub: undefined },
    { icon: Building2, label: "Total NGOs", value: live?.total_ngos, sub: undefined },
    { icon: Utensils, label: "Completed Donations", value: live?.completed_donations, sub: undefined },
    { icon: UserCheck, label: "Active Donors", value: live?.active_donors_30d, sub: "last 30 days" },
    { icon: Users, label: "Active Volunteers", value: live?.active_volunteers_30d, sub: "last 30 days" },
    { icon: Package, label: "Kg This Month", value: live?.total_kg_this_month != null ? `${live.total_kg_this_month} kg` : "—", sub: "food rescued" },
  ];

  const roleColor: Record<string, string> = {
    DONOR: "bg-primary/10 text-primary",
    VOLUNTEER: "bg-secondary/10 text-secondary",
    NGO: "bg-green-500/10 text-green-700",
    ADMIN: "bg-amber-500/10 text-amber-700",
    SUPER_ADMIN: "bg-purple-500/10 text-purple-700",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 p-4 rounded-xl bg-gradient-to-r from-primary/10 to-secondary/10 border">
        <TrendingUp className="h-6 w-6 text-primary" />
        <div>
          <h2 className="text-lg font-bold">Admin overview</h2>
          <p className="text-sm text-muted-foreground">Live counts from the database</p>
        </div>
      </div>

      {/* ── Stats grid (7 cards) ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {statCards.map((s) => (
          <StatCard key={s.label} icon={s.icon} label={s.label} value={s.value ?? "—"} sub={s.sub} />
        ))}
      </div>

      {/* ── NGO KYC queue ───────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">NGO KYC queue ({pending.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {pending.length === 0 && (
            <p className="text-sm text-muted-foreground">No NGOs awaiting KYC.</p>
          )}
          {pending.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-2 justify-between border rounded-lg p-3">
              <div>
                <p className="font-medium text-sm">{p.name}</p>
                <p className="text-xs text-muted-foreground">{p.email}</p>
                {p.kyc_doc_url ? (
                  <a
                    href={p.kyc_doc_url.startsWith("http") ? p.kyc_doc_url : `${apiBase}${p.kyc_doc_url}`}
                    className="text-xs text-primary underline"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open document
                  </a>
                ) : (
                  <p className="text-xs text-amber-700 dark:text-amber-500 mt-1">
                    No document uploaded yet.
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="default"
                  disabled={!p.kyc_doc_url || kycAct.isPending}
                  title={!p.kyc_doc_url ? "Wait for NGO to upload a registration document" : undefined}
                  onClick={() => kycAct.mutate({ id: p.id, action: "approve" })}
                >
                  <Check className="h-4 w-4 mr-1" /> Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => { setRejectTarget(p); setRejectReason(""); }}
                >
                  <X className="h-4 w-4 mr-1" /> Reject
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* ── User Management ─────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <Users className="h-4 w-4" /> User Management
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Input
              placeholder="Search name or email…"
              value={userSearch}
              onChange={(e) => { setUserSearch(e.target.value); setUserPage(1); }}
              className="w-52"
            />
            <Select value={userRole} onValueChange={(v) => { setUserRole(v); setUserPage(1); }}>
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["ALL", "DONOR", "VOLUNTEER", "NGO", "ADMIN", "SUPER_ADMIN"].map((r) => (
                  <SelectItem key={r} value={r}>{r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Points</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!usersData?.users?.length && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground text-sm py-6">
                      No users found.
                    </TableCell>
                  </TableRow>
                )}
                {usersData?.users?.map((u) => (
                  <TableRow key={u.id} className={!u.is_active ? "opacity-50" : ""}>
                    <TableCell className="text-sm font-medium">{u.name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{u.email}</TableCell>
                    <TableCell>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${roleColor[u.role] ?? ""}`}>
                        {u.role}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs">{u.points ?? 0}</TableCell>
                    <TableCell>
                      <Badge variant={u.is_active ? "outline" : "destructive"} className="text-[11px]">
                        {u.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(u.created_at), { addSuffix: true })}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        className={`h-7 text-xs ${u.is_active ? "text-destructive" : "text-secondary"}`}
                        disabled={userStatusMut.isPending}
                        onClick={() =>
                          userStatusMut.mutate({ id: u.id, action: u.is_active ? "deactivate" : "reactivate" })
                        }
                      >
                        {u.is_active ? "Deactivate" : "Reactivate"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {usersData && usersData.pages > 1 && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Page {usersData.page} of {usersData.pages} ({usersData.total} users)</span>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" className="h-7 w-7" disabled={userPage <= 1} onClick={() => setUserPage((p) => p - 1)}>
                  <ChevronLeft className="h-3 w-3" />
                </Button>
                <Button size="icon" variant="ghost" className="h-7 w-7" disabled={userPage >= usersData.pages} onClick={() => setUserPage((p) => p + 1)}>
                  <ChevronRight className="h-3 w-3" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Donation Moderation ──────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" /> Donation Moderation
            <span className="text-muted-foreground font-normal">(spoiled &amp; cancelled)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Donor</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Weight</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!flaggedData?.donations?.length && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground text-sm py-6">
                      No flagged donations.
                    </TableCell>
                  </TableRow>
                )}
                {flaggedData?.donations?.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="text-sm font-medium">{d.donor_name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{d.donor_email}</TableCell>
                    <TableCell>
                      <Badge variant={d.status === "SPOILED" ? "destructive" : "outline"} className="text-[11px]">
                        {d.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">{d.weight_kg != null ? `${d.weight_kg} kg` : "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(d.created_at), { addSuffix: true })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {flaggedData && flaggedData.pages > 1 && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Page {flaggedData.page} of {flaggedData.pages} ({flaggedData.total} entries)</span>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" className="h-7 w-7" disabled={flagPage <= 1} onClick={() => setFlagPage((p) => p - 1)}>
                  <ChevronLeft className="h-3 w-3" />
                </Button>
                <Button size="icon" variant="ghost" className="h-7 w-7" disabled={flagPage >= flaggedData.pages} onClick={() => setFlagPage((p) => p + 1)}>
                  <ChevronRight className="h-3 w-3" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <AdminArticlesSection />

      {/* ── Donor Verification Badges ────────────────────────────────────────── */}
      {eligibleDonors.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" /> Donor Verification Badges
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-xs text-muted-foreground mb-3">Donors with ≥200 points eligible for a verified badge.</p>
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Points</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {eligibleDonors.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="text-sm font-medium">{d.name}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{d.email}</TableCell>
                      <TableCell className="text-xs">{d.points}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs"
                          disabled={verifyBadgeMut.isPending}
                          onClick={() => verifyBadgeMut.mutate({ id: d.id, grant: true })}
                        >
                          <ShieldCheck className="h-3.5 w-3.5 mr-1" /> Grant Badge
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Volunteer Ratings ─────────────────────────────────────────────────── */}
      <VolunteerRatingsPanel />

      {/* ── Super Admin Config ───────────────────────────────────────────────── */}
      {isSuperAdmin && <SuperAdminConfig />}

      {/* ── KYC reject reason modal ──────────────────────────────────────────── */}
      <Dialog open={!!rejectTarget} onOpenChange={(open) => { if (!open) { setRejectTarget(null); setRejectReason(""); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Reject KYC — {rejectTarget?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label htmlFor="reject-reason" className="text-sm">
              Reason <span className="text-muted-foreground font-normal">(shown to NGO)</span>
            </Label>
            <Input
              id="reject-reason"
              placeholder="e.g. Document is blurry, please re-upload"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRejectTarget(null); setRejectReason(""); }}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={kycAct.isPending}
              onClick={() => {
                if (rejectTarget) kycAct.mutate({ id: rejectTarget.id, action: "reject", rejection_reason: rejectReason });
              }}
            >
              Confirm reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
