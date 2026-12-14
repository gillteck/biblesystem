import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { parseSessionRow, type BroadcastState } from "@/lib/graphics";

export type SyncStatus = "connecting" | "live" | "polling" | "offline";

/**
 * Keeps a broadcast session in sync via realtime, with a polling fallback.
 * The last valid state is kept on network errors (never blanks the output).
 */
export function useBroadcastSession(sessionId: string, opts: { pollMs?: number } = {}) {
  const pollMs = opts.pollMs ?? 4000;
  const [state, setState] = useState<BroadcastState | null>(null);
  const [status, setStatus] = useState<SyncStatus>("connecting");
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const revRef = useRef(-1);

  const accept = (row: unknown) => {
    const next = parseSessionRow(row);
    if (!next) return;
    if (next.revision < revRef.current) return; // ignore stale
    revRef.current = next.revision;
    setState(next);
  };

  useEffect(() => {
    let cancelled = false;
    revRef.current = -1;
    setState(null);
    setLoaded(false);

    const fetchOnce = async () => {
      const { data, error } = await supabase.from("broadcast_sessions").select("*").eq("id", sessionId).maybeSingle();
      if (cancelled) return;
      setLoaded(true);
      if (error) {
        setError(error.message);
        setStatus("offline");
        return;
      }
      setError(data ? null : "Session not found");
      accept(data);
    };
    fetchOnce();

    let realtimeOk = false;
    const channel = supabase
      .channel(`bs-${sessionId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "broadcast_sessions", filter: `id=eq.${sessionId}` },
        (payload) => accept(payload.new),
      )
      .subscribe((s) => {
        if (cancelled) return;
        realtimeOk = s === "SUBSCRIBED";
        setStatus(realtimeOk ? "live" : "polling");
        if (realtimeOk) fetchOnce();
      });

    const t = setInterval(() => {
      if (!realtimeOk || document.visibilityState === "visible") fetchOnce();
    }, realtimeOk ? pollMs * 3 : pollMs);

    return () => {
      cancelled = true;
      clearInterval(t);
      supabase.removeChannel(channel);
    };
  }, [sessionId, pollMs]);

  return { state, status, error, loaded, setState: (s: BroadcastState) => accept(s) };
}
