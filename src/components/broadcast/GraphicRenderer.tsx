import { useEffect, useRef, useState, type CSSProperties } from "react";
import { STAGE_H, STAGE_W, bindText, type Design, type GraphicElement } from "@/lib/graphics";
import { fitStage } from "@/lib/stage-fit";

/** Text that shrinks its font size until it fits inside its element box. Never grows beyond the configured size. */
function FitText({ el, value }: { el: GraphicElement; value: string }) {
  const base = el.fontSize ?? 40;
  const ref = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState(base);

  useEffect(() => {
    const span = ref.current;
    const box = span?.parentElement;
    if (!span || !box) return;
    let s = base;
    span.style.fontSize = `${s}px`;
    let guard = 90;
    while (guard-- > 0 && s > 8 && (span.scrollHeight > box.clientHeight + 1 || span.scrollWidth > box.clientWidth + 1)) {
      s = Math.max(8, Math.floor(s * 0.92));
      span.style.fontSize = `${s}px`;
    }
    setSize(s);
  }, [value, base, el.w, el.h, el.fontWeight, el.fontFamily, el.align]);

  return (
    <span ref={ref} style={{ width: "100%", fontSize: size }}>
      {value}
    </span>
  );
}

/** Renders a design on a 1920×1080 stage, scaled to fit its parent. Used by editor, monitors and output. */
export function GraphicStage({
  design,
  data,
  fixed,
  fit = false,
  children,
  animKey,
  animate = true,
  onMeasure,
}: {
  design: Design | null;
  data: Record<string, string>;
  fixed?: boolean | undefined;
  fit?: boolean;
  children?: React.ReactNode;
  animKey?: string | undefined;
  animate?: boolean;
  onMeasure?: ((m: { scale: number; x: number; y: number; width: number; height: number }) => void) | undefined;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Initialize from the real viewport so the very first paint is already correct (no scale-0 flash in OBS/vMix).
  const initial = () =>
    fixed ? { scale: 1, x: 0, y: 0 } : fit && typeof window !== "undefined" ? fitStage(window.innerWidth, window.innerHeight) : { scale: 0, x: 0, y: 0 };
  const [scale, setScale] = useState(() => initial().scale);
  const [offset, setOffset] = useState(() => ({ x: initial().x, y: initial().y }));

  useEffect(() => {
    if ((fixed && !fit) || !ref.current) return;
    const el = ref.current;
    const measure = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      const next = fit ? fitStage(width, height) : { scale: width / STAGE_W, x: 0, y: 0 };
      setScale(next.scale);
      setOffset({ x: next.x, y: next.y });
      onMeasure?.({ ...next, width, height });
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, [fixed, fit, onMeasure]);

  return (
    <div
      ref={ref}
      className="relative overflow-hidden"
      style={fit ? { width: "100%", height: "100%" } : fixed ? { width: STAGE_W, height: STAGE_H } : { width: "100%", aspectRatio: "16 / 9" }}
    >
      <div
        className="absolute left-0 top-0 origin-top-left"
        data-testid="graphic-stage"
        style={{ width: STAGE_W, height: STAGE_H, transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` }}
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
                  {el.type === "text" && <FitText el={el} value={bindText(el.text ?? "", data)} />}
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
