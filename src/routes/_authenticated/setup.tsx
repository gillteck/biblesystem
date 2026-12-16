import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy, ExternalLink } from "lucide-react";
import { outputUrl } from "@/lib/output-links";
import { sessionsQuery } from "@/components/broadcast/SessionPicker";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/setup")({
  head: () => ({
    meta: [
      { title: "OBS & vMix setup — Sanctuary Broadcast" },
      { name: "description", content: "Browser source URLs for OBS Studio and vMix." },
      { property: "og:title", content: "OBS & vMix setup — Sanctuary Broadcast" },
      { property: "og:description", content: "Browser source URLs for OBS Studio and vMix." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Setup,
});

function Setup() {
  const sessions = useQuery(sessionsQuery);
  // Resolve the active host after hydration so Vercel and custom domains work.
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  const copy = async (u: string) => {
    try { await navigator.clipboard.writeText(u); toast.success("URL copied"); }
    catch { toast.error("Could not copy — select the URL and copy it manually"); }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="font-display text-3xl font-semibold">OBS Studio & vMix setup</h1>
      <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
        <li><b className="text-foreground">OBS:</b> Sources → + → Browser. Paste a URL below, set Width 1920 and Height 1080. Leave “Custom CSS” empty. Untick “Shutdown source when not visible”.</li>
        <li><b className="text-foreground">vMix:</b> Add Input → Web Browser. Paste the URL, set 1920×1080. Transparency is kept automatically.</li>
        <li>Use <b className="text-foreground">General</b> for one layer, or add both <b className="text-foreground">Full screen</b> and <b className="text-foreground">Lower third</b> as separate sources to position them independently.</li>
        <li>Outputs update live without reload. If the network drops, the last graphic stays on screen and resyncs automatically.</li>
      </ol>
      {sessions.isLoading && <p className="text-muted-foreground">Loading sessions…</p>}
      {sessions.data?.map((s) => (
        <section key={s.id} className="rounded-lg border border-border bg-card p-4">
          <h2 className="font-semibold">{s.name} <span className="font-mono text-xs text-muted-foreground">({s.id})</span></h2>
          <div className="mt-3 space-y-2">
            {([["General", "all"], ["In-house · Full screen", "full"], ["Online · Lower third", "lower"]] as const).map(([label, mode]) => {
              const url = outputUrl(s.id, mode, origin);
              return (
                <div key={label} className="flex flex-wrap items-center gap-2">
                  <span className="w-full text-sm sm:w-40">{label}</span>
                  <code className="min-w-0 flex-1 truncate rounded bg-monitor px-2 py-1.5 font-mono text-xs">{url}</code>
                  <Button size="sm" variant="secondary" onClick={() => copy(url)} aria-label={`Copy ${label} URL for ${s.name}`}><Copy /> Copy</Button>
                  <Button size="icon" variant="outline" asChild><a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${label} output for ${s.name}`} title={`Open ${label} output`}><ExternalLink /></a></Button>
                </div>
              );
            })}
          </div>
        </section>
      ))}
      <p className="text-xs text-muted-foreground">Output pages are public read-only browser sources. Use the links for the current deployed domain in OBS Studio or vMix. If you deploy to a different domain, copy the updated links from this page.</p>
    </div>
  );
}
