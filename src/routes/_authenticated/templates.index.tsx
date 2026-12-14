import { DEFAULT_SLOTS } from "@/lib/template-defaults";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, Plus, Pencil, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { templatesQuery, type TemplateRow } from "@/lib/templates";
import { GraphicStage } from "@/components/broadcast/GraphicRenderer";
import { useMe } from "@/hooks/use-role";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Layout } from "@/lib/graphics";

const KINDS = ["scripture", "welcome", "service", "preacher", "announcement", "thanks", "custom"];

export const Route = createFileRoute("/_authenticated/templates/")({
  head: () => ({
    meta: [
      { title: "Templates — Sanctuary Broadcast" },
      { name: "description", content: "Reusable broadcast graphic templates." },
      { property: "og:title", content: "Templates — Sanctuary Broadcast" },
      { property: "og:description", content: "Reusable broadcast graphic templates." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Templates,
});

async function setDefault(slot: string, id: string, storageKey: string, qc: ReturnType<typeof useQueryClient>) {
  const clear = await supabase.from("templates").update({ default_for: null }).eq("default_for", slot);
  if (clear.error) { toast.error(clear.error.message); return; }
  if (id) {
    const { error } = await supabase.from("templates").update({ default_for: slot }).eq("id", id);
    if (error) { toast.error(error.message); return; }
  }
  // Let this device follow the new default instead of an older personal pick.
  try { window.localStorage.removeItem(storageKey); } catch { /* storage unavailable */ }
  toast.success("Default template saved");
  await qc.invalidateQueries({ queryKey: ["templates"] });
}

const sample = { text: "For God so loved the world…", reference: "John 3:16", translation: "KJV", title: "Title", subtitle: "Subtitle" };

function Templates() {
  const q = useQuery(templatesQuery);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const canEdit = !!useMe().data?.isOperator;
  const [open, setOpen] = useState(false);
  const [nn, setNn] = useState("New template");
  const [nk, setNk] = useState("custom");
  const [nl, setNl] = useState<Layout>("fullscreen");

  async function insert(t: Pick<TemplateRow, "name" | "kind" | "layout" | "design">) {
    const { data, error } = await supabase.from("templates").insert({ ...t, design: t.design as never }).select("id").single();
    if (error) { toast.error(error.message); return; }
    await qc.invalidateQueries({ queryKey: ["templates"] });
    navigate({ to: "/templates/$id", params: { id: data.id } });
  }
  async function remove(t: TemplateRow) {
    if (!confirm(`Delete “${t.name}”?`)) return;
    const { error } = await supabase.from("templates").delete().eq("id", t.id);
    if (error) toast.error(error.message);
    else { toast.success("Template deleted"); qc.invalidateQueries({ queryKey: ["templates"] }); }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-4 flex items-center">
        <h1 className="font-display text-3xl font-semibold">Templates</h1>
        <Button className="ml-auto" disabled={!canEdit}
          onClick={() => setOpen(true)}>
          <Plus /> New template
        </Button>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Create a template</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1"><Label htmlFor="nn">Name</Label><Input id="nn" value={nn} onChange={(e) => setNn(e.target.value)} /></div>
              <div className="space-y-1"><Label htmlFor="nk">Used for</Label><select id="nk" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={nk} onChange={(e) => setNk(e.target.value)}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></div>
              <div className="space-y-1"><Label htmlFor="nl">Shape</Label><select id="nl" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={nl} onChange={(e) => setNl(e.target.value as Layout)}><option value="fullscreen">Full screen</option><option value="lowerthird">Lower third</option></select></div>
            </div>
            <DialogFooter><Button disabled={!nn.trim()} onClick={() => { setOpen(false); void insert({ name: nn.trim(), kind: nk, layout: nl, design: { background: "transparent", transition: "fade", elements: [{ id: "t1", type: "text", x: 260, y: 440, w: 1400, h: 200, z: 1, opacity: 1, text: "{{title}}", fontFamily: "Inter Tight", fontSize: 80, fontWeight: 700, color: "#ffffff", align: "center" }] } }); }}>Create &amp; edit</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      {q.data && q.data.length > 0 && (
        <section className="mb-6 rounded-lg border border-border bg-card p-4">
          <h2 className="font-semibold">Default templates</h2>
          <p className="mb-3 text-sm text-muted-foreground">Used by every output on the control desk until an operator picks a different one.</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {DEFAULT_SLOTS.map((d) => {
              const opts = q.data.filter((t) => !("layout" in d) || t.layout === d.layout);
              const cur = q.data.find((t) => t.default_for === d.slot)?.id ?? "";
              return (
                <div key={d.slot} className="space-y-1">
                  <Label htmlFor={`def-${d.slot}`}>{d.label}</Label>
                  <select id={`def-${d.slot}`} disabled={!canEdit} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={cur}
                    onChange={(e) => void setDefault(d.slot, e.target.value, d.storageKey, qc)}>
                    <option value="">No default (first match)</option>
                    {opts.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
              );
            })}
          </div>
        </section>
      )}
      {q.isLoading && <p className="text-muted-foreground">Loading…</p>}
      {q.error && <p className="text-destructive">{(q.error as Error).message}</p>}
      {q.data?.length === 0 && <p className="text-muted-foreground">No templates yet.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {q.data?.map((t) => (
          <article key={t.id} className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="monitor-checker"><GraphicStage design={t.design} data={sample} /></div>
            <div className="flex items-center gap-2 p-3">
              <div className="min-w-0">
                <h2 className="truncate font-semibold">{t.name}</h2>
                <p className="font-mono text-xs uppercase text-muted-foreground">{t.kind} · {t.layout}</p>
              </div>
              <div className="ml-auto flex">
                <Button asChild size="icon" variant="ghost" aria-label={`Edit ${t.name}`}><Link to="/templates/$id" params={{ id: t.id }}><Pencil /></Link></Button>
                <Button size="icon" variant="ghost" disabled={!canEdit} aria-label={`Duplicate ${t.name}`} onClick={() => insert({ name: `${t.name} (copy)`, kind: t.kind, layout: t.layout, design: t.design })}><Copy /></Button>
                <Button size="icon" variant="ghost" disabled={!canEdit} aria-label={`Delete ${t.name}`} onClick={() => remove(t)}><Trash2 /></Button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
