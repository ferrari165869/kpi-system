import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, tokenStore } from "./lib/api";
import type { User } from "./lib/types";

interface AuthCtx {
  user: User | null;
  ready: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}
const Ctx = createContext<AuthCtx>(null!);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener("kpi-unauthorized", onUnauthorized);
    if (!tokenStore.get()) setReady(true);
    else
      api<User>("/auth/me")
        .then(setUser)
        .catch(() => tokenStore.clear())
        .finally(() => setReady(true));
    return () => window.removeEventListener("kpi-unauthorized", onUnauthorized);
  }, []);

  const login = async (username: string, password: string) => {
    const r = await api<{ token: string; user: User }>("/auth/login", { method: "POST", body: { username, password } });
    tokenStore.set(r.token);
    setUser(r.user);
  };
  const logout = () => {
    tokenStore.clear();
    setUser(null);
  };

  return <Ctx.Provider value={{ user, ready, login, logout }}>{children}</Ctx.Provider>;
}
