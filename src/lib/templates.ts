import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { designSchema, type Design, type Graphic, type Layout } from "./graphics";

export interface TemplateRow {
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

export function makeGraphic(t: TemplateRow, data: Record<string, string>, label: string): Graphic {
  const boundData = data["reference"] ? { title: data["reference"], subtitle: data["translation"] ?? "", ...data } : data;
  return { templateId: t.id, templateName: t.name, layout: t.layout, design: t.design, data: boundData, label };
}
