import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, Plus, Pencil, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { templatesQuery, type TemplateRow } from "@/lib/templates";
import { GraphicStage } from "@/components/broadcast/GraphicRenderer";
import { useMe } from "@/hooks/use-role";
import { Button } from "@/components/ui/button";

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

const sample = { text: "For God so loved the world…", reference: "John 3:16", translation: "KJV", title: "Title", subtitle: "Subtitle" };

function Templates() {
  const q = useQuery(templatesQuery);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const canEdit = !!useMe().data?.isOperator;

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
          onClick={() => insert({ name: "New template", kind: "custom", layout: "fullscreen", design: { background: "transparent", transition: "fade", elements: [{ id: "t1", type: "text", x: 260, y: 440, w: 1400, h: 200, z: 1, opacity: 1, text: "{{title}}", fontFamily: "Inter Tight", fontSize: 80, fontWeight: 700, color: "#ffffff", align: "center" }] } })}>
          <Plus /> New template
        </Button>
      </div>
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
