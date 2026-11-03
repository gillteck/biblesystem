import { describe, expect, it } from "vitest";
import { edgeMargin, fromPercentage, positionFromMargin, toPercentage } from "@/lib/element-percentages";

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

describe("screen-edge margins", () => {
  const element = { x: 192, y: 108, w: 960, h: 540 };
  it("measures left margin from the screen's left edge", () => {
    expect(edgeMargin(element, "left")).toBe(10);
    expect(positionFromMargin(element, "left", 5)).toEqual({ x: 96 });
  });
  it("measures right margin from the element's right edge without changing width", () => {
    expect(edgeMargin(element, "right")).toBe(40);
    const next = { ...element, ...positionFromMargin(element, "right", 5) };
    expect(next).toEqual({ x: 864, y: 108, w: 960, h: 540 });
    expect(edgeMargin(next, "right")).toBe(5);
    expect(edgeMargin(next, "left")).toBe(45);
  });
  it("measures top margin from the screen's top edge", () => {
    expect(edgeMargin(element, "top")).toBe(10);
    expect(positionFromMargin(element, "top", 5)).toEqual({ y: 54 });
  });
  it("measures bottom margin from the element's bottom edge without changing height", () => {
    expect(edgeMargin(element, "bottom")).toBe(40);
    const next = { ...element, ...positionFromMargin(element, "bottom", 5) };
    expect(next).toEqual({ x: 192, y: 486, w: 960, h: 540 });
    expect(edgeMargin(next, "bottom")).toBe(5);
    expect(edgeMargin(next, "top")).toBe(45);
  });
});