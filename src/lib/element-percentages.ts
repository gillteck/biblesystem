import { STAGE_H, STAGE_W } from "./graphics";

export type GeometryField = "x" | "y" | "w" | "h";
const dimension = (field: GeometryField) => field === "x" || field === "w" ? STAGE_W : STAGE_H;

export function toPercentage(field: GeometryField, pixels: number): number {
  return Math.round(pixels / dimension(field) * 10000) / 100;
}

export function fromPercentage(field: GeometryField, percent: number): number {
  const pixels = percent / 100 * dimension(field);
  return field === "w" || field === "h" ? Math.max(1, pixels) : pixels;
}