import { useRef, useState } from "react";
import { Maximize2, Grid3x3 } from "lucide-react";
import { GraphicStage } from "./GraphicRenderer";
import type { Graphic } from "@/lib/graphics";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function Monitor({
  kind,
  graphic,
  hidden,
  blackout,
  status,
}: {
  kind: "live" | "preview";
  graphic: Graphic | null;
  hidden?: boolean;
  blackout?: boolean;
  status?: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [guides, setGuides] = useState(false);
  const isLive = kind === "live";
  return (
    <section
      aria-label={isLive ? "Live program monitor" : "Preview monitor"}
      className={cn("min-w-0 overflow-hidden rounded-lg border-2 bg-card", isLive ? "border-live" : "border-preview")}
    >
      <div className="flex items-center gap-2 px-3 py-2">
        <span
          className={cn(
            "rounded px-2 py-0.5 font-mono text-xs font-semibold uppercase tracking-wider",
            isLive ? "bg-live text-live-foreground" : "bg-preview text-preview-foreground",
          )}
        >
          {isLive ? "Program" : "Preview"}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{graphic ? graphic.label : "Empty"}</span>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {status}
          <Button
            variant="ghost"
            size="icon"
            type="button"
            aria-pressed={guides}
            aria-label="Toggle title-safe guides"
            title="Toggle title-safe guides"
            className="h-8 w-8 text-muted-foreground aria-pressed:text-warning"
            onClick={() => setGuides((g) => !g)}
          >
            <Grid3x3 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            type="button"
            aria-label="Fullscreen monitor"
            title="Fullscreen monitor"
            className="h-8 w-8 text-muted-foreground"
            onClick={() => ref.current?.requestFullscreen?.()}
          >
            <Maximize2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div ref={ref} className={cn("monitor-checker relative flex items-center justify-center [&:fullscreen>div:first-child]:max-w-none", guides && "safe-guides")}>
        <div className="w-full max-w-[400px] 2xl:max-w-[480px]">
          <GraphicStage
            design={blackout || hidden ? null : (graphic?.design ?? null)}
            data={graphic?.data ?? {}}
            animKey={graphic ? `${graphic.templateId}-${graphic.label}` : undefined}
          />
        </div>
        {blackout && <div className="absolute inset-0 flex items-center justify-center bg-monitor font-mono text-sm uppercase tracking-widest text-live">Blackout</div>}
        {!blackout && hidden && graphic && (
          <div className="absolute inset-0 flex items-center justify-center font-mono text-sm uppercase tracking-widest text-muted-foreground">
            Hidden
          </div>
        )}
      </div>
    </section>
  );
}
