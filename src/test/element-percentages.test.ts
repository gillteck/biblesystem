import { describe, expect, it } from "vitest";
import { fromPercentage, toPercentage } from "@/lib/element-percentages";

describe("percentage element controls", () => {
  it("uses canvas width for horizontal position and width", () => {
    expect(fromPercentage("x", 25)).toBe(480);
    expect(fromPercentage("w", 50)).toBe(960);
    expect(toPercentage("x", 480)).toBe(25);
    expect(toPercentage("w", 960)).toBe(50);
  });
  it("uses canvas height for vertical position and height", () => {
    expect(fromPercentage("y", 25)).toBe(270);
    expect(fromPercentage("h", 50)).toBe(540);
    expect(toPercentage("y", 270)).toBe(25);
    expect(toPercentage("h", 540)).toBe(50);
  });
});