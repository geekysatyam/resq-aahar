import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useAuthModal } from "@/contexts/AuthModalContext";
import { ReactNode } from "react";

export const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  const { user, loading } = useAuth();
  const { openLogin } = useAuthModal();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) {
      openLogin();
      navigate("/", { replace: true });
    }
  }, [loading, user, openLogin, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        Loading…
      </div>
    );
  }

  if (!user) return null;
  return <>{children}</>;
};
