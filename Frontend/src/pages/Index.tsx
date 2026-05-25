import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useAuthModal } from "@/contexts/AuthModalContext";
import { HeroSection } from "@/components/home/HeroSection";
import { KPICards } from "@/components/home/KPICards";
import { HowItWorks } from "@/components/home/HowItWorks";
import { Articles } from "@/components/home/Articles";
import { ActivityFeed } from "@/components/home/ActivityFeed";
import { NGODirectory } from "@/components/home/NGODirectory";
import { LeaderboardPreview } from "@/components/home/LeaderboardPreview";
import { VolunteerCTABanner } from "@/components/home/VolunteerCTABanner";
import { Footer } from "@/components/home/Footer";

const NAV_LINKS = [
  { label: "How It Works", href: "#how-it-works" },
  { label: "NGO Directory", href: "#ngos" },
  { label: "Leaderboard", href: "/leaderboard" },
  { label: "Community", href: "/community" },
  { label: "Articles", href: "#articles" },
];

const Index = () => {
  const { user } = useAuth();
  const { openLogin, openRegister } = useAuthModal();

  return (
    <div className="min-h-screen">
      {/* ── Top nav ─────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-background/90 backdrop-blur border-b">
        <div className="container mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <Link to="/" className="text-xl font-extrabold shrink-0">
            <span className="text-primary">ResQ</span>
            <span className="text-secondary">aahar</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
            {NAV_LINKS.map((l) =>
              l.href.startsWith("/") ? (
                <Link key={l.label} to={l.href} className="hover:text-foreground transition-colors">
                  {l.label}
                </Link>
              ) : (
                <a key={l.label} href={l.href} className="hover:text-foreground transition-colors">
                  {l.label}
                </a>
              )
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <Button asChild size="sm">
                <Link to="/dashboard">Dashboard</Link>
              </Button>
            ) : (
              <>
                <Button size="sm" variant="ghost" onClick={openLogin}>
                  Login
                </Button>
                <Button size="sm" onClick={() => openRegister()}>
                  Register
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── Section 1: Hero ─────────────────────────────────────────────────── */}
      <HeroSection />

      {/* ── Section 2: KPI Impact Bar ───────────────────────────────────────── */}
      <KPICards />

      {/* ── Section 3: How It Works ─────────────────────────────────────────── */}
      <div id="how-it-works">
        <HowItWorks />
      </div>

      {/* ── Section 4: Real-Time Activity Feed ──────────────────────────────── */}
      <ActivityFeed />

      {/* ── Section 5: NGO Partners Directory ───────────────────────────────── */}
      <div id="ngos">
        <NGODirectory />
      </div>

      {/* ── Section 6: Donor Leaderboard Preview ─────────────────────────────── */}
      <div id="leaderboard">
        <LeaderboardPreview />
      </div>

      {/* ── Section 7: Articles / Blog ──────────────────────────────────────── */}
      <div id="articles">
        <Articles />
      </div>

      {/* ── Section 8: Volunteer CTA Banner ─────────────────────────────────── */}
      <VolunteerCTABanner />

      {/* ── Section 9: Footer ────────────────────────────────────────────────── */}
      <Footer />
    </div>
  );
};

export default Index;
