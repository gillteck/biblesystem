import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eye, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type V = { reference: string; text: string; translation: string };
export function QueuePanel({ onPreview, onSendLive, canEdit }: { onPreview: (v: V) => void; onSendLive?: (v: V) => void; canEdit: boolean }) {
  const qc = useQueryClient();
  const list = useQuery({
    queryKey: ["saved-verses"],
    queryFn: async () => {
      const { data, error } = await supabase.from("saved_verses").select("*").order("created_at");
      if (error) throw new Error(error.message);
      return data;
    },
  });

  useEffect(() => {
    const ch = supabase
      .channel(`sv-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "saved_verses" }, () =>
        qc.invalidateQueries({ queryKey: ["saved-verses"] }),
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [qc]);

  async function remove(id: string) {
    const { error } = await supabase.from("saved_verses").delete().eq("id", id);
    if (error) toast.error(error.message);
    else qc.invalidateQueries({ queryKey: ["saved-verses"] });
  }
  async function note(id: string, value: string) {
    const { error } = await supabase.from("saved_verses").update({ note: value }).eq("id", id);
    if (error) toast.error(`Note not saved: ${error.message}`);
    else toast.success("Note saved");
  }

  if (list.isLoading) return <p className="text-sm text-muted-foreground">Loading queue…</p>;
  if (list.error) return <p className="text-sm text-destructive">{(list.error as Error).message}</p>;
  if (!list.data?.length) return <p className="text-sm text-muted-foreground">The preacher queue is empty. Star verses from Scripture to add them.</p>;

  return (
    <ol className="divide-y divide-border" aria-label="Preacher queue">
      {list.data.map((v, i) => (
        <li key={v.id} title="Click to preview, double-click to send live" className="cursor-pointer select-none py-3 first:pt-0 last:pb-0 hover:bg-secondary/50" onClick={(e) => { if (canEdit && e.detail === 1 && !(e.target as HTMLElement).closest("button,input")) onPreview(v); }} onDoubleClick={(e) => { if (canEdit && !(e.target as HTMLElement).closest("button,input")) onSendLive?.(v); }}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-muted-foreground">{i + 1}</span>
            <span className="font-mono text-sm text-primary">{v.reference}</span>
            <span className="text-xs text-muted-foreground">{v.translation}</span>
            <div className="ml-auto flex gap-1">
              <Button size="sm" variant="preview" disabled={!canEdit} onClick={() => onPreview(v)}><Eye /> Preview</Button>
              <Button size="sm" variant="take" disabled={!canEdit} onClick={() => onSendLive?.(v)}>Live</Button>
              <Button size="icon" variant="ghost" disabled={!canEdit} aria-label={`Remove ${v.reference}`} onClick={() => remove(v.id)}><Trash2 /></Button>
            </div>
          </div>
          <p className="mt-2 break-words text-sm leading-relaxed">{v.text}</p>
          <Input
            className="mt-2 h-8 text-xs"
            aria-label={`Note for ${v.reference}`}
            placeholder="Add a note…"
            defaultValue={v.note ?? ""}
            disabled={!canEdit}
            onBlur={(e) => e.target.value !== (v.note ?? "") && note(v.id, e.target.value)}
          />
        </li>
      ))}
    </ol>
  );
}
