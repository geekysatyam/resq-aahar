import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, UserRole } from "@/contexts/AuthContext";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Store, Truck, Building2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const roles: { value: UserRole; label: string; icon: React.ElementType; desc: string }[] = [
  { value: "donor", label: "Business Donor", icon: Store, desc: "Restaurants, caterers & bakeries" },
  { value: "volunteer", label: "Volunteer Driver", icon: Truck, desc: "Deliver rescued food" },
  { value: "ngo", label: "NGO / Receiver", icon: Building2, desc: "Shelters & community kitchens" },
];

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

/** Opens Google's OAuth popup and returns the ID token credential string */
function useGoogleOneTap(onCredential: (credential: string) => void, onError: () => void) {
  return useCallback(() => {
    if (!GOOGLE_CLIENT_ID) { onError(); return; }

    // Load the GSI script if not already loaded
    const initGoogle = () => {
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response: { credential: string }) => {
          onCredential(response.credential);
        },
        ux_mode: "popup",
      });
      window.google.accounts.id.prompt();
    };

    if (window.google?.accounts?.id) {
      initGoogle();
    } else {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = initGoogle;
      script.onerror = onError;
      document.head.appendChild(script);
    }
  }, [onCredential, onError]);
}

// Extend window type for GSI
declare global {
  interface Window {
    google: {
      accounts: {
        id: {
          initialize: (config: object) => void;
          prompt: () => void;
          cancel: () => void;
        };
      };
    };
  }
}

interface AuthModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultMode?: "login" | "register";
  defaultRole?: UserRole;
}

export const AuthModal = ({ open, onOpenChange, defaultMode = "login", defaultRole }: AuthModalProps) => {
  const [mode, setMode] = useState<"login" | "register">(defaultMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<UserRole>(defaultRole ?? "donor");
  const [googleRoleStep, setGoogleRoleStep] = useState(false);
  const [pendingCredential, setPendingCredential] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { login, register, googleAuth } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const reset = () => {
    setEmail(""); setPassword(""); setName("");
    setRole(defaultRole ?? "donor");
    setGoogleRoleStep(false); setPendingCredential(null);
    setLoading(false);
  };

  const handleClose = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  const done = () => {
    handleClose(false);
    navigate("/dashboard");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      if (mode === "login") {
        await login(email.trim(), password);
      } else {
        if (!name.trim()) {
          toast({ title: "Name required", variant: "destructive" });
          setLoading(false);
          return;
        }
        await register({ email: email.trim(), password, name: name.trim(), role });
      }
      done();
    } catch (err) {
      toast({
        title: "Authentication failed",
        description: err instanceof Error ? err.message : "Try again",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const onGoogleCredential = useCallback(async (credential: string) => {
    if (mode === "register") {
      setPendingCredential(credential);
      setGoogleRoleStep(true);
      return;
    }
    setLoading(true);
    try {
      await googleAuth(credential);
      done();
    } catch {
      // New Google account on login tab — ask for role
      setPendingCredential(credential);
      setGoogleRoleStep(true);
    } finally {
      setLoading(false);
    }
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const onGoogleError = useCallback(() => {
    toast({ title: "Google sign-in failed", variant: "destructive" });
  }, [toast]);

  const triggerGoogle = useGoogleOneTap(onGoogleCredential, onGoogleError);

  const handleGoogleRoleConfirm = async () => {
    if (!pendingCredential) return;
    setLoading(true);
    try {
      await googleAuth(pendingCredential, role);
      done();
    } catch (err) {
      toast({
        title: "Google sign-in failed",
        description: err instanceof Error ? err.message : "Try again",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader className="text-center">
          <DialogTitle className="text-2xl">
            <span className="text-primary">ResQ</span>
            <span className="text-secondary">aahar</span>
          </DialogTitle>
          <DialogDescription>
            {googleRoleStep
              ? "One last step — choose your role"
              : mode === "login"
              ? "Sign in to your account"
              : "Create a new account"}
          </DialogDescription>
        </DialogHeader>

        {/* ── Google role picker step ── */}
        {googleRoleStep ? (
          <div className="space-y-4 pt-2">
            <RadioGroup value={role} onValueChange={(v) => setRole(v as UserRole)} className="grid gap-2">
              {roles.map((r) => (
                <label
                  key={r.value}
                  className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer ${
                    role === r.value ? "border-primary bg-primary/5" : "border-border"
                  }`}
                >
                  <RadioGroupItem value={r.value} id={`gr-${r.value}`} />
                  <r.icon className="h-5 w-5 text-primary shrink-0" />
                  <div>
                    <p className="text-sm font-medium">{r.label}</p>
                    <p className="text-xs text-muted-foreground">{r.desc}</p>
                  </div>
                </label>
              ))}
            </RadioGroup>
            <Button className="w-full" onClick={handleGoogleRoleConfirm} disabled={loading}>
              {loading ? "Signing in…" : "Continue with Google"}
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => setGoogleRoleStep(false)}>
              Back
            </Button>
          </div>
        ) : (
          <>
            {/* ── Mode tabs ── */}
            <div className="flex gap-2">
              <Button type="button" variant={mode === "login" ? "default" : "outline"} className="flex-1" onClick={() => setMode("login")}>
                Login
              </Button>
              <Button type="button" variant={mode === "register" ? "default" : "outline"} className="flex-1" onClick={() => setMode("register")}>
                Register
              </Button>
            </div>

            {/* ── Google button (only shown when client ID is configured) ── */}
            {GOOGLE_CLIENT_ID && (
              <div className="flex flex-col items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full flex items-center gap-3 h-11"
                  onClick={triggerGoogle}
                  disabled={loading}
                >
                  {/* Google "G" SVG logo */}
                  <svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
                    <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
                    <path d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/>
                    <path d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z" fill="#FBBC05"/>
                    <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
                  </svg>
                  {mode === "login" ? "Sign in with Google" : "Sign up with Google"}
                </Button>
                <div className="flex items-center gap-2 w-full">
                  <div className="flex-1 h-px bg-border" />
                  <span className="text-xs text-muted-foreground">or</span>
                  <div className="flex-1 h-px bg-border" />
                </div>
              </div>
            )}

            {/* ── Email / password form ── */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <div className="space-y-2">
                  <Label htmlFor="auth-name">Name</Label>
                  <Input id="auth-name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="auth-email">Email</Label>
                <Input id="auth-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="auth-password">Password</Label>
                <Input
                  id="auth-password"
                  type="password"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              {mode === "register" && (
                <div className="space-y-3">
                  <Label>Role</Label>
                  <RadioGroup value={role} onValueChange={(v) => setRole(v as UserRole)} className="grid gap-2">
                    {roles.map((r) => (
                      <label
                        key={r.value}
                        className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer ${
                          role === r.value ? "border-primary bg-primary/5" : "border-border"
                        }`}
                      >
                        <RadioGroupItem value={r.value} id={r.value} />
                        <r.icon className="h-5 w-5 text-primary shrink-0" />
                        <div>
                          <p className="text-sm font-medium">{r.label}</p>
                          <p className="text-xs text-muted-foreground">{r.desc}</p>
                        </div>
                      </label>
                    ))}
                  </RadioGroup>
                </div>
              )}
              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
              </Button>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
