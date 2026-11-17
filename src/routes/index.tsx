import logo from "@/assets/pmcc-logo.png.asset.json";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Radio, BookOpen, MonitorUp } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sanctuary Broadcast — Church livestream graphics" },
      { name: "description", content: "Scripture, lower thirds and announcements for your livestream, sent live to OBS or vMix." },
      { property: "og:title", content: "Sanctuary Broadcast" },
      { property: "og:description", content: "A broadcast graphics desk for church livestreams." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <img src={logo.url} alt="PMCC logo" className="mb-6 h-32 w-auto" />
      <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">Broadcast graphics desk</p>
      <h1 className="mt-4 max-w-3xl font-display text-6xl font-semibold leading-tight text-foreground md:text-7xl">
        Put the Word on screen, without missing a beat.
      </h1>
      <p className="mt-6 max-w-xl text-muted-foreground">
        Prepare scripture and service graphics in preview, then take them live to OBS Studio or vMix.
      </p>
      <div className="mt-10 flex gap-3">
        <Button asChild size="lg">
          <Link to="/control">Open control desk</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/auth">Sign in</Link>
        </Button>
      </div>
      <div className="mt-16 grid max-w-3xl gap-6 text-left sm:grid-cols-3">
        {[
          { icon: BookOpen, t: "Scripture tools", d: "Search, queue and preview verses." },
          { icon: Radio, t: "Preview → Live", d: "Nothing goes on air until you take it." },
          { icon: MonitorUp, t: "Transparent output", d: "1920×1080 browser sources." },
        ].map((f) => (
          <div key={f.t} className="rounded-lg border border-border bg-card p-4">
            <f.icon className="h-5 w-5 text-primary" />
            <h2 className="mt-3 font-semibold">{f.t}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{f.d}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
