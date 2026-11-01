export const BROADCAST_ORIGIN = "https://pixel-perfect-recreation-529.lovable.app";

export function outputUrl(session: string, mode: "all" | "full" | "lower" = "all"): string {
  return `${BROADCAST_ORIGIN}/output/${encodeURIComponent(session)}${mode === "all" ? "" : `?mode=${mode}`}`;
}