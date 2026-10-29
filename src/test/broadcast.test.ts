import { describe, expect, it } from "vitest";
import { applyAction, bindText, parseSessionRow, resolveOutput, type Graphic } from "@/lib/graphics";
import { parseBibleFile } from "@/lib/bible-import";

const g = (label: string, layout: Graphic["layout"] = "fullscreen"): Graphic => ({
  templateId: "t", templateName: "T", layout, label, data: { text: label },
  design: { background: "transparent", transition: "fade", elements: [] },
});
const base = { live: null, preview: null, visible: true, blackout: false };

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
