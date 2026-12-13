import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/api";
import { AuthContext } from "./authContextValue";

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState({ session: null, ready: false, generation: 0 });
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    // Keep the Supabase callback synchronous; fetch profile in a separate effect.
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuth((previous) => ({
        session,
        ready: true,
        generation: previous.generation +
          (previous.session?.user?.id !== session?.user?.id ? 1 : 0),
      }));
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const userId = auth.session?.user?.id ?? null;
  const key = `${userId}:${auth.generation}:${revision}`;
  const refreshProfile = useCallback(() => setRevision((n) => n + 1), []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const controller = new AbortController();
    apiFetch("/api/profile/me", { signal: controller.signal })
      .then((profile) => {
        if (cancelled) return;
        if (profile?.userId !== userId) throw new Error("Account changed. Please retry.");
        if (profile.profileRequired === true && profile.role === null) {
          setResult({ key, status: "missing", role: null });
        } else if (["student", "employer", "admin"].includes(profile.role)) {
          setResult({ key, status: "ready", role: profile.role });
        } else {
          throw new Error("Invalid profile response");
        }
      })
      .catch((error) => {
        if (!cancelled) setResult({ key, status: "error", role: null, error: error.message });
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [userId, key]);

  const current = userId && result?.key === key ? result : null;
  const profileStatus = !auth.ready ? "loading" : !userId ? "signed-out" : current?.status || "loading";
  const value = {
    session: auth.session,
    user: auth.session?.user ?? null,
    role: current?.role ?? null,
    loading: !auth.ready || profileStatus === "loading",
    profileStatus,
    profileError: current?.error || "",
    refreshProfile,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
