import { z } from "zod";

const row = z.object({
  book: z.string().trim().min(1).max(60),
  chapter: z.coerce.number().int().min(1).max(200),
  verse: z.coerce.number().int().min(1).max(200),
  text: z.string().trim().min(1).max(2000),
});
export type ImportRow = z.infer<typeof row> & { book_order: number };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = { [k: string]: any };

export const BOOKS = ["Genesis","Exodus","Leviticus","Numbers","Deuteronomy","Joshua","Judges","Ruth","1 Samuel","2 Samuel","1 Kings","2 Kings","1 Chronicles","2 Chronicles","Ezra","Nehemiah","Esther","Job","Psalms","Proverbs","Ecclesiastes","Song of Solomon","Isaiah","Jeremiah","Lamentations","Ezekiel","Daniel","Hosea","Joel","Amos","Obadiah","Jonah","Micah","Nahum","Habakkuk","Zephaniah","Haggai","Zechariah","Malachi","Matthew","Mark","Luke","John","Acts","Romans","1 Corinthians","2 Corinthians","Galatians","Ephesians","Philippians","Colossians","1 Thessalonians","2 Thessalonians","1 Timothy","2 Timothy","Titus","Philemon","Hebrews","James","1 Peter","2 Peter","1 John","2 John","3 John","Jude","Revelation"];
const OSIS = ["Gen","Exod","Lev","Num","Deut","Josh","Judg","Ruth","1Sam","2Sam","1Kgs","2Kgs","1Chr","2Chr","Ezra","Neh","Esth","Job","Ps","Prov","Eccl","Song","Isa","Jer","Lam","Ezek","Dan","Hos","Joel","Amos","Obad","Jonah","Mic","Nah","Hab","Zeph","Hag","Zech","Mal","Matt","Mark","Luke","John","Acts","Rom","1Cor","2Cor","Gal","Eph","Phil","Col","1Thess","2Thess","1Tim","2Tim","Titus","Phlm","Heb","Jas","1Pet","2Pet","1John","2John","3John","Jude","Rev"];

/** Numeric book ids (1–66) and OSIS abbreviations become full names; other names pass through. */
function bookName(v: unknown): string {
  const s = String(v ?? "").trim();
  if (/^\d+$/.test(s) && BOOKS[Number(s) - 1]) return BOOKS[Number(s) - 1]!;
  const i = OSIS.findIndex((o) => o.toLowerCase() === s.toLowerCase());
  if (i >= 0) return BOOKS[i]!;
  const alias: Record<string, string> = { psalm: "Psalms", "song of songs": "Song of Solomon", canticles: "Song of Solomon", revelations: "Revelation", "revelation of john": "Revelation" };
  return alias[s.toLowerCase()] ?? s;
}

const ALIAS: Record<string, keyof z.infer<typeof row>> = {
  book: "book", b: "book", book_name: "book", bookname: "book", book_id: "book", bnumber: "book", booknumber: "book", name: "book",
  chapter: "chapter", c: "chapter", ch: "chapter", chap: "chapter", cnumber: "chapter", chapternumber: "chapter",
  verse: "verse", v: "verse", vs: "verse", vnumber: "verse", versenumber: "verse",
  text: "text", t: "text", scripture: "text", content: "text", versetext: "text", verse_text: "text",
};
function normalize(r: Raw): Raw {
  const out: Raw = {};
  for (const [k, v] of Object.entries(r)) {
    const key = ALIAS[k.trim().toLowerCase().replace(/[\s-]/g, "_")] ?? ALIAS[k.trim().toLowerCase().replace(/[\s_-]/g, "")];
    if (key && out[key] === undefined) out[key] = v;
  }
  if (typeof out["text"] === "string") out["text"] = out["text"].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  if (out["book"] !== undefined) out["book"] = bookName(out["book"]);
  return out;
}

