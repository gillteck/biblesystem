import { describe, expect, it } from "vitest";
import { fitFontSize } from "@/lib/text-fit";

describe("automatic verse font sizing", () => {
  it("grows a short verse beyond its original font size to fill the text area", () => {
    const size = fitFontSize(192, (s) => s * 1.25 <= 240 && s * 5 <= 600);
    expect(size).toBe(120);
    expect(size).toBeGreaterThan(40);
  });
  it("shrinks a long verse below its original size without clipping", () => {
    const fits = (s: number) => Math.ceil(720 * s * 0.5 / 600) * s * 1.25 <= 240;
    const size = fitFontSize(192, fits);
    expect(size).toBe(17);
    expect(size).toBeLessThan(40);
    expect(fits(size)).toBe(true);
    expect(fits(size + 1)).toBe(false);
  });
  it("recomputes upward when a long verse is replaced by a short verse", () => {
    expect(fitFontSize(192, (s) => s <= 17)).toBe(17);
    expect(fitFontSize(192, (s) => s <= 120)).toBe(120);
  });
});