import { STAGE_H, STAGE_W } from "./graphics";

/** Contain the complete broadcast canvas; never stretch or crop its design. */
export function fitStage(width: number, height: number) {
  const scale = Math.max(0, Math.min(width / STAGE_W, height / STAGE_H));
  return { scale, x: (width - STAGE_W * scale) / 2, y: (height - STAGE_H * scale) / 2 };
}