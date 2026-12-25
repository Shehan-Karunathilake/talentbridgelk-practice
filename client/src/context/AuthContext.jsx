import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api";
import { isExpired, isRejectedSession, nextSession, sessionKey } from "../lib/sessionLifecycle";
import { AuthContext } from "./authContextValue";
import { previewAuthValue } from "./previewAuthValue";
import { PREVIEW_MODE } from "../lib/previewMode";

const CHECK_TIMEOUT = 12000;

export function AuthProvider({ children }) {
  return PREVIEW_MODE
    ? <AuthContext.Provider value={previewAuthValue}>{children}</AuthContext.Provider>
    : <AuthenticatedAuthProvider>{children}</AuthenticatedAuthProvider>;
}

function AuthenticatedAuthProvider({ children }) {
  const [auth, setAuth] = useState({ session: null, ready: false, generation: 0, error: "" });
  const [revision, setRevision] = useState(0);
  const [sessionRevision, setSessionRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [signingOut, setSigningOut] = useState(false);
  const logoutLock = useRef(false);
  const supabaseRef = useRef(null);

  useEffect(() => {
    let active = true;
    let events = 0;
    let subscription;
    // A late bootstrap promise may not override a newer auth event.
    const eventAtStart = 0;
    const timeout = setTimeout(() => {
      if (active && events === eventAtStart) {
        events++;
        setAuth(previous => nextSession(previous, previous.session, "Session check timed out. Try again."));
      }
    }, CHECK_TIMEOUT);
    void import("../lib/supabase").then(({ supabase }) => {
      if (!active) return null;
      supabaseRef.current = supabase;
      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        // Never await Supabase calls from inside this callback.
        events++;
        if (active) setAuth(previous => nextSession(previous, session));
      });
      subscription = listener.subscription;
      return supabase.auth.getSession();
    }).then(result => {
      if (!result) return;
      const { data, error } = result;
      if (!active || events !== eventAtStart) return;
      clearTimeout(timeout);
      if (error) throw error;
      setAuth(previous => nextSession(previous, data?.session ?? null));
    }).catch(() => {
      if (!active || events !== eventAtStart) return;
      clearTimeout(timeout);
      setAuth(previous => nextSession(previous, previous.session, "Could not check your session. Try again."));
    });
    return () => {
      active = false;
      clearTimeout(timeout);
      subscription?.unsubscribe();
    };
  }, [sessionRevision]);

  const userId = auth.session?.user?.id ?? null;
  const token = sessionKey(auth.session);
  const key = `${userId}:${auth.generation}:${revision}`;
  const refreshProfile = useCallback(() => {
    setRevision(n => n + 1);
    setSessionRevision(n => n + 1);
  }, []);

  // Re-check stored session at the expiry boundary and when the browser returns
  // from sleep. SDK refresh events handle normal token rotation.
  useEffect(() => {
    const supabase = supabaseRef.current;
    if (!token || auth.error || !supabase) return;
    let active = true;
    let checking = false;
    let checkTimeout;
    const check = async () => {
      if (!active || checking) return;
      checking = true;
      const update = (session, error = "") => {
        if (active) setAuth(previous => sessionKey(previous.session) === token
          ? nextSession(previous, session, error) : previous);
      };
      let timedOut = false;
      checkTimeout = setTimeout(() => {
        timedOut = true;
        update(auth.session, "Session check timed out. Try again.");
      }, CHECK_TIMEOUT);
      try {
        const { data, error } = await supabase.auth.getSession();
        if (timedOut) return;
        if (error) throw error;
        const session = data?.session ?? null;
        if (isExpired(session)) update(session, "Your session expired. Sign out and sign in again.");
        else update(session);
      } catch {
        if (!timedOut) update(auth.session, "Could not check your session. Try again.");
      } finally {
        clearTimeout(checkTimeout);
        checking = false;
      }
    };
    const expiry = auth.session?.expires_at;
    const expiryTimer = Number.isFinite(expiry)
      ? setTimeout(check, Math.max(0, expiry * 1000 - Date.now() + 100))
      : undefined;
    const onVisible = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      active = false;
      clearTimeout(expiryTimer);
      clearTimeout(checkTimeout);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [token, auth.session, auth.error]);

  useEffect(() => {
    const supabase = supabaseRef.current;
    if (!userId || auth.error || !token || !supabase) return;
    let cancelled = false;
    let controller;
    let timeout;
    let running = false;
    const verify = async () => {
      if (cancelled || running) return;
      running = true;
      controller = new AbortController();
      const request = controller;
      timeout = setTimeout(() => {
        request.abort();
        if (!cancelled) setResult({ key, status: "error", role: null, error: "Account check timed out. Try again." });
      }, CHECK_TIMEOUT);
      try {
        const profile = await apiFetch("/api/profile/me", { signal: request.signal, cache: "no-store" });
        if (cancelled || request.signal.aborted) return;
        if (profile?.userId !== userId) throw new Error("Account changed. Please retry.");
        if (profile.profileRequired === true && profile.role === null) {
          setResult({ key, status: "missing", role: null });
        } else if (["student", "employer", "admin"].includes(profile.role)) {
          setResult({ key, status: "ready", role: profile.role });
        } else {
          throw new Error("Invalid profile response");
        }
      } catch (error) {
        if (!cancelled && !request.signal.aborted) {
          setResult({
            key, status: isRejectedSession(error) ? "expired" : "error", role: null,
            error: isRejectedSession(error)
              ? "Your session is no longer valid. Sign out and sign in again."
              : "Could not verify your account. Try again.",
          });
        }
      } finally {
        clearTimeout(timeout);
        running = false;
      }
    };
    void verify();
    // Detect profile/role changes and revoked sessions while a page stays open.
    // Background checks do not discard form state unless verification fails.
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") void verify();
    }, 60000);
    const onVisible = () => { if (document.visibilityState === "visible") void verify(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      cancelled = true;
      controller?.abort();
      clearTimeout(timeout);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [userId, token, key, auth.error]);

  const signOut = useCallback(async () => {
    if (logoutLock.current) return false;
    const supabase = supabaseRef.current;
    if (!supabase) return false;
    logoutLock.current = true;
    setSigningOut(true);
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      return true;
    } finally {
      logoutLock.current = false;
      setSigningOut(false);
    }
  }, []);

  const current = !auth.error && userId && result?.key === key ? result : null;
  const profileStatus = !auth.ready ? "loading" : auth.error ? "error" : !userId ? "signed-out" : current?.status || "loading";
  const value = {
    session: auth.session,
    user: auth.session?.user ?? null,
    role: current?.role ?? null,
    loading: !auth.ready || profileStatus === "loading",
    profileStatus,
    profileError: auth.error || current?.error || "",
    refreshProfile,
    signOut,
    signingOut,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
