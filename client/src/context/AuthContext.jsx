import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { apiFetch } from "../lib/api";
import { AuthContext } from "./authContextValue";

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [roleInfo, setRoleInfo] = useState({ userId: null, role: null });
  const [loading, setLoading] = useState(true);

  // Session ගැනීම සහ login/logout වෙනස්වීම් අසා සිටීම
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id ?? null;

  // User කෙනෙක් login වී ඇති විට පමණක් role එක ගන්න
  useEffect(() => {
    if (!userId) return;

    let cancelled = false;
    apiFetch("/api/profile/me")
      .then((p) => {
        if (!cancelled) setRoleInfo({ userId, role: p.role });
      })
      .catch(() => {
        if (!cancelled) setRoleInfo({ userId, role: "student" });
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const role = roleInfo.userId === userId ? roleInfo.role : null;

  const value = { session, user: session?.user ?? null, role, loading };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}