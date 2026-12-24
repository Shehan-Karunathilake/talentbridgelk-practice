import { useCallback, useEffect, useState } from "react";
import { readWithDeadline } from "./remoteData";

// load must have a stable identity (module function or useCallback).
export function useRemoteData(key, load, { delay = 0, enabled = true } = {}) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  const [identity, setIdentity] = useState({ key, enabled, generation: 0 });
  // Invalidate the displayed result when switching away and back to the same key.
  if (identity.key !== key || identity.enabled !== enabled) {
    setIdentity({ key, enabled, generation: identity.generation + 1 });
  }
  const generation = identity.generation;
  const retry = useCallback(() => setRevision(n => n + 1), []);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await readWithDeadline(load, controller.signal);
        if (!controller.signal.aborted) setResult({ key, revision, generation, status: "ready", data });
      } catch {
        if (!controller.signal.aborted) setResult({ key, revision, generation, status: "error" });
      }
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, revision, generation, load, delay, enabled]);
  if (!enabled) return { status: "idle", data: null, retry };
  const current = result?.key === key && result?.revision === revision && result?.generation === generation ? result : null;
  return { status: current?.status || "loading", data: current?.data ?? null, retry };
}
