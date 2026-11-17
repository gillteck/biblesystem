import { describe, expect, it } from "vitest";
import { applyAction, broadcastActionSchema, parseSessionRow, resolveOutput, type Graphic } from "@/lib/graphics";
import { makeScriptureGraphic, type TemplateRow } from "@/lib/templates";

const template = (layout: Graphic["layout"]): TemplateRow => ({
  id: layout, name: layout, kind: "scripture", layout, updated_at: "",
  design: { background: "transparent", transition: "fade", elements: [{ id: "verse", type: "text", x: 100, y: layout === "fullscreen" ? 100 : 850, w: 1700, h: layout === "fullscreen" ? 800 : 180, z: 1, opacity: 1, text: "{{reference}} {{text}}" }] },
});
const full = template("fullscreen");
const lower = template("lowerthird");
const verse = (reference: string, text: string) => makeScriptureGraphic(full, lower, { reference, text, translation: "KJV" });
const base = { live: null, preview: null, visible: true, blackout: false };
const graphicAt = (state: Parameters<typeof resolveOutput>[0], mode: "full" | "lower") => {
  const out = resolveOutput(state, mode);
  if (out?.kind !== "graphic") throw new Error("Missing output");
  return out.graphic;
};

describe("simultaneous scripture outputs", () => {
  it("sends the same verse to full-screen in-house and lower-third online in one action", () => {
    const action = broadcastActionSchema.parse({ type: "send_live", graphic: verse("John 3:16", "For God so loved the world") });
    const state = applyAction(base, action);
    const row = parseSessionRow({ ...state, id: "test", revision: 1 });
    expect(graphicAt(row, "full").layout).toBe("fullscreen");
    expect(graphicAt(row, "lower").layout).toBe("lowerthird");
    for (const mode of ["full", "lower"] as const) {
      expect(graphicAt(row, mode).data["reference"]).toBe("John 3:16 (KJV)");
      expect(graphicAt(row, mode).data["text"]).toBe("For God so loved the world");
    }
  });
  it("retains each selected complete design when switching verses", () => {
    const first = applyAction(base, { type: "send_live", graphic: verse("John 3:16", "First") });
    const next = applyAction(first, { type: "send_live", graphic: verse("John 11:35", "Jesus wept.") });
    expect(graphicAt(next, "full").design).toEqual(full.design);
    expect(graphicAt(next, "lower").design).toEqual(lower.design);
    expect(graphicAt(next, "full").data["text"]).toBe("Jesus wept.");
    expect(graphicAt(next, "lower").data["text"]).toBe("Jesus wept.");
  });
  it("previews both designs without changing either live output, then takes both together", () => {
    const first = applyAction(base, { type: "send_live", graphic: verse("John 3:16", "First") });
    const preview = applyAction(first, { type: "set_preview", graphic: verse("John 11:35", "Jesus wept.") });
    expect(graphicAt(preview, "full").data["text"]).toBe("First");
    expect(graphicAt(preview, "lower").data["text"]).toBe("First");
    const taken = applyAction(preview, { type: "take" });
    expect(graphicAt(taken, "full").data["text"]).toBe("Jesus wept.");
    expect(graphicAt(taken, "lower").data["text"]).toBe("Jesus wept.");
  });
  it("hides, clears and blacks out both outputs together", () => {
    const state = applyAction(base, { type: "send_live", graphic: verse("John 11:35", "Jesus wept.") });
    for (const mode of ["full", "lower"] as const) {
      expect(resolveOutput(applyAction(state, { type: "set_visible", value: false }), mode)).toBeNull();
      expect(resolveOutput(applyAction(state, { type: "clear" }), mode)).toBeNull();
      expect(resolveOutput(applyAction(state, { type: "set_blackout", value: true }), mode)).toEqual({ kind: "blackout" });
    }
  });
  it("keeps existing single-layout graphics compatible and removes stale paired output on replacement", () => {
    const state = applyAction(base, { type: "send_live", graphic: verse("John 11:35", "Jesus wept.") });
    const single: Graphic = { templateId: lower.id, templateName: lower.name, layout: lower.layout, design: lower.design, data: { title: "Preacher" }, label: "Preacher" };
    const next = applyAction(state, { type: "send_live", graphic: single });
    expect(resolveOutput(next, "full")).toBeNull();
    expect(graphicAt(next, "lower").data["title"]).toBe("Preacher");
  });
});
import { applyAction as act2, resolveOutput as out2, type Graphic as G2 } from "@/lib/graphics";
describe("name/service info replaces verses on both outputs", () => {
  it("sending a lower-third name live removes the full-screen and lower-third verse", () => {
    const mk = (layout: G2["layout"], label: string): G2 => ({ templateId: "t", templateName: "T", layout, label, data: {}, design: { background: "transparent", transition: "fade", elements: [] } });
    const verse: G2 = { ...mk("fullscreen", "John 3:16"), outputs: { full: mk("fullscreen", "John 3:16"), lower: mk("lowerthird", "John 3:16") } };
    let s = act2({ live: null, preview: null, visible: true, blackout: false }, { type: "send_live", graphic: verse });
    expect(out2(s, "full")).not.toBeNull();
    expect(out2(s, "lower")).not.toBeNull();
    s = act2(s, { type: "send_live", graphic: mk("lowerthird", "Pastor") });
    expect(out2(s, "full")).toBeNull();
    const lower = out2(s, "lower");
    expect(lower?.kind === "graphic" && lower.graphic.label).toBe("Pastor");
  });
});
