import { expect, it } from "vitest";
import { outputUrl } from "@/lib/output-links";

it("uses the published site for browser-source links and retains layout filters", () => {
  expect(outputUrl("main")).toBe("https://pixel-perfect-recreation-529.lovable.app/output/main");
  expect(outputUrl("main", "full")).toBe("https://pixel-perfect-recreation-529.lovable.app/output/main?mode=full");
  expect(outputUrl("main", "lower")).toBe("https://pixel-perfect-recreation-529.lovable.app/output/main?mode=lower");
});