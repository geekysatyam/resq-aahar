import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Trophy, Medal } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuthModal } from "@/contexts/AuthModalContext";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "react-router-dom";

type Entry = {
  rank: number;
  name: string;
  score: number;
  donor_type?: string;
  verified_badge?: boolean;
  badges?: { id: string; name: string }[];
};

type LeaderboardResponse = { entries: Entry[] };

const MEDAL_COLORS = ["text-yellow-500", "text-slate-400", "text-amber-600"];

export const LeaderboardPreview = () => {
  const { data } = useQuery<LeaderboardResponse>({
    queryKey: ["leaderboard", "donor", "month"],
    queryFn: () => api("/api/leaderboard?role=DONOR&period=month"),
    staleTime: 300_000,
  });
  const { user } = useAuth();
  const { openRegister } = useAuthModal();
  const top5 = data?.entries?.slice(0, 5) ?? [];

  return (
    <section className="py-16 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20">
      <div className="container mx-auto px-4">
        <div className="flex items-center gap-2 justify-center mb-2">
          <Trophy className="h-5 w-5 text-amber-500" />
          <h2 className="text-2xl md:text-3xl font-bold">Top Donors This Month</h2>
        </div>
        <p className="text-center text-muted-foreground text-sm mb-10">
          Champions who rescued the most food this month
        </p>

        <div className="max-w-md mx-auto space-y-3">
          {top5.length === 0 && (
            <p className="text-center text-muted-foreground py-6">No data yet — start donating to appear here!</p>
          )}
          {top5.map((entry) => (
            <Card
              key={entry.rank}
              className={`hover:shadow-md transition-shadow ${entry.rank === 1 ? "border-amber-300 shadow-amber-100" : ""}`}
            >
              <CardContent className="flex items-center gap-4 py-3 px-4">
                <div className="w-8 flex items-center justify-center shrink-0">
                  {entry.rank <= 3 ? (
                    <Medal className={`h-6 w-6 ${MEDAL_COLORS[entry.rank - 1]}`} />
                  ) : (
                    <span className="text-sm font-bold text-muted-foreground">#{entry.rank}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate">{entry.name}</p>
                  <p className="text-xs text-muted-foreground capitalize">{entry.donor_type?.toLowerCase()}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-bold text-primary">{entry.score}</p>
                  <p className="text-xs text-muted-foreground">pts</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="text-center mt-8">
          {user ? (
            <Button asChild variant="outline" className="border-amber-400 text-amber-700 hover:bg-amber-50">
              <Link to="/dashboard">Go to Dashboard</Link>
            </Button>
          ) : (
            <Button variant="outline" className="border-amber-400 text-amber-700 hover:bg-amber-50" onClick={() => openRegister("donor")}>
              Join them — start donating
            </Button>
          )}
        </div>
      </div>
    </section>
  );
};
