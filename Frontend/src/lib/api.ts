const RAILWAY_API_DEFAULT = "https://resqaahar-backend-production.up.railway.app";

/** API base: VITE_API_URL if set; in dev empty string uses Vite proxy (/api → backend). */
function resolveApiBase(): string {
  const v = import.meta.env.VITE_API_URL;
  if (v != null && String(v).trim() !== "") return String(v).replace(/\/$/, "");
  if (import.meta.env.DEV) return "";
  if (import.meta.env.PROD) {
    console.warn(
      "[ResQaahar] VITE_API_URL missing at build time — using Railway default. " +
        "Set VITE_API_URL in Vercel → Environment Variables and redeploy."
    );
    return RAILWAY_API_DEFAULT;
  }
  return "http://localhost:3001";
}

/** Realtime gateway (Socket.io). */
export function resolveSocketBase(): string {
  const s = import.meta.env.VITE_SOCKET_URL;
  if (s != null && String(s).trim() !== "") return String(s).replace(/\/$/, "");
  const v = import.meta.env.VITE_API_URL;
  if (v != null && String(v).trim() !== "") return String(v).replace(/\/$/, "");
  if (import.meta.env.DEV) return import.meta.env.VITE_API_URL?.trim() ? String(import.meta.env.VITE_API_URL).replace(/\/$/, "") : "http://localhost:3001";
  if (import.meta.env.PROD) return RAILWAY_API_DEFAULT;
  return "http://localhost:3001";
}

const base = resolveApiBase();

export function getToken(): string | null {
  return localStorage.getItem("resqaahar_token");
}

export function setToken(t: string | null) {
  if (t) localStorage.setItem("resqaahar_token", t);
  else localStorage.removeItem("resqaahar_token");
}

export async function api<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const headers = new Headers(opts.headers);
  const isForm = opts.body instanceof FormData;
  if (!isForm) headers.set("Content-Type", "application/json");
  const t = getToken();
  if (t) headers.set("Authorization", `Bearer ${t}`);
  const url = path.startsWith("http") ? path : `${base}${path}`;
  const r = await fetch(url, { ...opts, headers });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) {
    setToken(null);
    try {
      window.dispatchEvent(new CustomEvent("resqaahar:session-expired"));
    } catch {
      /* noop */
    }
  }
  if (!r.ok) throw new Error((data as { error?: string }).error || r.statusText);
  return data as T;
}

export { base as apiBase };
export const socketBase = resolveSocketBase();
