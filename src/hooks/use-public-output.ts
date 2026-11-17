import { useEffect, useRef, useState } from "react";
import { parseSessionRow, type BroadcastState } from "@/lib/graphics";

/** Polls the public output endpoint; keeps the last valid frame on errors. */
export function usePublicOutput(sessionId: string, pollMs = 700) {
  const [state, setState] = useState<BroadcastState | null>(null);
  const rev = useRef(-1);
  useEffect(() => {
    let cancelled = false;
    let t: ReturnType<typeof setTimeout>;
    rev.current = -1;
    setState(null);
    const tick = async () => {
      try {
        const res = await fetch(`/api/public/output/${encodeURIComponent(sessionId)}`, { cache: "no-store" });
        if (res.ok) {
          const next = parseSessionRow(await res.json());
          if (!cancelled && next && next.revision >= rev.current) { rev.current = next.revision; setState(next); }
        }
      } catch { /* keep last frame */ }
      if (!cancelled) t = setTimeout(tick, pollMs);
    };
    tick();
    return () => { cancelled = true; clearTimeout(t); };
  }, [sessionId, pollMs]);
  return { state };
}
