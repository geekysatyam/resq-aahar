import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from "react";
import { api, setToken, getToken } from "@/lib/api";
import { disconnectSocket } from "@/lib/socket";

export type UserRole = "donor" | "volunteer" | "ngo" | "admin" | "super_admin";

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  kyc_status?: string;
  kyc_doc_url?: string | null;
  kyc_rejection_reason?: string | null;
  points?: number;
  // NGO fields
  capacity_status?: boolean;
  max_capacity_kg?: number;
  current_inventory_kg?: number;
  shortage_mode?: boolean;
  food_type_preferences?: string[];
  operating_hours?: { open: string; close: string };
  trust_score?: number;
  beneficiary_count?: number;
  // Volunteer fields
  availability_status?: "ONLINE" | "OFFLINE" | "BUSY";
  reputation_score?: number;
  vehicle_type?: string;
  // Gamification
  streak_days?: number;
  level?: number;
  badges?: Array<{ id: string; name: string; earned_at?: string } | string>;
  weekly_progress?: number;
  weekly_goal?: number;
  monthly_points?: number;
}

function mapRole(r: string): UserRole {
  const x = r.toLowerCase();
  if (x === "donor" || x === "volunteer" || x === "ngo" || x === "admin" || x === "super_admin") return x;
  return "donor";
}

interface AuthContextType {
  user: AppUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (p: { email: string; password: string; name: string; role: UserRole }) => Promise<void>;
  googleAuth: (credential: string, role?: UserRole) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    const t = getToken();
    if (!t) {
      setUser(null);
      return;
    }
    const me = await api<AppUser & { role: string }>("/api/me");
    setUser({
      id: me.id,
      name: me.name,
      email: me.email,
      role: mapRole(me.role),
      kyc_status: me.kyc_status,
      kyc_doc_url: me.kyc_doc_url ?? null,
      kyc_rejection_reason: me.kyc_rejection_reason ?? null,
      points: me.points,
      capacity_status: me.capacity_status,
      max_capacity_kg: me.max_capacity_kg,
      current_inventory_kg: me.current_inventory_kg,
      shortage_mode: me.shortage_mode,
      food_type_preferences: me.food_type_preferences ?? [],
      operating_hours: me.operating_hours,
      trust_score: me.trust_score,
      beneficiary_count: me.beneficiary_count,
      availability_status: me.availability_status,
      reputation_score: me.reputation_score,
      vehicle_type: me.vehicle_type,
      streak_days: me.streak_days,
      level: me.level,
      badges: me.badges ?? [],
      weekly_progress: me.weekly_progress,
      weekly_goal: me.weekly_goal,
      monthly_points: me.monthly_points,
    });
  }, []);

  useEffect(() => {
    refreshMe()
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, [refreshMe]);

  useEffect(() => {
    const onSessionExpired = () => setUser(null);
    window.addEventListener("resqaahar:session-expired", onSessionExpired);
    return () => window.removeEventListener("resqaahar:session-expired", onSessionExpired);
  }, []);

  const googleAuth = async (credential: string, role?: UserRole) => {
    const res = await api<{ token: string }>("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ credential, role: role?.toUpperCase() }),
    });
    setToken(res.token);
    await refreshMe();
  };

  const login = async (email: string, password: string) => {
    const res = await api<{ token: string }>("/api/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setToken(res.token);
    await refreshMe();
  };

  const register = async (p: {
    email: string;
    password: string;
    name: string;
    role: UserRole;
  }) => {
    const res = await api<{ token: string }>("/api/register", {
      method: "POST",
      body: JSON.stringify({
        email: p.email,
        password: p.password,
        name: p.name,
        role: p.role.toUpperCase(),
      }),
    });
    setToken(res.token);
    await refreshMe();
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    disconnectSocket();
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, googleAuth, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
