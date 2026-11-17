export const DEFAULT_SLOTS = [
  { slot: "scripture_full", label: "Scripture · In-house full screen", layout: "fullscreen", storageKey: "sb-scripture-template" },
  { slot: "scripture_lower", label: "Scripture · Online lower third", layout: "lowerthird", storageKey: "sb-scripture-lower-template" },
  { slot: "preacher", label: "Preacher name", storageKey: "sb-quick-template-preacher" },
  { slot: "service", label: "Service info", storageKey: "sb-quick-template-service" },
  { slot: "welcome", label: "Welcome", storageKey: "sb-quick-template-welcome" },
  { slot: "announcement", label: "Announcement", storageKey: "sb-quick-template-announcement" },
  { slot: "thanks", label: "Thank you", storageKey: "sb-quick-template-thanks" },
] as const;

/** Operator's own pick wins, then the team default, then the first matching template. */
export function pickTemplate<T extends { id: string; default_for?: string | null }>(options: T[], chosenId: string | undefined, slot: string): T | undefined {
  return options.find((t) => t.id === chosenId) ?? options.find((t) => t.default_for === slot) ?? options[0];
}
