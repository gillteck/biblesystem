import { z } from "zod";

const row = z.object({
  book: z.string().trim().min(1).max(60),
  chapter: z.coerce.number().int().min(1).max(200),
  verse: z.coerce.number().int().min(1).max(200),
  text: z.string().trim().min(1).max(2000),
});
export type ImportRow = z.infer<typeof row> & { book_order: number };

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

/** Parses JSON ([{book,chapter,verse,text}]) or CSV (book,chapter,verse,text header). Book order follows first appearance. */
export function parseBibleFile(name: string, content: string): ImportRow[] {
  let raw: unknown[];
  if (name.toLowerCase().endsWith(".json")) {
    const j = JSON.parse(content);
    raw = Array.isArray(j) ? j : Array.isArray(j?.verses) ? j.verses : [];
  } else {
    const lines = content.split(/\r?\n/).filter((l) => l.trim());
    const header = parseCsvLine(lines[0] ?? "").map((h) => h.trim().toLowerCase());
    raw = lines.slice(1).map((l) => Object.fromEntries(parseCsvLine(l).map((v, i) => [header[i], v])));
  }
  if (!raw.length) throw new Error("No verses found in file");
  const order = new Map<string, number>();
  return raw.map((r, i) => {
    const p = row.safeParse(r);
    if (!p.success) throw new Error(`Row ${i + 1}: ${p.error.issues[0]?.path.join(".")} ${p.error.issues[0]?.message}`);
    if (!order.has(p.data.book)) order.set(p.data.book, order.size + 1);
    return { ...p.data, book_order: order.get(p.data.book)! };
  });
}
