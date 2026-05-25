import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Star, ShieldCheck, X } from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

type RatingRow = {
  id: string;
  punctuality: number;
  condition: number;
  behaviour: number;
  average: number;
  note?: string;
  created_at: string;
};

type VolunteerRatingsData = {
  volunteer: { id: string; name: string; reputation_score: number | null };
  ratings: RatingRow[];
};

type UserRow = {
  id: string;
  name: string;
  email: string;
  is_active: boolean;
  points: number;
  verified_badge?: boolean;
  role: string;
};

function StarRow({ value }: { value: number }) {
  return (
    <span className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((v) => (
        <Star
          key={v}
          className={`h-3 w-3 ${v <= value ? "text-amber-400 fill-amber-400" : "text-muted-foreground"}`}
        />
      ))}
    </span>
  );
}

export const VolunteerRatingsPanel = () => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data: usersData } = useQuery<{ users: UserRow[] }>({
    queryKey: ["admin", "users", search, "VOLUNTEER", 1],
    queryFn: () => api(`/api/admin/users?q=${encodeURIComponent(search)}&role=VOLUNTEER&page=1&limit=10`),
    placeholderData: (prev) => prev,
  });

  const { data: ratingsData } = useQuery<VolunteerRatingsData>({
    queryKey: ["admin", "volunteer-ratings", selectedId],
    queryFn: () => api(`/api/admin/users/${selectedId}/ratings`),
    enabled: !!selectedId,
  });

  const verifyBadgeMut = useMutation({
    mutationFn: ({ id, grant }: { id: string; grant: boolean }) =>
      api(`/api/admin/users/${id}/verify-badge`, { method: "PATCH", body: JSON.stringify({ grant }) }),
    onSuccess: (data: { name: string; verified_badge: boolean }) => {
      qc.invalidateQueries({ queryKey: ["admin", "users"] });
      toast({ title: `${data.name}: verified badge ${data.verified_badge ? "granted" : "revoked"}` });
    },
    onError: (e: Error) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const volunteers = usersData?.users ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Star className="h-4 w-4 text-amber-400" /> Volunteer Reputation & Ratings
          </CardTitle>
          <CardDescription>Click a volunteer to see their full rating history.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            placeholder="Search volunteers…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setSelectedId(null); }}
            className="w-56"
          />
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Points</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {volunteers.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground text-sm py-4">
                      No volunteers found.
                    </TableCell>
                  </TableRow>
                )}
                {volunteers.map((v) => (
                  <TableRow
                    key={v.id}
                    className={`cursor-pointer ${selectedId === v.id ? "bg-primary/5" : ""}`}
                    onClick={() => setSelectedId(selectedId === v.id ? null : v.id)}
                  >
                    <TableCell className="text-sm font-medium">{v.name}</TableCell>
                    <TableCell className="text-xs">{v.points ?? 0}</TableCell>
                    <TableCell>
                      <Badge variant={v.is_active ? "outline" : "destructive"} className="text-[11px]">
                        {v.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs"
                        onClick={() => verifyBadgeMut.mutate({ id: v.id, grant: true })}
                        disabled={verifyBadgeMut.isPending}
                      >
                        <ShieldCheck className="h-3.5 w-3.5 mr-1" /> Grant Verified
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {selectedId && ratingsData && (
        <Card className="border-primary/30">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">
                {ratingsData.volunteer.name} — Rating History
                {ratingsData.volunteer.reputation_score != null && (
                  <span className="ml-2 text-amber-600 font-normal text-xs">
                    (avg: {ratingsData.volunteer.reputation_score.toFixed(2)})
                  </span>
                )}
              </CardTitle>
              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setSelectedId(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {ratingsData.ratings.length === 0 && (
              <p className="text-sm text-muted-foreground">No ratings yet.</p>
            )}
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Punctuality</TableHead>
                    <TableHead>Condition</TableHead>
                    <TableHead>Behaviour</TableHead>
                    <TableHead>Average</TableHead>
                    <TableHead>When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ratingsData.ratings.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell><StarRow value={r.punctuality} /></TableCell>
                      <TableCell><StarRow value={r.condition} /></TableCell>
                      <TableCell><StarRow value={r.behaviour} /></TableCell>
                      <TableCell className="font-semibold text-sm">{r.average.toFixed(1)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
