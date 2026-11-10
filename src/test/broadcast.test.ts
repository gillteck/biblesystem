import { describe, expect, it } from "vitest";
import { applyAction, bindText, designSchema, parseSessionRow, resolveOutput, type Graphic } from "@/lib/graphics";
import { parseBibleFile } from "@/lib/bible-import";
import { makeGraphic } from "@/lib/templates";

const g = (label: string, layout: Graphic["layout"] = "fullscreen"): Graphic => ({
  templateId: "t", templateName: "T", layout, label, data: { text: label },
  design: { background: "transparent", transition: "fade", elements: [] },
});
const base = { live: null, preview: null, visible: true, blackout: false };

describe("editable broadcast motion", () => {
  it("keeps old template designs valid without motion timing fields", () => {
    expect(designSchema.parse(g("A").design).transition).toBe("fade");
  });
  it("preserves custom transitions and element animations through send-live and output parsing", () => {
    const graphic = g("John 3:16");
    graphic.design = designSchema.parse({ background: "transparent", transition: "zoom", transitionDuration: 800, transitionEasing: "ease-in-out", elements: [{ id: "verse", type: "text", x: 100, y: 100, w: 1000, h: 300, animation: "slide-left", animationDuration: 600, animationDelay: 200, animationEasing: "linear" }] });
    const next = applyAction(base, { type: "send_live", graphic });
    const row = parseSessionRow({ ...next, id: "main", revision: 1 });
    const output = resolveOutput(row, "full");
    expect(output?.kind).toBe("graphic");
    if (output?.kind !== "graphic") throw new Error("Missing output");
    expect(output.graphic.design.transition).toBe("zoom");
    expect(output.graphic.design.transitionDuration).toBe(800);
    expect(output.graphic.design.elements[0]?.animation).toBe("slide-left");
    expect(output.graphic.design.elements[0]?.animationDelay).toBe(200);
  });
});

describe("broadcast controls", () => {
  it("editing preview never changes live", () => {
    const s = applyAction({ ...base, live: g("A") }, { type: "set_preview", graphic: g("B") });
    expect(s.live?.label).toBe("A");
    expect(s.preview?.label).toBe("B");
  });
  it("take copies preview to live and makes it visible", () => {
    const s = applyAction({ ...base, visible: false, preview: g("B") }, { type: "take" });
    expect(s.live?.label).toBe("B");
    expect(s.visible).toBe(true);
  });
  it("take with empty preview leaves live alone", () => {
    expect(applyAction({ ...base, live: g("A") }, { type: "take" }).live?.label).toBe("A");
  });
  it("clear removes live but keeps preview", () => {
    const s = applyAction({ ...base, live: g("A"), preview: g("B") }, { type: "clear" });
    expect(s.live).toBeNull();
    expect(s.preview?.label).toBe("B");
  });
});

describe("output rendering", () => {
  it("switches verses immediately while preserving the selected overlay and photo", () => {
    const design = designSchema.parse({ background: "transparent", transition: "fade", elements: [{ id: "photo", type: "image", x: 0, y: 0, w: 1920, h: 1080, src: "https://example.org/photo.png" }, { id: "verse", type: "text", x: 480, y: 270, w: 960, h: 540, text: "{{title}}: {{text}}" }] });
    const template = { id: "selected", name: "Selected overlay", kind: "custom", layout: "lowerthird" as const, design, updated_at: "" };
    const first = makeGraphic(template, { reference: "John 3:16", text: "First verse", translation: "KJV" }, "John 3:16");
    const second = makeGraphic(template, { reference: "Genesis 1:3", text: "Let there be light", translation: "KJV" }, "Genesis 1:3");
    const next = applyAction(applyAction(base, { type: "send_live", graphic: first }), { type: "send_live", graphic: second });
    const output = resolveOutput(parseSessionRow({ ...next, id: "test", revision: 2 }), "all");
    if (output?.kind !== "graphic") throw new Error("Missing selected overlay");
    expect(output.graphic.templateId).toBe("selected");
    expect(output.graphic.design).toEqual(design);
    expect(bindText("{{title}}: {{text}}", output.graphic.data)).toBe("Genesis 1:3 (KJV): Let there be light");
  });
  it("is transparent when hidden", () => {
    expect(resolveOutput({ ...base, live: g("A"), visible: false }, "all")).toBeNull();
  });
  it("is transparent when cleared", () => {
    expect(resolveOutput(base, "all")).toBeNull();
  });
  it("blackout overrides everything", () => {
    expect(resolveOutput({ ...base, live: g("A"), blackout: true }, "lower")).toEqual({ kind: "blackout" });
  });
  it("lower-third output skips fullscreen graphics", () => {
    expect(resolveOutput({ ...base, live: g("A", "fullscreen") }, "lower")).toBeNull();
    expect(resolveOutput({ ...base, live: g("A", "lowerthird") }, "lower")?.kind).toBe("graphic");
  });
  it("binds data fields into text", () => {
    expect(bindText("{{reference}} · {{translation}}", { reference: "John 3:16", translation: "KJV" })).toBe("John 3:16 · KJV");
  });
});

describe("state sync", () => {
  it("rejects malformed rows so the last valid frame is kept", () => {
    expect(parseSessionRow({ id: "main", live: { nope: 1 } })).toBeNull();
    expect(parseSessionRow(null)).toBeNull();
    expect(parseSessionRow({ id: "main", live: g("A"), revision: 3, visible: true })?.revision).toBe(3);
  });
});

describe("bible import", () => {
  it("parses CSV with quoted text and assigns book order", () => {
    const rows = parseBibleFile("x.csv", 'book,chapter,verse,text\nGenesis,1,1,"In the beginning, God"\nExodus,1,1,Now these');
    expect(rows[0]?.text).toBe("In the beginning, God");
    expect(rows[1]?.book_order).toBe(2);
  });
  it("rejects rows without text", () => {
    expect(() => parseBibleFile("x.json", '[{"book":"John","chapter":3,"verse":16,"text":""}]')).toThrow(/Row 1/);
  });
});

import { applyAction as _aa } from "@/lib/graphics";
describe("send_live (double-click)", () => {
  it("puts the graphic on preview and live and makes it visible", () => {
    const g = { templateId: "t", label: "John 3:16", design: { layout: "fullscreen", elements: [] }, data: {} } as never;
    const next = _aa({ live: null, preview: null, visible: false, blackout: false }, { type: "send_live", graphic: g });
    expect(next.live).toEqual(g);
    expect(next.preview).toEqual(g);
    expect(next.visible).toBe(true);
  });
});
