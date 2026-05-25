import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { MessageSquare, Pin, Trash2, Plus, ArrowLeft, AlertTriangle, Calendar } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { Footer } from "@/components/home/Footer";

type Notice = {
  id: string;
  title: string;
  body: string;
  type: "GENERAL" | "URGENT" | "EVENT";
  author_name: string;
  author_role: string;
  pinned: boolean;
  created_at: string;
};

type NoticesResponse = {
  notices: Notice[];
  total: number;
  pages: number;
  page: number;
};

const TYPE_CONFIG = {
  GENERAL: { label: "General", color: "bg-muted text-muted-foreground", icon: MessageSquare },
  URGENT: { label: "Urgent", color: "bg-destructive/10 text-destructive", icon: AlertTriangle },
  EVENT: { label: "Event", color: "bg-secondary/10 text-secondary", icon: Calendar },
} as const;

const CAN_POST_ROLES = ["admin", "super_admin", "ngo"];

export default function Community() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", body: "", type: "GENERAL" as const });

  const { data, isLoading } = useQuery<NoticesResponse>({
    queryKey: ["community", "notices", page],
    queryFn: () => api(`/api/community/notices?page=${page}&limit=20`),
    placeholderData: (prev) => prev,
  });

  const canPost = user && CAN_POST_ROLES.includes(user.role);
  const isAdmin = user && ["admin", "super_admin"].includes(user.role);

  const postMut = useMutation({
    mutationFn: () => api("/api/community/notices", {
      method: "POST",
      body: JSON.stringify(form),
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["community", "notices"] });
      setForm({ title: "", body: "", type: "GENERAL" });
      setShowForm(false);
      toast({ title: "Notice posted" });
    },
    onError: (e: Error) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api(`/api/community/notices/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["community", "notices"] });
      toast({ title: "Notice removed" });
    },
    onError: (e: Error) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const pinMut = useMutation({
    mutationFn: ({ id, pinned }: { id: string; pinned: boolean }) =>
      api(`/api/community/notices/${id}/pin`, { method: "PATCH", body: JSON.stringify({ pinned }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["community", "notices"] }),
    onError: (e: Error) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const notices = data?.notices ?? [];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-50 bg-background/90 backdrop-blur border-b">
        <div className="container mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost" size="sm">
              <Link to="/"><ArrowLeft className="h-4 w-4 mr-1" /> Home</Link>
            </Button>
            <Link to="/" className="text-lg font-extrabold">
              <span className="text-primary">ResQ</span><span className="text-secondary">aahar</span>
            </Link>
          </div>
          {canPost && (
            <Button size="sm" onClick={() => setShowForm((v) => !v)}>
              <Plus className="h-4 w-4 mr-1" /> Post Notice
            </Button>
          )}
        </div>
      </header>

      <main className="flex-1 container mx-auto px-4 py-10 max-w-2xl">
        <div className="flex items-center gap-2 mb-2">
          <MessageSquare className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-extrabold">Community Board</h1>
        </div>
        <p className="text-muted-foreground text-sm mb-8">
          Updates, events, and urgent alerts from NGOs and admins in your area.
        </p>

        {/* Post form */}
        {showForm && canPost && (
          <Card className="mb-6 border-primary/30">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">New Notice</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                placeholder="Title *"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
              <Textarea
                placeholder="Body (optional)"
                rows={3}
                value={form.body}
                onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              />
              <Select value={form.type} onValueChange={(v) => setForm((f) => ({ ...f, type: v as typeof form.type }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(["GENERAL", "URGENT", "EVENT"] as const).map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex gap-2">
                <Button size="sm" disabled={!form.title.trim() || postMut.isPending} onClick={() => postMut.mutate()}>
                  Post
                </Button>
                <Button size="sm" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {isLoading && <p className="text-center text-muted-foreground py-12">Loading…</p>}

        {!isLoading && notices.length === 0 && (
          <div className="text-center py-16 text-muted-foreground">
            <MessageSquare className="h-12 w-12 mx-auto mb-3 opacity-20" />
            <p>No notices yet. Check back soon!</p>
          </div>
        )}

        <div className="space-y-4">
          {notices.map((n) => {
            const cfg = TYPE_CONFIG[n.type] ?? TYPE_CONFIG.GENERAL;
            return (
              <Card key={n.id} className={n.pinned ? "border-primary/40 bg-primary/5" : ""}>
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        {n.pinned && <Pin className="h-3.5 w-3.5 text-primary shrink-0" />}
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${cfg.color}`}>
                          {cfg.label}
                        </span>
                        <h3 className="font-semibold text-sm">{n.title}</h3>
                      </div>
                      {n.body && <p className="text-sm text-muted-foreground leading-relaxed">{n.body}</p>}
                      <p className="text-[11px] text-muted-foreground mt-2">
                        {n.author_name} ({n.author_role.toLowerCase()}) ·{" "}
                        {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                      </p>
                    </div>
                    {isAdmin && (
                      <div className="flex gap-1 shrink-0">
                        <Button
                          size="icon"
                          variant="ghost"
                          className={`h-7 w-7 ${n.pinned ? "text-primary" : "text-muted-foreground"}`}
                          onClick={() => pinMut.mutate({ id: n.id, pinned: !n.pinned })}
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive"
                          onClick={() => deleteMut.mutate(n.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Pagination */}
        {data && data.pages > 1 && (
          <div className="flex justify-center gap-2 mt-8">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <span className="text-sm text-muted-foreground flex items-center px-2">
              Page {data.page} of {data.pages}
            </span>
            <Button variant="outline" size="sm" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
