import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Utensils, Leaf, Trophy, Flame, ShieldCheck, ArrowLeft, Package } from "lucide-react";
import { Footer } from "@/components/home/Footer";
import { formatDistanceToNow } from "date-fns";

type DonorProfileData = {
  id: string;
  name: string;
  points: number;
  badges: { id: string; name: string; earned_at?: string }[];
  streak_days: number;
  verified_badge: boolean;
  donor_type: string | null;
  member_since: string;
  deliveries_completed: number;
  total_kg_rescued: number;
  total_co2_saved: number;
  meals_estimated: number;
};

export default function DonorProfile() {
  const { id } = useParams<{ id: string }>();

  const { data, isLoading, isError } = useQuery<DonorProfileData>({
    queryKey: ["donor-profile", id],
    queryFn: () => api(`/api/users/profile/${id}`),
    enabled: !!id,
    retry: false,
  });

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-50 bg-background/90 backdrop-blur border-b">
        <div className="container mx-auto px-4 h-14 flex items-center gap-4">
          <Button asChild variant="ghost" size="sm">
            <Link to="/leaderboard"><ArrowLeft className="h-4 w-4 mr-1" /> Leaderboard</Link>
          </Button>
          <Link to="/" className="text-lg font-extrabold">
            <span className="text-primary">ResQ</span><span className="text-secondary">aahar</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 container mx-auto px-4 py-10 max-w-2xl">
        {isLoading && <p className="text-center text-muted-foreground py-20">Loading profile…</p>}
        {isError && (
          <div className="text-center py-20 space-y-3">
            <p className="text-muted-foreground">This donor profile doesn't exist or isn't public.</p>
            <Button asChild variant="outline"><Link to="/leaderboard">Back to Leaderboard</Link></Button>
          </div>
        )}
        {data && (
          <div className="space-y-6">
            {/* Hero card */}
            <Card className="border-primary/30 bg-gradient-to-br from-primary/5 to-secondary/5">
              <CardContent className="pt-6 pb-5 flex flex-col items-center text-center gap-3">
                <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-3xl font-extrabold text-primary">
                    {data.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <div className="flex items-center justify-center gap-2">
                    <h1 className="text-2xl font-extrabold">{data.name}</h1>
                    {data.verified_badge && (
                      <ShieldCheck className="h-5 w-5 text-primary" />
                    )}
                  </div>
                  {data.donor_type && (
                    <p className="text-sm text-muted-foreground capitalize mt-0.5">{data.donor_type.toLowerCase()}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    Member {formatDistanceToNow(new Date(data.member_since), { addSuffix: true })}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <span className="font-bold text-primary text-xl">{data.points.toLocaleString("en-IN")}</span>
                  <span className="text-muted-foreground text-xs">points</span>
                  {data.streak_days > 0 && (
                    <span className="flex items-center gap-1 text-amber-600 text-xs font-medium">
                      <Flame className="h-3.5 w-3.5" /> {data.streak_days}-day streak
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Impact stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { icon: Package, label: "Rescues", value: data.deliveries_completed },
                { icon: Utensils, label: "Meals served", value: data.meals_estimated.toLocaleString("en-IN") },
                { icon: Leaf, label: "Kg rescued", value: `${data.total_kg_rescued} kg` },
                { icon: Leaf, label: "CO₂ saved", value: `${data.total_co2_saved} kg` },
              ].map((s) => (
                <Card key={s.label} className="text-center">
                  <CardContent className="pt-4 pb-3">
                    <s.icon className="h-5 w-5 mx-auto mb-1 text-primary" />
                    <p className="text-lg font-bold">{s.value}</p>
                    <p className="text-[11px] text-muted-foreground">{s.label}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Badges */}
            {data.badges?.length > 0 && (
              <Card>
                <CardContent className="pt-5 pb-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Trophy className="h-4 w-4 text-amber-500" />
                    <p className="font-semibold text-sm">Earned Badges</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {data.badges.map((b, i) => (
                      <Badge key={i} variant="secondary" className="text-xs">
                        {typeof b === "string" ? b : b.name}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="text-center">
              <Button asChild><Link to="/login">Join ResQaahar — rescue food too</Link></Button>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
