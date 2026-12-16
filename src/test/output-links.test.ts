import { expect, it } from "vitest";
import { parseOutputMode, resolveOutput, type BroadcastState, type Graphic } from "@/lib/graphics";
import { outputUrl } from "@/lib/output-links";

const SESSION = "main";

it("builds absolute browser-source links for the active deployment and retains layout filters", () => {
  const origin = "https://bible.example.com";
  expect(outputUrl(SESSION, "all", origin)).toBe("https://bible.example.com/output/main");
  expect(outputUrl(SESSION, "full", origin)).toBe("https://bible.example.com/output/main?mode=full");
  expect(outputUrl(SESSION, "lower", origin)).toBe("https://bible.example.com/output/main?mode=lower");
});

it("uses the supplied deployment origin and preserves the stored session id", () => {
  expect(outputUrl("dual-output-verification", "lower", "https://preview.example.com/")).toBe(
    "https://preview.example.com/output/dual-output-verification?mode=lower",
  );
  expect(outputUrl(SESSION, "all", "http://localhost:3000")).toBe("http://localhost:3000/output/main");
});

it("keeps an existing link working when the mode is missing or unreadable", () => {
  // Old links carry no mode at all, and a mistyped mode must degrade to the
  // full output rather than blanking a source that is already on air.
  expect(parseOutputMode(undefined)).toBe("all");
  expect(parseOutputMode("FULL")).toBe("all");
  expect(parseOutputMode("full")).toBe("full");

  const lowerThird: Graphic = {
    templateId: "t1",
    templateName: "Lower",
    layout: "lowerthird",
    design: { background: "transparent", transition: "none", elements: [] },
    data: {},
    label: "John 3:16",
  };
  const state = {
    id: SESSION,
    name: "Main Sanctuary",
    live: lowerThird,
    preview: null,
    visible: true,
    blackout: false,
    revision: 1,
    updated_at: "",
  } satisfies BroadcastState;

  expect(resolveOutput(state, parseOutputMode(undefined))?.kind).toBe("graphic");
  expect(resolveOutput(state, parseOutputMode("FULL"))?.kind).toBe("graphic");
});
