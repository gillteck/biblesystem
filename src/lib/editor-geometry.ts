import { STAGE_H, STAGE_W, type GraphicElement } from "./graphics";

export type ResizeHandle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";
export function resizeElement(el: GraphicElement, handle: ResizeHandle, dx: number, dy: number) {
  let { x, y, w, h } = el;
  if (handle.includes("e")) w = Math.max(10, w + dx);
  if (handle.includes("s")) h = Math.max(10, h + dy);
  if (handle.includes("w")) { w = Math.max(10, el.w - dx); x = el.x + el.w - w; }
  if (handle.includes("n")) { h = Math.max(10, el.h - dy); y = el.y + el.h - h; }
  return { x, y, w, h };
}
export function alignElement(el: GraphicElement, axis: "left" | "center" | "right" | "top" | "middle" | "bottom") {
  switch (axis) {
    case "left": return { x: 0 };
    case "center": return { x: (STAGE_W - el.w) / 2 };
    case "right": return { x: STAGE_W - el.w };
    case "top": return { y: 0 };
    case "middle": return { y: (STAGE_H - el.h) / 2 };
    case "bottom": return { y: STAGE_H - el.h };
  }
}