import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Newspaper, Plus, Trash2, Pencil } from "lucide-react";

type ArticleRow = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  body: string;
  category: string;
  published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

const emptyForm = {
  title: "",
  slug: "",
  excerpt: "",
  body: "",
  category: "News",
  published: false,
};

export function AdminArticlesSection() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const { data: articles = [], isLoading } = useQuery({
    queryKey: ["admin", "articles"],
    queryFn: () => api<ArticleRow[]>("/api/admin/articles"),
  });

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      const payload = {
        title: form.title.trim(),
        slug: form.slug.trim() || undefined,
        excerpt: form.excerpt,
        body: form.body,
        category: form.category.trim() || "News",
        published: form.published,
      };
      if (!payload.title) throw new Error("Title is required");
      if (editingId) {
        return api<ArticleRow>(`/api/admin/articles/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      }
      return api<ArticleRow>("/api/admin/articles", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "articles"] });
      qc.invalidateQueries({ queryKey: ["public", "articles"] });
      toast({ title: editingId ? "Article updated" : "Article created" });
      resetForm();
    },
    onError: (e: Error) =>
      toast({ title: "Save failed", description: e.message, variant: "destructive" }),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => api(`/api/admin/articles/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "articles"] });
      qc.invalidateQueries({ queryKey: ["public", "articles"] });
      toast({ title: "Article deleted" });
      if (editingId) resetForm();
    },
    onError: (e: Error) =>
      toast({ title: "Delete failed", description: e.message, variant: "destructive" }),
  });

  const startEdit = (a: ArticleRow) => {
    setEditingId(a.id);
    setForm({
      title: a.title,
      slug: a.slug,
      excerpt: a.excerpt ?? "",
      body: a.body ?? "",
      category: a.category || "News",
      published: a.published,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm flex items-center gap-2">
          <Newspaper className="h-4 w-4" /> Homepage articles
        </CardTitle>
        <p className="text-xs text-muted-foreground font-normal">
          Published articles appear under &quot;Latest stories&quot; on the public homepage. Drafts stay hidden.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-3 border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium">{editingId ? "Edit article" : "New article"}</h3>
            {editingId && (
              <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
                <Plus className="h-4 w-4 mr-1" /> New instead
              </Button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="art-title">Title</Label>
              <Input
                id="art-title"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Headline"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="art-slug">URL slug (optional)</Label>
              <Input
                id="art-slug"
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                placeholder="auto from title if empty"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="art-cat">Category</Label>
              <Input
                id="art-cat"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="art-excerpt">Excerpt (shown on homepage)</Label>
              <Textarea
                id="art-excerpt"
                rows={2}
                value={form.excerpt}
                onChange={(e) => setForm((f) => ({ ...f, excerpt: e.target.value }))}
                placeholder="Short summary for the card"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="art-body">Full body (optional, for your records / future detail page)</Label>
              <Textarea
                id="art-body"
                rows={4}
                value={form.body}
                onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              />
            </div>
            <div className="flex items-center gap-2 sm:col-span-2">
              <Switch
                id="art-pub"
                checked={form.published}
                onCheckedChange={(v) => setForm((f) => ({ ...f, published: v }))}
              />
              <Label htmlFor="art-pub" className="font-normal cursor-pointer">
                Published (visible on homepage)
              </Label>
            </div>
          </div>
          <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
            {editingId ? "Save changes" : "Create article"}
          </Button>
        </div>

        <div>
          <h3 className="text-sm font-medium mb-2">All articles</h3>
          {isLoading && <p className="text-xs text-muted-foreground">Loading…</p>}
          {!isLoading && articles.length === 0 && (
            <p className="text-xs text-muted-foreground">No articles yet.</p>
          )}
          <ul className="space-y-2">
            {articles.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 border rounded-md p-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium truncate">{a.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.published ? "Published" : "Draft"} · {a.slug}
                  </p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button type="button" variant="outline" size="sm" onClick={() => startEdit(a)}>
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-destructive"
                    onClick={() => {
                      if (confirm("Delete this article?")) delMut.mutate(a.id);
                    }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
