import { expect, it } from "vitest";
import { parseOutputMode, resolveOutput, type BroadcastState, type Graphic } from "@/lib/graphics";
import { BROADCAST_ORIGIN, outputUrl } from "@/lib/output-links";

const SESSION = "main";

it("uses the published site for browser-source links and retains layout filters", () => {
  expect(outputUrl(SESSION)).toBe("https://pixel-perfect-recreation-529.lovable.app/output/main");
  expect(outputUrl(SESSION, "full")).toBe("https://pixel-perfect-recreation-529.lovable.app/output/main?mode=full");
  expect(outputUrl(SESSION, "lower")).toBe("https://pixel-perfect-recreation-529.lovable.app/output/main?mode=lower");
});

it("never rebuilds a session's link from the editor host or the session name", () => {
  // The published origin is the only host these links may use, so a preview
  // host can never leak into a URL already pasted into OBS or vMix.
  expect(BROADCAST_ORIGIN).toBe("https://pixel-perfect-recreation-529.lovable.app");
  // The stored session id is used verbatim: no slugifying, no re-deriving from the name.
  expect(outputUrl("dual-output-verification", "lower")).toBe(
    "https://pixel-perfect-recreation-529.lovable.app/output/dual-output-verification?mode=lower",
  );
  expect(outputUrl(SESSION)).not.toContain("localhost");
  expect(outputUrl(SESSION)).not.toContain("lovable.app/output/#");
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
