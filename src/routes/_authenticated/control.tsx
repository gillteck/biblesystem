import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { z } from "zod";
import { Send, XCircle, EyeOff, Eye, OctagonX, Wifi, WifiOff } from "lucide-react";
import { runBroadcastAction } from "@/lib/broadcast.functions";
import type { BroadcastAction, Graphic, OutputMode } from "@/lib/graphics";
import { makeGraphic, makeScriptureGraphic, templatesQuery, type TemplateRow } from "@/lib/templates";
import { useBroadcastSession } from "@/hooks/use-broadcast-session";
import { useMe } from "@/hooks/use-role";
import { usePersistentState } from "@/lib/use-persistent-state";
import { Monitor } from "@/components/broadcast/Monitor";
import { ScripturePanel } from "@/components/broadcast/ScripturePanel";
import { QueuePanel } from "@/components/broadcast/QueuePanel";
import { QuickPanel } from "@/components/broadcast/QuickPanel";
import { SessionPicker } from "@/components/broadcast/SessionPicker";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/control")({
  validateSearch: z.object({ s: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Control desk — Sanctuary Broadcast" },
      { name: "description", content: "Live and preview broadcast control." },
      { property: "og:title", content: "Control desk — Sanctuary Broadcast" },
      { property: "og:description", content: "Live and preview broadcast control." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Control,
});

type Confirm = { title: string; body: string; action: BroadcastAction } | null;

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="ml-1 rounded border border-current/30 px-1 font-mono text-[10px] opacity-70">{children}</kbd>;
}

