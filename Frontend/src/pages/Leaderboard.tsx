import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Trophy, Medal, Star, ArrowLeft } from "lucide-react";
import { Footer } from "@/components/home/Footer";

type Entry = {
  rank: number;
  id: string;
  name: string;
  score: number;
  donor_type?: string;
  vehicle_type?: string;
  verified_badge?: boolean;
  reputation_score?: number;
  badges?: { id: string; name: string }[];
};

type LeaderboardResponse = { entries: Entry[] };

const MEDAL_COLORS = ["text-yellow-500", "text-slate-400", "text-amber-600"];
const PERIOD_LABELS = { alltime: "All Time", month: "This Month", week: "This Week" } as const;
type Period = keyof typeof PERIOD_LABELS;

export default function Leaderboard() {
  const [role, setRole] = useState<"DONOR" | "VOLUNTEER">("DONOR");
  const [period, setPeriod] = useState<Period>("month");

  const { data, isLoading } = useQuery<LeaderboardResponse>({
    queryKey: ["leaderboard", role, period],
    queryFn: () => api(`/api/leaderboard?role=${role}&period=${period}`),
    staleTime: 60_000,
  });

  const entries = data?.entries ?? [];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Nav */}
      <header className="sticky top-0 z-50 bg-background/90 backdrop-blur border-b">
        <div className="container mx-auto px-4 h-14 flex items-center gap-4">
          <Button asChild variant="ghost" size="sm">
            <Link to="/"><ArrowLeft className="h-4 w-4 mr-1" /> Home</Link>
          </Button>
          <Link to="/" className="text-lg font-extrabold">
            <span className="text-primary">ResQ</span><span className="text-secondary">aahar</span>
          </Link>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="py-14 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20">
          <div className="container mx-auto px-4 text-center">
            <Trophy className="h-12 w-12 text-amber-500 mx-auto mb-4" />
            <h1 className="text-4xl font-extrabold mb-2">Community Leaderboard</h1>
            <p className="text-muted-foreground">Celebrating our top food rescue champions</p>
          </div>
        </section>

        {/* Filters */}
        <section className="container mx-auto px-4 py-8">
          <div className="flex flex-wrap gap-3 justify-center mb-8">
            <div className="flex gap-1 bg-muted rounded-lg p-1">
              {(["DONOR", "VOLUNTEER"] as const).map((r) => (
                <Button
                  key={r}
                  size="sm"
                  variant={role === r ? "default" : "ghost"}
                  onClick={() => setRole(r)}
                  className="capitalize"
                >
                  {r === "DONOR" ? "Donors" : "Volunteers"}
                </Button>
              ))}
            </div>
            <div className="flex gap-1 bg-muted rounded-lg p-1">
              {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
                <Button
                  key={p}
                  size="sm"
                  variant={period === p ? "default" : "ghost"}
                  onClick={() => setPeriod(p)}
                >
                  {PERIOD_LABELS[p]}
                </Button>
              ))}
            </div>
          </div>

          {isLoading && (
            <p className="text-center text-muted-foreground py-12">Loading leaderboard…</p>
          )}

          {!isLoading && entries.length === 0 && (
            <p className="text-center text-muted-foreground py-12">
              No entries yet — be the first on the board!
            </p>
          )}

          <div className="max-w-2xl mx-auto space-y-3">
            {entries.map((entry) => (
              <Card
                key={entry.rank}
                className={`hover:shadow-md transition-shadow ${
                  entry.rank === 1 ? "border-amber-300 bg-amber-50/50 dark:bg-amber-950/10" : ""
                }`}
              >
                <CardContent className="flex items-center gap-4 py-4 px-5">
                  {/* Rank */}
                  <div className="w-10 flex items-center justify-center shrink-0">
                    {entry.rank <= 3 ? (
                      <Medal className={`h-7 w-7 ${MEDAL_COLORS[entry.rank - 1]}`} />
                    ) : (
                      <span className="text-base font-bold text-muted-foreground">#{entry.rank}</span>
                    )}
                  </div>

                  {/* Name + meta */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-sm">
                        {role === "DONOR" ? (
                          <Link to={`/donor/${entry.id}`} className="hover:text-primary underline-offset-2 hover:underline">
                            {entry.name}
                          </Link>
                        ) : entry.name}
                      </p>
                      {entry.verified_badge && (
                        <Badge className="bg-primary/10 text-primary text-[10px] px-1.5 h-5">Verified</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground capitalize mt-0.5">
                      {entry.donor_type?.toLowerCase() ?? entry.vehicle_type?.toLowerCase()}
                    </p>
                    {entry.reputation_score != null && (
                      <p className="text-xs flex items-center gap-1 mt-0.5 text-amber-600">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {entry.reputation_score.toFixed(1)} reputation
                      </p>
                    )}
                  </div>

                  {/* Score */}
                  <div className="text-right shrink-0">
                    <p className="text-xl font-bold text-primary">{entry.score.toLocaleString("en-IN")}</p>
                    <p className="text-xs text-muted-foreground">
                      {period === "week" ? "deliveries" : "pts"}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {entries.length > 0 && (
            <div className="text-center mt-10">
              <Button asChild>
                <Link to="/login">Join the leaderboard — start rescuing food</Link>
              </Button>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