function splitDelimited(content: string): string[][] {
  const first = content.split(/\r?\n/, 1)[0] ?? "";
  const delim = [",", "\t", ";", "|"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows: string[][] = [];
  let cur = "", q = false, line: string[] = [];
  for (let i = 0; i < content.length; i++) {
    const c = content[i];
    if (q) {
      if (c === '"' && content[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"' && cur === "") q = true;
    else if (c === delim) { line.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && content[i + 1] === "\n") i++;
      line.push(cur); cur = "";
      if (line.some((x) => x.trim())) rows.push(line);
      line = [];
    } else cur += c;
  }
  line.push(cur);
  if (line.some((x) => x.trim())) rows.push(line);
  return rows;
}

function fromDelimited(content: string): Raw[] {
  const rows = splitDelimited(content);
  const header = (rows[0] ?? []).map((h) => h.trim().toLowerCase());
  const hasHeader = header.some((h) => ALIAS[h] || ALIAS[h.replace(/[\s_-]/g, "")]);
  if (hasHeader) return rows.slice(1).map((l) => Object.fromEntries(l.map((v, i) => [header[i], v])));
  // No header: assume book, chapter, verse, text (extra columns join into text).
  return rows.map(([book, chapter, verse, ...rest]) => ({ book, chapter, verse, text: rest.join(", ") }));
}

/** Plain text lines like "Genesis 1:1 In the beginning…" or "Gen 1:1\tIn the beginning…". */
function fromPlainText(content: string): Raw[] {
  const out: Raw[] = [];
  let book = "";
  for (const l of content.split(/\r?\n/)) {
    const m = l.match(/^\s*((?:[1-3]\s?)?[A-Za-z][A-Za-z .]*?)\s+(\d+):(\d+)[\s.:\t-]+(.+)$/);
    if (m) { book = m[1]!.trim(); out.push({ book, chapter: m[2], verse: m[3], text: m[4] }); }
  }
  return out;
}

function fromJson(j: unknown): Raw[] {
  if (Array.isArray(j) && j.length && Array.isArray((j[0] as Raw)?.["chapters"])) {
    // [{ name|abbrev, chapters: [[text, …] | {chapter, verses}] }]
    return (j as Raw[]).flatMap((b, bi) => (b["chapters"] as unknown[]).flatMap((ch, ci) => chapterVerses(b["name"] ?? b["book"] ?? b["abbrev"] ?? bi + 1, ch, ci)));
  }
  if (Array.isArray(j)) return j as Raw[];
  const o = j as Raw;
  if (Array.isArray(o["verses"])) return o["verses"] as Raw[];
  if (Array.isArray(o["books"])) return fromJson(o["books"]);
  if (o && typeof o === "object") {
    // { "Genesis": { "1": { "1": "text" } } }
    return Object.entries(o).flatMap(([b, chs]) =>
      chs && typeof chs === "object" ? Object.entries(chs as Raw).flatMap(([c, vs]) =>
        vs && typeof vs === "object" ? Object.entries(vs as Raw).map(([v, t]) => ({ book: b, chapter: c, verse: v, text: t })) : []) : []);
  }
  return [];
}
function chapterVerses(book: unknown, ch: unknown, ci: number): Raw[] {
  if (Array.isArray(ch)) return ch.map((t, vi) => (typeof t === "string" ? { book, chapter: ci + 1, verse: vi + 1, text: t } : { book, chapter: ci + 1, ...(t as Raw) }));
  const c = ch as Raw;
  const verses = (c["verses"] ?? []) as unknown[];
  return verses.map((v, vi) => (typeof v === "string" ? { book, chapter: c["chapter"] ?? ci + 1, verse: vi + 1, text: v } : { book, chapter: c["chapter"] ?? ci + 1, ...(v as Raw) }));
}

/** Zefania, OSIS, Beblia/OpenSong style XML. */
function fromXml(content: string): Raw[] {
  const doc = new DOMParser().parseFromString(content, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("This XML file could not be read");
  const out: Raw[] = [];
  const osis = doc.getElementsByTagName("verse");
  for (const el of Array.from(osis)) {
    const id = el.getAttribute("osisID");
    if (id) { const [b, c, v] = id.split("."); out.push({ book: b, chapter: c, verse: v, text: el.textContent }); }
  }
  if (out.length) return out;
  const books = Array.from(doc.querySelectorAll("BIBLEBOOK, book, b"));
  books.forEach((b, bi) => {
    const name = b.getAttribute("bname") ?? b.getAttribute("name") ?? b.getAttribute("n") ?? b.getAttribute("bnumber") ?? b.getAttribute("number") ?? String(bi + 1);
    Array.from(b.querySelectorAll("CHAPTER, chapter, c")).forEach((c, ci) => {
      const cn = c.getAttribute("cnumber") ?? c.getAttribute("number") ?? c.getAttribute("n") ?? String(ci + 1);
      Array.from(c.querySelectorAll("VERS, verse, v")).forEach((v, vi) => {
        out.push({ book: name, chapter: cn, verse: v.getAttribute("vnumber") ?? v.getAttribute("number") ?? v.getAttribute("n") ?? vi + 1, text: v.textContent });
      });
    });
  });
  return out;
}

export const BIBLE_FILE_ACCEPT = ".csv,.tsv,.txt,.json,.xml,.osis,.zef,.usfx";

/** Detects CSV/TSV/semicolon, JSON (flat, nested or by book), XML (OSIS, Zefania, Beblia) or plain "Book 1:1 text" lines. */
export function parseBibleFile(name: string, content: string): ImportRow[] {
  const text = content.replace(/^\uFEFF/, "");
  const ext = name.toLowerCase().split(".").pop() ?? "";
  const head = text.trimStart();
  let raw: Raw[];
  if (ext === "json" || head.startsWith("{") || head.startsWith("[")) raw = fromJson(JSON.parse(text));
  else if (["xml", "osis", "zef", "usfx"].includes(ext) || head.startsWith("<")) raw = fromXml(text);
  else {
    const plain = ext === "txt" ? fromPlainText(text) : [];
    raw = plain.length ? plain : fromDelimited(text);
    if (!raw.some((r) => row.safeParse(normalize(r)).success)) raw = fromPlainText(text);
  }
  if (!raw.length) throw new Error("No verses found in file");
  const order = new Map<string, number>();
  return raw.map((r, i) => {
    const p = row.safeParse(normalize(r));
    if (!p.success) throw new Error(`Row ${i + 1}: ${p.error.issues[0]?.path.join(".")} ${p.error.issues[0]?.message}`);
    const known = BOOKS.indexOf(p.data.book);
    if (!order.has(p.data.book)) order.set(p.data.book, known >= 0 ? known + 1 : 100 + order.size);
    return { ...p.data, book_order: order.get(p.data.book)! };
  });
}