function Control() {
  const { s } = Route.useSearch();
  const session = s && /^[a-z0-9-]{1,40}$/.test(s) ? s : "main";
  const navigate = useNavigate();
  const me = useMe();
  const canEdit = !!me.data?.isOperator;
  const { state, status, error, loaded, setState } = useBroadcastSession(session);
  const templates = useQuery(templatesQuery);
  const run = useServerFn(runBroadcastAction);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  // The chosen scripture overlay stays selected (across reloads) until the operator changes it.
  const [scriptureTpl, setScriptureTpl] = usePersistentState("sb-scripture-template", "");
  const [lowerTpl, setLowerTpl] = usePersistentState("sb-scripture-lower-template", "");
  const [monitorMode, setMonitorMode] = useState<OutputMode>("full");
  const actionTail = useRef<Promise<void>>(Promise.resolve());

  const scriptureTemplates = [...(templates.data ?? [])].sort((a, b) => Number(b.kind === "scripture") - Number(a.kind === "scripture"));
  const fullTemplates = scriptureTemplates.filter((t) => t.layout === "fullscreen");
  const lowerTemplates = scriptureTemplates.filter((t) => t.layout === "lowerthird");
  const activeScripture = fullTemplates.find((t) => t.id === scriptureTpl) ?? fullTemplates[0];
  const activeLower = lowerTemplates.find((t) => t.id === lowerTpl) ?? lowerTemplates.find((t) => t.id === scriptureTpl) ?? lowerTemplates[0];

  const act = useCallback(
    async (action: BroadcastAction, label: string) => {
      if (!canEdit) { toast.error("Your account is view-only"); return; }
      const previous = actionTail.current;
      let release: () => void = () => {};
      actionTail.current = new Promise<void>((resolve) => { release = resolve; });
      await previous;
      setBusy(action.type);
      try {
        const next = await run({ data: { session, action } });
        setState(next);
        if (action.type !== "set_preview") toast.success(label);
      } catch (err) {
        toast.error(`${label} failed: ${(err as Error).message}`);
      } finally {
        setBusy(null);
        release();
      }
    },
    [run, session, setState, canEdit],
  );

  const setPreview = (g: Graphic) => act({ type: "set_preview", graphic: g }, "Preview");
  const previewTemplate = (t: TemplateRow, data: Record<string, string>, label: string) => setPreview(makeGraphic(t, data, label));
  const previewVerse = (v: { reference: string; text: string; translation: string }) => {
    if (!activeScripture || !activeLower) { toast.error("Choose a full-screen and a lower-third overlay first"); return; }
    setPreview(makeScriptureGraphic(activeScripture, activeLower, v));
  };
  const sendVerseLive = (v: { reference: string; text: string; translation: string }) => {
    if (!activeScripture || !activeLower) { toast.error("Choose a full-screen and a lower-third overlay first"); return; }
    act({ type: "send_live", graphic: makeScriptureGraphic(activeScripture, activeLower, v) }, `${v.reference} is live on both outputs`);
  };

  const take = () => (state?.preview ? act({ type: "take" }, "Sent to live") : toast.error("Preview is empty"));
  const askClear = () => setConfirm({ title: "Clear the live graphic?", body: "The output becomes transparent immediately.", action: { type: "clear" } });
  const toggleVisible = () => act({ type: "set_visible", value: !state?.visible }, state?.visible ? "Live hidden" : "Live shown");
  const askBlackout = () =>
    state?.blackout
      ? act({ type: "set_blackout", value: false }, "Blackout released")
      : setConfirm({ title: "Activate emergency blackout?", body: "Every output for this session turns solid black until released.", action: { type: "set_blackout", value: true } });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true], [role=dialog]") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); take(); }
      else if (e.key === "c" || e.key === "C") askClear();
      else if (e.key === "h" || e.key === "H") toggleVisible();
      else if (e.key === "b" || e.key === "B") askBlackout();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Show exactly what that audience's output would draw (verses split per output; other graphics only on their own layout).
  const forMonitor = (g: Graphic | null | undefined) => {
    if (!g) return null;
    const pick = g.outputs ? g.outputs[monitorMode === "lower" ? "lower" : "full"] : g;
    return pick.layout === (monitorMode === "lower" ? "lowerthird" : "fullscreen") ? pick : null;
  };
  const onAir = !!state && !state.blackout && state.visible && !!state.live;
  const syncBadge = (
    <span className="flex items-center gap-1 font-mono text-[10px] uppercase text-muted-foreground" title={`Sync: ${status}`}>
      {status === "offline" ? <WifiOff className="h-3 w-3 text-destructive" /> : <Wifi className={`h-3 w-3 ${status === "live" ? "text-preview" : "text-warning"}`} />}
      {status}
    </span>
  );

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <SessionPicker value={session} onChange={(id) => navigate({ to: "/control", search: { s: id } })} canEdit={canEdit} />
        <div
          role="status"
          aria-live="polite"
          className={`ml-auto flex items-center gap-2 rounded-md px-3 py-1.5 font-mono text-sm font-semibold uppercase tracking-widest ${
            state?.blackout ? "bg-live text-live-foreground onair-pulse" : onAir ? "bg-live text-live-foreground onair-pulse" : "bg-secondary text-muted-foreground"
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-current" />
          {state?.blackout ? "Blackout" : onAir ? "On air" : "Off air"}
        </div>
      </div>

      {error && loaded && <div role="alert" className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm">{error}</div>}

      <div className="flex items-center gap-3">
        <span className="text-sm text-muted-foreground">Monitors</span>
        <div className="flex gap-1" role="group" aria-label="Monitor output">
          <Button size="sm" variant={monitorMode === "full" ? "secondary" : "ghost"} aria-pressed={monitorMode === "full"} onClick={() => setMonitorMode("full")}>In-house</Button>
          <Button size="sm" variant={monitorMode === "lower" ? "secondary" : "ghost"} aria-pressed={monitorMode === "lower"} onClick={() => setMonitorMode("lower")}>Online</Button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:gap-6">
        <Monitor kind="preview" graphic={forMonitor(state?.preview)} status={busy === "set_preview" ? <span className="text-xs text-muted-foreground">Saving…</span> : syncBadge} />
        <Monitor kind="live" graphic={forMonitor(state?.live)} hidden={state ? !state.visible : false} blackout={!!state?.blackout} status={syncBadge} />

        <div className="flex flex-wrap items-center gap-3 border-y border-border py-3 md:col-span-2">
          <Button variant="take" size="lg" disabled={!canEdit || !state?.preview || !!busy} onClick={take} className="min-w-0 px-4">
            <Send /> Send preview to live <Kbd>Enter</Kbd>
          </Button>
          <Button variant="secondary" disabled={!canEdit || !!busy} onClick={toggleVisible}>
            {state?.visible ? <EyeOff /> : <Eye />} {state?.visible ? "Hide live" : "Show live"} <Kbd>H</Kbd>
          </Button>
          <Button variant="outline" disabled={!canEdit || !state?.live || !!busy} onClick={askClear}>
            <XCircle /> Clear live <Kbd>C</Kbd>
          </Button>
          <Button variant={state?.blackout ? "emergencyActive" : "emergency"} size="lg" className="ml-auto px-4" disabled={!canEdit || !!busy} onClick={askBlackout}>
            <OctagonX /> {state?.blackout ? "Release blackout" : "Emergency blackout"} <Kbd>B</Kbd>
          </Button>
        </div>
      </div>

      <section>
        <Tabs defaultValue="scripture">
          <TabsList className="h-11 w-full justify-start sm:w-auto">
            <TabsTrigger value="scripture" className="h-9 min-w-0 flex-1 px-4 sm:min-w-32 sm:flex-none">Scripture</TabsTrigger>
            <TabsTrigger value="preacher" className="h-9 min-w-0 flex-1 whitespace-normal px-4 sm:min-w-32 sm:flex-none">Preacher name</TabsTrigger>
            <TabsTrigger value="service" className="h-9 min-w-0 flex-1 whitespace-normal px-4 sm:min-w-32 sm:flex-none">Service info</TabsTrigger>
          </TabsList>
          <TabsContent value="scripture" className="mt-4">
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)] xl:gap-6">
              <div className="min-w-0 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  {([
                    { label: "In-house · Full screen", value: activeScripture?.id, options: fullTemplates, change: setScriptureTpl },
                    { label: "Online · Lower third", value: activeLower?.id, options: lowerTemplates, change: setLowerTpl },
                  ]).map((choice) => (
                    <div key={choice.label} className="min-w-0 space-y-1.5">
                      <span className="text-sm text-muted-foreground">{choice.label}</span>
                      <Select value={choice.value ?? ""} onValueChange={choice.change} disabled={!canEdit}>
                        <SelectTrigger className="w-full" aria-label={choice.label}><SelectValue placeholder="Choose overlay" /></SelectTrigger>
                        <SelectContent>{choice.options.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
                <ScripturePanel onPreview={previewVerse} onSendLive={sendVerseLive} canEdit={canEdit} />
              </div>
              <aside className="min-w-0 border border-border bg-card">
                <h2 className="border-b border-border bg-secondary px-4 py-3 text-xs font-semibold uppercase">Preacher’s saved verses</h2>
                <div className="max-h-[560px] overflow-auto p-4"><QueuePanel onPreview={previewVerse} onSendLive={sendVerseLive} canEdit={canEdit} /></div>
              </aside>
            </div>
          </TabsContent>
          {(["preacher", "service"] as const).map((kind) => (
            <TabsContent key={kind} value={kind} className="mt-4 max-w-xl">
              {templates.isLoading ? <p className="text-sm text-muted-foreground">Loading templates…</p> : <QuickPanel kind={kind} templates={templates.data ?? []} onPreview={previewTemplate} canEdit={canEdit} />}
            </TabsContent>
          ))}
        </Tabs>
      </section>

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirm) act(confirm.action, confirm.action.type === "clear" ? "Live cleared" : "Blackout active");
                setConfirm(null);
              }}
            >
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
