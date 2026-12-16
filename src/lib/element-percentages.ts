import { STAGE_H, STAGE_W, type GraphicElement } from "./graphics";

export type GeometryField = "x" | "y" | "w" | "h";
const dimension = (field: GeometryField) => field === "x" || field === "w" ? STAGE_W : STAGE_H;

export function toPercentage(field: GeometryField, pixels: number): number {
  return Math.round(pixels / dimension(field) * 10000) / 100;
}

export function fromPercentage(field: GeometryField, percent: number): number {
  const pixels = percent / 100 * dimension(field);
  return field === "w" || field === "h" ? Math.max(1, pixels) : pixels;
}

export type ScreenEdge = "left" | "right" | "top" | "bottom";
type Geometry = Pick<GraphicElement, "x" | "y" | "w" | "h">;

export function edgeMargin(element: Geometry, edge: ScreenEdge): number {
  switch (edge) {
    case "left": return toPercentage("x", element.x);
    case "right": return toPercentage("x", STAGE_W - element.x - element.w);
    case "top": return toPercentage("y", element.y);
    case "bottom": return toPercentage("y", STAGE_H - element.y - element.h);
  }
}

/** Moves the element from the chosen screen edge without resizing it. */
export function positionFromMargin(element: Geometry, edge: ScreenEdge, percent: number): { x: number } | { y: number } {
  switch (edge) {
    case "left": return { x: fromPercentage("x", percent) };
    case "right": return { x: STAGE_W - element.w - fromPercentage("x", percent) };
    case "top": return { y: fromPercentage("y", percent) };
    case "bottom": return { y: STAGE_H - element.h - fromPercentage("y", percent) };
  }
}