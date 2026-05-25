import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { useAuthModal } from "@/contexts/AuthModalContext";
import { useAuth } from "@/contexts/AuthContext";

const STATIC_COLS = [
  {
    title: "Community",
    links: [
      { label: "Articles", to: "/#articles" },
      { label: "NGO Directory", to: "/#ngos" },
      { label: "Leaderboard", to: "/leaderboard" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", to: "/privacy" },
      { label: "Terms of Use", to: "/terms" },
      { label: "Contact", to: "/contact" },
    ],
  },
];

export const Footer = () => {
  const { user } = useAuth();
  const { openLogin, openRegister } = useAuthModal();
  const isHashLink = (to: string) => to.startsWith("/#") || to.startsWith("#");

  return (
  <footer className="border-t bg-card text-sm">
    <div className="container mx-auto px-4 py-12">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
        {/* Brand */}
        <div className="col-span-2 md:col-span-1">
          <Link to="/" className="text-xl font-extrabold">
            <span className="text-primary">ResQ</span>
            <span className="text-secondary">aahar</span>
          </Link>
          <p className="mt-3 text-muted-foreground text-xs leading-relaxed">
            Connecting surplus food with people who need it — powered by AI, driven by community.
          </p>
        </div>

        {/* Platform column */}
        <div>
          <p className="font-semibold text-foreground mb-3">Platform</p>
          <ul className="space-y-2">
            <li><a href="/#how-it-works" className="text-muted-foreground hover:text-primary transition-colors">How It Works</a></li>
            {user ? (
              <li><Link to="/dashboard" className="text-muted-foreground hover:text-primary transition-colors">Dashboard</Link></li>
            ) : (
              <>
                <li><button onClick={() => openRegister()} className="text-muted-foreground hover:text-primary transition-colors">Register</button></li>
                <li><button onClick={openLogin} className="text-muted-foreground hover:text-primary transition-colors">Login</button></li>
              </>
            )}
          </ul>
        </div>

        {/* Static columns */}
        {STATIC_COLS.map((col) => (
          <div key={col.title}>
            <p className="font-semibold text-foreground mb-3">{col.title}</p>
            <ul className="space-y-2">
              {col.links.map((l) => (
                <li key={l.label}>
                  {isHashLink(l.to) ? (
                    <a href={l.to} className="text-muted-foreground hover:text-primary transition-colors">
                      {l.label}
                    </a>
                  ) : (
                    <Link to={l.to} className="text-muted-foreground hover:text-primary transition-colors">
                      {l.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-12 pt-6 border-t flex flex-col md:flex-row items-center justify-between gap-3 text-muted-foreground text-xs">
        <p>© {new Date().getFullYear()} ResQaahar. All rights reserved.</p>
        <p className="flex items-center gap-1">
          Made with <Heart className="h-3 w-3 fill-red-500 text-red-500" /> in Amritsar, Punjab
        </p>
      </div>
    </div>
  </footer>
  );
};
