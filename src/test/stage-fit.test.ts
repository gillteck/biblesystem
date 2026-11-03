import { describe, expect, it } from "vitest";
import { fitStage } from "@/lib/stage-fit";
import { alignElement, resizeElement } from "@/lib/editor-geometry";

describe("automatic output fitting", () => {
  it("fits the whole 1920×1080 overlay on a smaller 16:9 output", () => {
    expect(fitStage(1280, 720)).toEqual({ scale: 2 / 3, x: 0, y: 0 });
  });
  it("contains without stretching on a 4:3 output", () => {
    expect(fitStage(1024, 768)).toEqual({ scale: 1024 / 1920, x: 0, y: 96 });
  });
  it("keeps the entire overlay visible on a portrait screen", () => {
    const fit = fitStage(390, 844);
    expect(fit.scale * 1920).toBe(390);
    expect(fit.y).toBe(312.3125);
  });
});
describe("slide element arrangement", () => {
  const el = { id: "shape", type: "rect" as const, x: 100, y: 200, w: 600, h: 300, z: 1, opacity: 1 };
  it("resizes from the top-left while preserving the opposite corner", () => {
    expect(resizeElement(el, "nw", 50, 30)).toEqual({ x: 150, y: 230, w: 550, h: 270 });
  });
  it("centers an element on the original broadcast slide", () => {
    expect(alignElement(el, "center")).toEqual({ x: 660 });
    expect(alignElement(el, "middle")).toEqual({ y: 390 });
  });
});