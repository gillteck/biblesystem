import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod";
import { GraphicStage } from "@/components/broadcast/GraphicRenderer";
import { useBroadcastSession } from "@/hooks/use-broadcast-session";
import { parseOutputMode, resolveOutput } from "@/lib/graphics";

export const Route = createFileRoute("/output/$session")({
  ssr: false,
  validateSearch: z.object({ mode: z.string().optional() }),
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
  const { mode } = Route.useSearch();
  const { state } = useBroadcastSession(session, { pollMs: 3000 });
  const out = resolveOutput(state, parseOutputMode(mode));

  useEffect(() => {
    const els = [document.documentElement, document.body];
    els.forEach((el) => el.style.setProperty("background", "transparent", "important"));
    document.body.style.overflow = "hidden";
    document.body.style.margin = "0";
  }, []);

  return (
    <div style={{ width: 1920, height: 1080, overflow: "hidden", position: "fixed", inset: 0 }}>
      {out?.kind === "blackout" && <div data-testid="blackout" style={{ position: "absolute", inset: 0, background: "#000" }} />}
      {out?.kind === "graphic" && (
        <GraphicStage
          fixed
          design={out.graphic.design}
          data={out.graphic.data}
          animKey={`${out.graphic.templateId}-${out.graphic.label}`}
        />
      )}
    </div>
  );
}
