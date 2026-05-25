import { Heart, ArrowRight, Utensils, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuthModal } from "@/contexts/AuthModalContext";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "react-router-dom";

type PublicStats = { meals_rescued: number; active_volunteers: number; partner_ngos: number };

function AnimatedCount({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="text-center">
      <p className="text-2xl font-extrabold text-white">{typeof value === "number" ? value.toLocaleString("en-IN") : value}</p>
      <p className="text-xs text-white/70 mt-0.5">{label}</p>
    </div>
  );
}

export const HeroSection = () => {
  const { data } = useQuery<PublicStats>({
    queryKey: ["public", "stats"],
    queryFn: () => api("/api/stats/public"),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
  const { user } = useAuth();
  const { openRegister } = useAuthModal();

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-background to-secondary/10 py-20 md:py-32">
      <div className="container mx-auto px-4 text-center">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/15 px-4 py-1.5 text-sm font-medium text-primary mb-6">
          <Heart className="h-4 w-4 fill-primary" />
          Rescuing Food, Nourishing Lives
        </div>

        {/* Hindi + English headline */}
        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-3">
          <span className="block text-foreground">खाना बचाओ, ज़िंदगी बनाओ</span>
          <span className="block text-2xl md:text-3xl font-semibold text-muted-foreground mt-2">
            Rescue Food. Nourish Lives.
          </span>
        </h1>

        <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 mt-4">
          Connecting surplus food from restaurants &amp; bakeries to verified NGOs in real time —
          powered by AI, secured by GPS, driven by community.
        </p>

        <div className="flex flex-wrap justify-center gap-4 mb-12">
          {user ? (
            <Button asChild size="lg" className="text-base gap-2">
              <Link to="/dashboard"><Utensils className="h-4 w-4" /> Go to Dashboard</Link>
            </Button>
          ) : (
            <>
              <Button size="lg" className="text-base gap-2" onClick={() => openRegister("donor")}>
                <Utensils className="h-4 w-4" /> Donate Surplus Food
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="text-base gap-2 border-secondary text-secondary hover:bg-secondary hover:text-secondary-foreground"
                onClick={() => openRegister("volunteer")}
              >
                <Truck className="h-4 w-4" /> Volunteer to Deliver <ArrowRight className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>

        {/* Live stats strip */}
        <div className="inline-flex items-center gap-6 md:gap-10 bg-primary rounded-2xl px-6 py-4 shadow-xl">
          <AnimatedCount value={data?.meals_rescued ?? "…"} label="Meals Rescued" />
          <div className="h-8 w-px bg-white/20" />
          <AnimatedCount value={data?.active_volunteers ?? "…"} label="Active Volunteers" />
          <div className="h-8 w-px bg-white/20" />
          <AnimatedCount value={data?.partner_ngos ?? "…"} label="Partner NGOs" />
        </div>
      </div>

      {/* decorative blobs */}
      <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-primary/5 blur-3xl" />
      <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-secondary/5 blur-3xl" />
    </section>
  );
};
