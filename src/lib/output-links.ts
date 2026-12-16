/**
 * Build an absolute browser-source URL for the currently deployed app.
 * Pass the page origin from the client so Vercel preview/production domains
 * and custom domains all generate links to the same deployment.
 */
export function outputUrl(
  session: string,
  mode: "all" | "full" | "lower" = "all",
  origin: string = "",
): string {
  const base = origin.replace(/\/+$/, "");
  const path = `/output/${encodeURIComponent(session)}`;
  return `${base}${path}${mode === "all" ? "" : `?mode=${mode}`}`;
}
