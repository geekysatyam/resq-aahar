import { createContext, useContext, useState, ReactNode } from "react";
import { AuthModal } from "@/components/AuthModal";
import { UserRole } from "@/contexts/AuthContext";

interface AuthModalContextType {
  openLogin: () => void;
  openRegister: (role?: UserRole) => void;
}

const AuthModalContext = createContext<AuthModalContextType | undefined>(undefined);

export const AuthModalProvider = ({ children }: { children: ReactNode }) => {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [defaultRole, setDefaultRole] = useState<UserRole | undefined>(undefined);

  const openLogin = () => { setMode("login"); setDefaultRole(undefined); setOpen(true); };
  const openRegister = (role?: UserRole) => { setMode("register"); setDefaultRole(role); setOpen(true); };

  return (
    <AuthModalContext.Provider value={{ openLogin, openRegister }}>
      {children}
      <AuthModal open={open} onOpenChange={setOpen} defaultMode={mode} defaultRole={defaultRole} />
    </AuthModalContext.Provider>
  );
};

export const useAuthModal = () => {
  const ctx = useContext(AuthModalContext);
  if (!ctx) throw new Error("useAuthModal must be used within AuthModalProvider");
  return ctx;
};
