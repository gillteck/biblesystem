import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { designSchema, type Design, type Graphic, type Layout } from "./graphics";

export interface TemplateRow {
  default_for?: string | null;
  id: string;
  name: string;
  kind: string;
  layout: Layout;
  design: Design;
  updated_at: string;
}

export const templatesQuery = queryOptions({
  queryKey: ["templates"],
  queryFn: async (): Promise<TemplateRow[]> => {
    const { data, error } = await supabase.from("templates").select("*").order("kind").order("name");
    if (error) throw new Error(error.message);
    return (data ?? []).flatMap((t) => {
      const d = designSchema.safeParse(t.design);
      return d.success ? [{ ...t, layout: t.layout as Layout, design: d.data }] : [];
    });
  },
});

/** Verse reference with the Bible version, e.g. "John 3:16 (KJV)". */
export function formatReference(reference: string, translation?: string): string {
  if (!translation || reference.includes(translation)) return reference;
  return `${reference} (${translation})`;
}

export function makeGraphic(t: TemplateRow, data: Record<string, string>, label: string): Graphic {
  const boundData = data["reference"]
    ? {
        subtitle: data["translation"] ?? "",
        ...data,
        title: formatReference(data["reference"], data["translation"]),
        reference: formatReference(data["reference"], data["translation"]),
      }
    : data;
  return { templateId: t.id, templateName: t.name, layout: t.layout, design: t.design, data: boundData, label };
}

/** One verse, two complete overlay designs, committed in one session revision. */
export function makeScriptureGraphic(full: TemplateRow, lower: TemplateRow, verse: { reference: string; text: string; translation: string }): Graphic {
  const data = { reference: verse.reference, text: verse.text, translation: verse.translation };
  const fullGraphic = makeGraphic(full, data, verse.reference);
  const lowerGraphic = makeGraphic(lower, data, verse.reference);
  return { ...fullGraphic, outputs: { full: fullGraphic, lower: lowerGraphic } };
}
