import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { GraphicStage } from "@/components/broadcast/GraphicRenderer";
import { useBroadcastSession } from "@/hooks/use-broadcast-session";
import { parseOutputMode, resolveOutput, STAGE_H, STAGE_W } from "@/lib/graphics";

export const Route = createFileRoute("/output/$session")({
  ssr: false,
  validateSearch: z.object({ mode: z.string().optional(), debug: z.coerce.string().optional() }),
  head: () => ({
    meta: [
      { title: "Live output — Sanctuary Broadcast" },
      { name: "description", content: "Transparent 1920×1080 browser source." },
      { property: "og:title", content: "Live output — Sanctuary Broadcast" },
      { property: "og:description", content: "Transparent 1920×1080 browser source." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Output,
});

function Output() {
  const { session } = Route.useParams();
  const { mode, debug } = Route.useSearch();
  const { state } = useBroadcastSession(session, { pollMs: 3000 });
  const out = resolveOutput(state, parseOutputMode(mode));
  const [measure, setMeasure] = useState<{ scale: number; width: number; height: number } | null>(null);

  useEffect(() => {
    // Clean broadcast endpoint: transparent, no margins, no scrollbars — on both html and body.
    const els = [document.documentElement, document.body];
    els.forEach((el) => {
      el.style.setProperty("background", "transparent", "important");
      el.style.setProperty("margin", "0", "important");
      el.style.setProperty("padding", "0", "important");
      el.style.setProperty("overflow", "hidden", "important");
    });
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden">
      {out?.kind === "blackout" && <div data-testid="blackout" style={{ position: "absolute", inset: 0, background: "#000" }} />}
      {out?.kind === "graphic" && (
        <GraphicStage
          fit
          design={out.graphic.design}
          data={out.graphic.data}
          animKey={`${out.graphic.templateId}-${out.graphic.label}`}
          onMeasure={setMeasure}
        />
      )}
      {debug != null && (
        <div
          data-testid="output-debug"
          style={{
            position: "absolute",
            left: 8,
            top: 8,
            zIndex: 9999,
            background: "rgba(0,0,0,0.75)",
            color: "#0f0",
            font: "12px/1.5 monospace",
            padding: "6px 10px",
            borderRadius: 4,
            pointerEvents: "none",
            whiteSpace: "pre",
          }}
        >
          {`Logical Canvas: ${STAGE_W} × ${STAGE_H}\nAspect Ratio: 16:9\nViewport: ${measure?.width ?? 0} × ${measure?.height ?? 0}\nScale: ${(measure?.scale ?? 0).toFixed(4)}\nOutput Mode: ${parseOutputMode(mode)}`}
        </div>
      )}
    </div>
  );
}
