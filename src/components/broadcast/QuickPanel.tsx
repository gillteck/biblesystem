import { pickTemplate } from "@/lib/template-defaults";
import { useEffect, useState } from "react";
import { Eye } from "lucide-react";
import type { TemplateRow } from "@/lib/templates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type QuickVal = { title: string; subtitle: string; templateId?: string | undefined };

const quick = [
  { kind: "welcome", label: "Welcome", title: "Welcome", subtitle: "We're glad you're worshipping with us" },
  { kind: "service", label: "Service info", title: "Sunday Worship", subtitle: "Sundays at 9:00 & 11:00 AM" },
  { kind: "preacher", label: "Preacher", title: "Pastor Name", subtitle: "Sermon title" },
  { kind: "announcement", label: "Announcement", title: "Announcement", subtitle: "Details here" },
  { kind: "thanks", label: "Thank you", title: "Thank You for Joining", subtitle: "Go in peace" },
] as const;

export function QuickPanel({
  templates,
  onPreview,
  canEdit,
  kind,
}: {
  templates: TemplateRow[];
  onPreview: (t: TemplateRow, data: Record<string, string>, label: string) => void;
  canEdit: boolean;
  kind?: "preacher" | "service";
}) {
  const [values, setValues] = useState<Record<string, QuickVal>>(
    Object.fromEntries(quick.map((q) => [q.kind, { title: q.title, subtitle: q.subtitle }])),
  );
  // Restore each section's chosen overlay after hydration (SSR must render the default first).
  useEffect(() => {
    setValues((s) => {
      const next = { ...s };
      for (const q of quick) {
        const stored = window.localStorage.getItem(`sb-quick-template-${q.kind}`);
        const prev = next[q.kind] ?? { title: q.title, subtitle: q.subtitle };
        if (stored) next[q.kind] = { ...prev, templateId: stored };
      }
      return next;
    });
  }, []);

  return (
    <div className="space-y-3">
      {quick.filter((q) => !kind || q.kind === kind).map((q) => {
        const options = [...templates].sort((a, b) => Number(b.kind === q.kind) - Number(a.kind === q.kind));
        const v: QuickVal = values[q.kind] ?? { title: q.title, subtitle: q.subtitle };
        const tpl = pickTemplate(options, v.templateId, q.kind);
        const set = (patch: Partial<QuickVal>) => {
          // Remember the selected overlay per section until the operator changes it.
          if (patch.templateId !== undefined) {
            try { window.localStorage.setItem(`sb-quick-template-${q.kind}`, patch.templateId); } catch { /* storage unavailable */ }
          }
          setValues((s) => ({ ...s, [q.kind]: { ...v, ...s[q.kind], ...patch } }));
        };
        return (
          <fieldset key={q.kind} className="rounded-md border border-border p-3">
            <legend className="px-1 text-sm font-semibold">{q.label}</legend>
            <div className="grid gap-2">
              <Label className="sr-only" htmlFor={`${q.kind}-t`}>Title</Label>
              <Input id={`${q.kind}-t`} value={v.title} onChange={(e) => set({ title: e.target.value })} />
              <Label className="sr-only" htmlFor={`${q.kind}-s`}>Subtitle</Label>
              <Textarea id={`${q.kind}-s`} rows={2} value={v.subtitle} onChange={(e) => set({ subtitle: e.target.value })} />
              <div className="flex gap-2">
                <select
                  aria-label={`${q.label} template`}
                  className="h-8 flex-1 rounded-md border border-input bg-background px-2 text-sm"
                  value={tpl?.id ?? ""}
                  onChange={(e) => set({ templateId: e.target.value })}
                >
                  {options.map((t) => <option key={t.id} value={t.id}>{t.name}{t.kind !== q.kind ? ` (${t.kind})` : ""}</option>)}
                </select>
                <Button size="sm" variant="preview" disabled={!tpl || !canEdit} onClick={() => tpl && onPreview(tpl, { title: v.title, subtitle: v.subtitle }, `${q.label}: ${v.title}`)}>
                  <Eye /> Preview
                </Button>
              </div>
              {options.length === 0 && <p className="text-xs text-muted-foreground">No “{q.kind}” template yet.</p>}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
