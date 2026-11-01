import { describe, expect, it } from "vitest";
import { ANIMATION_PRESETS, applyAnimationPreset } from "@/lib/animation-presets";
import { applyAction, designSchema, parseSessionRow, resolveOutput } from "@/lib/graphics";

const design = designSchema.parse({ background: "transparent", transition: "zoom", elements: [
  { id: "photo", type: "image", x: 50, y: 60, w: 400, h: 300, src: "https://example.org/photo.jpg", animation: "zoom", animationDelay: 800 },
  { id: "reference", type: "text", x: 100, y: 200, w: 1000, h: 80, z: 1, text: "{{reference}}" },
  { id: "verse", type: "text", x: 100, y: 280, w: 1000, h: 400, z: 2, text: "{{text}}" },
] });

describe("reusable animation presets", () => {
  for (const preset of ANIMATION_PRESETS) {
    it(`${preset.id} applies without altering the designed overlay`, () => {
      const result = applyAnimationPreset(design, preset);
      expect(designSchema.safeParse(result).success).toBe(true);
      expect(result.transition).toBe(preset.transition);
      expect(result.transitionDuration).toBe(preset.duration);
      expect(result.elements[1]?.animation).toBe(preset.textMotion);
      expect(result.elements[1]?.animationDelay).toBe(preset.stagger);
      expect(result.elements[2]?.animationDelay).toBe(preset.stagger * 2);
      expect(result.elements.map(({ animation, animationDuration, animationDelay, animationEasing, ...el }) => el)).toEqual(design.elements.map(({ animation, animationDuration, animationDelay, animationEasing, ...el }) => el));
      expect(design.transition).toBe("zoom");
    });
  }
  it("retains a preset through live output serialization", () => {
    const preset = ANIMATION_PRESETS.find((item) => item.id === "lower-slide");
    if (!preset) throw new Error("Missing lower-third preset");
    const motionDesign = applyAnimationPreset(design, preset);
    const graphic = { templateId: "template", templateName: "Lower third", layout: "lowerthird" as const, label: "John 3:16", data: { reference: "John 3:16" }, design: motionDesign };
    const state = applyAction({ live: null, preview: null, visible: true, blackout: false }, { type: "send_live", graphic });
    const output = resolveOutput(parseSessionRow(JSON.parse(JSON.stringify({ ...state, id: "test", revision: 1 }))), "lower");
    if (output?.kind !== "graphic") throw new Error("Missing live output");
    expect(output.graphic.design).toEqual(motionDesign);
  });
});