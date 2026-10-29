import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Search, Bookmark, Sparkles, Eye, List } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { suggestScripture } from "@/lib/broadcast.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface Verse {
  translation: string;
  book: string;
  book_order: number;
  chapter: number;
  verse: number;
  text: string;
}

export const verseRef = (v: Verse) => `${v.book} ${v.chapter}:${v.verse}`;

type V = { reference: string; text: string; translation: string };
export function ScripturePanel({ onPreview, onSendLive, canEdit }: { onPreview: (v: V) => void; onSendLive?: (v: V) => void; canEdit: boolean }) {
  const qc = useQueryClient();
  const [translation, setTranslation] = useState<string>("");
  const [book, setBook] = useState<string>("");
  const [chapter, setChapter] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("");
  const [suggestions, setSuggestions] = useState<{ reference: string; reason: string }[] | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const suggest = useServerFn(suggestScripture);

  const translations = useQuery({
    queryKey: ["translations"],
    queryFn: async () => {
      const { data, error } = await supabase.from("bible_translations").select("*").order("code");
      if (error) throw new Error(error.message);
      return data;
    },
  });
  useEffect(() => {
    if (!translation && translations.data?.[0]) setTranslation(translations.data[0].code);
  }, [translations.data, translation]);

  const index = useQuery({
    enabled: !!translation,
    queryKey: ["bible-index", translation],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bible_verses")
        .select("book,book_order,chapter")
        .eq("translation", translation)
        .order("book_order")
        .limit(20000);
      if (error) throw new Error(error.message);
      const books = new Map<string, { order: number; chapters: Set<number> }>();
      data.forEach((r) => {
        const b = books.get(r.book) ?? { order: r.book_order, chapters: new Set() };
        b.chapters.add(r.chapter);
        books.set(r.book, b);
      });
      return [...books.entries()].sort((a, b) => a[1].order - b[1].order).map(([name, v]) => ({ name, chapters: [...v.chapters].sort((a, b) => a - b) }));
    },
  });

  const verses = useQuery({
    enabled: !!translation && (!!search || (!!book && chapter != null)),
    queryKey: ["verses", translation, book, chapter, search],
    queryFn: async () => {
      let qb = supabase.from("bible_verses").select("*").eq("translation", translation);
      if (search) {
        const m = search.match(/^(.+?)\s+(\d+)(?::(\d+))?$/);
        if (m) {
          qb = qb.ilike("book", `${m[1]}%`).eq("chapter", Number(m[2]));
          if (m[3]) qb = qb.eq("verse", Number(m[3]));
        } else qb = qb.ilike("text", `%${search}%`);
      } else {
        if (chapter == null) return [];
        qb = qb.eq("book", book).eq("chapter", chapter);
      }
      const { data, error } = await qb.order("book_order").order("chapter").order("verse").limit(100);
      if (error) throw new Error(error.message);
      return data as Verse[];
    },
  });

  const chapters = useMemo(() => index.data?.find((b) => b.name === book)?.chapters ?? [], [index.data, book]);

  async function save(v: Verse) {
    const { error } = await supabase.from("saved_verses").insert({
      reference: verseRef(v),
      text: v.text,
      translation: v.translation,
      position: Date.now() % 2147483647,
    });
    if (error) toast.error(`Not saved: ${error.message}`);
    else {
      toast.success(`${verseRef(v)} added to queue`);
      qc.invalidateQueries({ queryKey: ["saved-verses"] });
    }
  }

  async function runSuggest(e: React.FormEvent) {
    e.preventDefault();
    setSuggesting(true);
    try {
      setSuggestions(await suggest({ data: { topic } }));
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSuggesting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Select value={translation} onValueChange={(v) => { setTranslation(v); setBook(""); setChapter(null); }}>
          <SelectTrigger aria-label="Translation"><SelectValue placeholder="Translation" /></SelectTrigger>
          <SelectContent>
            {translations.data?.map((t) => (
              <SelectItem key={t.code} value={t.code}>{t.code} — {t.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={book} onValueChange={(v) => { setBook(v); setChapter(null); setSearch(""); }}>
          <SelectTrigger aria-label="Book"><SelectValue placeholder="Book" /></SelectTrigger>
          <SelectContent>
            {index.data?.map((b) => <SelectItem key={b.name} value={b.name}>{b.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {translations.data?.length === 0 && <p className="text-sm text-muted-foreground">No Bible data yet. An admin can import a translation.</p>}
      {chapters.length > 0 && (
        <div className="flex flex-wrap gap-1" role="group" aria-label="Chapters">
          {chapters.map((c) => (
            <Button key={c} type="button" variant={chapter === c && !search ? "default" : "secondary"} size="sm" onClick={() => { setChapter(c); setSearch(""); }}
              className="h-8 min-w-8 px-2 font-mono text-xs">
              {c}
            </Button>
          ))}
        </div>
      )}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setSearch(q.trim()); }}>
        <Input aria-label="Search scripture" placeholder="John 3:16 or a word…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button type="submit" variant="secondary" aria-label="Search"><Search /></Button>
      </form>

      <div className="overflow-hidden rounded-md border border-border bg-card">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3 text-xs font-semibold uppercase">
          <List className="h-4 w-4 shrink-0 text-primary" />
          <span>{search ? `Results for ${search}` : book && chapter != null ? `${book} ${chapter}` : "Scripture"} — {verses.data?.length ?? 0} verses</span>
        </div>
      <ul className="max-h-[440px] divide-y divide-border overflow-auto" aria-label="Verses">
        {verses.isLoading && <li className="text-sm text-muted-foreground">Loading verses…</li>}
        {verses.error && <li className="text-sm text-destructive">{(verses.error as Error).message}</li>}
        {verses.data?.length === 0 && <li className="text-sm text-muted-foreground">No verses found.</li>}
        {verses.data?.map((v) => (
          <li key={`${v.book_order}-${v.chapter}-${v.verse}`} title="Click to preview, double-click to send live" onClick={(e) => { if (canEdit && e.detail === 1 && !(e.target as HTMLElement).closest("button")) onPreview({ reference: verseRef(v), text: v.text, translation: v.translation }); }} onDoubleClick={(e) => { if (canEdit && !(e.target as HTMLElement).closest("button")) onSendLive?.({ reference: verseRef(v), text: v.text, translation: v.translation }); }} className="grid cursor-pointer select-none grid-cols-[34px_minmax(0,1fr)] items-start gap-x-3 gap-y-3 p-4 hover:bg-secondary/50 xl:grid-cols-[34px_minmax(0,1fr)_auto]">
            <span className="mt-0.5 rounded bg-secondary px-1 py-1 text-center font-mono text-[10px] text-primary">v{v.verse}</span>
            <div className="min-w-0">
              <p className="break-words text-sm leading-relaxed">{v.text}</p>
              <p className="mt-2 font-mono text-xs text-muted-foreground">{verseRef(v)} ({v.translation})</p>
            </div>
            <div className="col-start-2 flex gap-2 xl:col-start-auto">
              <Button size="icon" className="h-8 w-8" variant="outline" title={`Save ${verseRef(v)} to preacher queue`} aria-label={`Save ${verseRef(v)} to preacher queue`} disabled={!canEdit} onClick={() => save(v)}>
                <Bookmark />
              </Button>
              <Button size="sm" variant="preview" disabled={!canEdit} onClick={() => onPreview({ reference: verseRef(v), text: v.text, translation: v.translation })}>
                <Eye /> Preview
              </Button>
              <Button size="sm" variant="take" disabled={!canEdit} onClick={() => onSendLive?.({ reference: verseRef(v), text: v.text, translation: v.translation })}>Live</Button>
            </div>
          </li>
        ))}
      </ul>
      </div>

      <div className="rounded-md border border-border p-3">
        <form onSubmit={runSuggest} className="flex gap-2">
          <Input aria-label="Sermon topic" placeholder="Sermon topic, e.g. hope in hardship" value={topic} onChange={(e) => setTopic(e.target.value)} />
          <Button type="submit" variant="secondary" disabled={suggesting || topic.trim().length < 2}><Sparkles /> {suggesting ? "…" : "Suggest"}</Button>
        </form>
        {suggestions && (
          <div className="mt-2">
            <p className="text-xs text-warning">AI suggestions — verify each reference; text always comes from your imported Bible.</p>
            <ul className="mt-1 space-y-1">
              {suggestions.map((s) => (
                <li key={s.reference}>
                  <Button type="button" variant="ghost" className="h-auto w-full justify-start whitespace-normal text-left text-sm" onClick={() => { setQ(s.reference); setSearch(s.reference); }}>
                    <span className="font-mono text-primary">{s.reference}</span> — <span className="text-muted-foreground">{s.reason}</span>
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
