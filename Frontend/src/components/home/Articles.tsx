import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type PublicArticle = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  category: string;
  published_at: string | null;
  created_at: string;
};

function formatDate(iso: string | null) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

export const Articles = () => {
  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["public", "articles"],
    queryFn: () => api<PublicArticle[]>("/api/articles"),
    staleTime: 30_000,
  });

  return (
    <section className="py-16 bg-card">
      <div className="container mx-auto px-4">
        <h2 className="text-2xl md:text-3xl font-bold text-center mb-10">Latest stories</h2>
        {isLoading && <p className="text-center text-muted-foreground text-sm">Loading…</p>}
        {isError && (
          <p className="text-center text-muted-foreground text-sm">Stories could not be loaded.</p>
        )}
        {!isLoading && !isError && data.length === 0 && (
          <p className="text-center text-muted-foreground text-sm max-w-md mx-auto">
            No published articles yet. An admin can add stories from the dashboard.
          </p>
        )}
        <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          {data.map((a) => (
            <Card key={a.id} className="hover:shadow-lg transition-shadow group">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between mb-1">
                  <Badge variant="secondary" className="text-xs">
                    {a.category}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatDate(a.published_at || a.created_at)}
                  </span>
                </div>
                <CardTitle className="text-base group-hover:text-primary transition-colors">{a.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{a.excerpt || "—"}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
};
