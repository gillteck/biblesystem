import { useEffect, useRef, useState, type CSSProperties } from "react";
import { STAGE_H, STAGE_W, bindText, type Design } from "@/lib/graphics";

/** Renders a design on a 1920×1080 stage, scaled to fit its parent. Used by editor, monitors and output. */
export function GraphicStage({
  design,
  data,
  fixed,
  children,
  animKey,
  animate = true,
}: {
  design: Design | null;
  data: Record<string, string>;
  fixed?: boolean | undefined;
  children?: React.ReactNode;
  animKey?: string | undefined;
  animate?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(fixed ? 1 : 0);

  useEffect(() => {
    if (fixed || !ref.current) return;
    const el = ref.current;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / STAGE_W));
    ro.observe(el);
    setScale(el.clientWidth / STAGE_W);
    return () => ro.disconnect();
  }, [fixed]);

  return (
    <div
      ref={ref}
      className="relative overflow-hidden"
      style={fixed ? { width: STAGE_W, height: STAGE_H } : { width: "100%", aspectRatio: "16 / 9" }}
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})` }}
      >
        {design && (
          <div
            key={animKey}
            data-testid="graphic"
            className="gfx-motion"
            style={{ position: "absolute", inset: 0, background: design.background,
              animationName: animate && design.transition !== "none" ? `gfx-${design.transition}` : "none",
              animationDuration: `${design.transitionDuration ?? (design.transition === "slide" ? 500 : 450)}ms`,
              animationTimingFunction: design.transitionEasing ?? "ease-out",
            }}
          >
            {[...design.elements]
              .sort((a, b) => a.z - b.z)
              .map((el) => (
                <div
                  key={el.id}
                  className="gfx-motion"
                  style={{
                    animationName: animate && el.animation && el.animation !== "none" ? `gfx-${el.animation}` : "none",
                    animationDuration: `${el.animationDuration ?? 450}ms`,
                    animationDelay: `${el.animationDelay ?? 0}ms`,
                    animationTimingFunction: el.animationEasing ?? "ease-out",
                    "--gfx-opacity": el.opacity,
                    position: "absolute",
                    left: el.x,
                    top: el.y,
                    width: el.w,
                    height: el.h,
                    opacity: el.opacity,
                    zIndex: el.z,
                    background: el.type === "rect" ? el.fill : undefined,
                    borderRadius: el.radius,
                    fontFamily: el.fontFamily ? `"${el.fontFamily}", serif` : undefined,
                    fontSize: el.fontSize,
                    fontWeight: el.fontWeight,
                    color: el.color,
                    textAlign: el.align,
                    lineHeight: 1.25,
                    whiteSpace: "pre-wrap",
                    overflow: "hidden",
                    display: "flex",
                    alignItems: "center",
                    justifyContent:
                      el.align === "center" ? "center" : el.align === "right" ? "flex-end" : "flex-start",
                  } as CSSProperties}
                >
                  {el.type === "text" && <span style={{ width: "100%" }}>{bindText(el.text ?? "", data)}</span>}
                  {el.type === "image" && el.src && (
                    <img src={el.src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  )}
                </div>
              ))}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
