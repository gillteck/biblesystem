import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowLeft, ArrowUp, Image, Save, Square, Trash2, Type, Upload, Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { STAGE_W, designSchema, type Design, type GraphicElement, type Layout } from "@/lib/graphics";
import { templatesQuery } from "@/lib/templates";
import { fromPercentage, toPercentage } from "@/lib/element-percentages";
import { GraphicStage } from "@/components/broadcast/GraphicRenderer";
import { AnimationPresets } from "@/components/broadcast/AnimationPresets";
import { useMe } from "@/hooks/use-role";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/templates/$id")({
  head: () => ({
    meta: [
      { title: "Template editor — Sanctuary Broadcast" },
      { name: "description", content: "Design a 1920×1080 broadcast overlay." },
      { property: "og:title", content: "Template editor — Sanctuary Broadcast" },
      { property: "og:description", content: "Design a 1920×1080 broadcast overlay." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Editor,
});

const FONTS = ["Inter Tight", "Cormorant Garamond", "IBM Plex Sans", "JetBrains Mono", "Georgia"];
const KINDS = ["scripture", "welcome", "service", "preacher", "announcement", "thanks", "custom"];
const MOTIONS = [{ value: "none", label: "None / Cut" }, { value: "fade", label: "Fade" }, { value: "slide", label: "Slide up" }, { value: "slide-down", label: "Slide down" }, { value: "slide-left", label: "Slide left" }, { value: "slide-right", label: "Slide right" }, { value: "zoom", label: "Zoom in" }];
const EASINGS = ["linear", "ease", "ease-in", "ease-out", "ease-in-out"] as const;

function Editor() {
  const { id } = Route.useParams();
  const q = useQuery(templatesQuery);
  const qc = useQueryClient();
  const canEdit = !!useMe().data?.isOperator;
  const tpl = q.data?.find((t) => t.id === id);
  const [name, setName] = useState("");
  const [kind, setKind] = useState("custom");
  const [layout, setLayout] = useState<Layout>("fullscreen");
  const [design, setDesign] = useState<Design | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [replay, setReplay] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [sample, setSample] = useState<Record<string, string>>({ text: "For God so loved the world…", reference: "John 3:16", translation: "KJV", title: "Title", subtitle: "Subtitle" });
  const stageRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const replaceTarget = useRef<string | null>(null);

  useEffect(() => {
    if (tpl && !design) { setName(tpl.name); setKind(tpl.kind); setLayout(tpl.layout); setDesign(structuredClone(tpl.design)); }
  }, [tpl, design]);

  useEffect(() => {
    if (!playing || !design) return;
    const duration = Math.max(design.transitionDuration ?? 500, ...design.elements.map((el) => (el.animationDuration ?? 450) + (el.animationDelay ?? 0)));
    const timer = window.setTimeout(() => setPlaying(false), duration + 100);
    return () => window.clearTimeout(timer);
  }, [playing, replay, design]);

  if (q.isLoading) return <p className="text-muted-foreground">Loading…</p>;
  if (!tpl) return <p className="text-destructive">Template not found. <Link to="/templates" className="underline">Back</Link></p>;
  if (!design) return null;

  const selected = design.elements.find((e) => e.id === sel) ?? null;
  const update = (d: Design) => { setDesign(d); setDirty(true); };
  const patchEl = (eid: string, p: Partial<GraphicElement>) => update({ ...design, elements: design.elements.map((e) => (e.id === eid ? { ...e, ...p } : e)) });
  const addEl = (type: GraphicElement["type"]) => {
    const z = Math.max(0, ...design.elements.map((e) => e.z)) + 1;
    const el: GraphicElement = { id: crypto.randomUUID().slice(0, 8), type, x: 660, y: 390, w: 600, h: type === "text" ? 120 : 300, z, opacity: 1,
      ...(type === "text" ? { text: "{{title}}", fontFamily: "Inter Tight", fontSize: 60, fontWeight: 600, color: "#ffffff", align: "center" as const } : {}),
      ...(type === "rect" ? { fill: "#0b1020", radius: 12 } : {}),
      ...(type === "image" ? { src: "" } : {}) };
    update({ ...design, elements: [...design.elements, el] }); setSel(el.id);
  };

  async function uploadImage(file: File) {
    if (!design) return;
    if (!file.type.startsWith("image/")) { toast.error("Please choose an image file"); return; }
    if (file.size > 10 * 1024 * 1024) { toast.error("Image must be under 10 MB"); return; }
    setUploading(true);
    const path = `${id}/${crypto.randomUUID()}.${file.name.split(".").pop()?.toLowerCase() || "png"}`;
    const up = await supabase.storage.from("template-assets").upload(path, file, { contentType: file.type });
    if (up.error) { setUploading(false); toast.error(`Upload failed: ${up.error.message}`); return; }
    const signed = await supabase.storage.from("template-assets").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
    setUploading(false);
    if (signed.error || !signed.data) { toast.error("Could not create image link"); return; }
    const src = signed.data.signedUrl;
    const target = replaceTarget.current;
    replaceTarget.current = null;
    if (target) { patchEl(target, { src }); toast.success("Image replaced"); return; }
    const img = await new Promise<{ w: number; h: number }>((res) => { const i = new window.Image(); i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => res({ w: 600, h: 400 }); i.src = src; });
    const k = Math.min(1, 1200 / img.w, 700 / img.h);
    const w = Math.round(img.w * k), h = Math.round(img.h * k);
    const z = Math.max(0, ...design.elements.map((e) => e.z)) + 1;
    const el: GraphicElement = { id: crypto.randomUUID().slice(0, 8), type: "image", x: Math.round((1920 - w) / 2), y: Math.round((1080 - h) / 2), w, h, z, opacity: 1, src };
    update({ ...design, elements: [...design.elements, el] }); setSel(el.id);
    toast.success("Image added — remember to save");
  }
  const pickFile = (target: string | null) => { replaceTarget.current = target; fileRef.current?.click(); };

  function startDrag(e: React.PointerEvent, el: GraphicElement, mode: "move" | "resize") {
    if (!canEdit) return;
    e.stopPropagation(); e.preventDefault();
    setSel(el.id);
    const scale = (stageRef.current?.clientWidth ?? STAGE_W) / STAGE_W;
    const sx = e.clientX, sy = e.clientY, o = { ...el };
    const move = (ev: PointerEvent) => {
      const dx = Math.round((ev.clientX - sx) / scale), dy = Math.round((ev.clientY - sy) / scale);
      patchEl(el.id, mode === "move" ? { x: o.x + dx, y: o.y + dy } : { w: Math.max(10, o.w + dx), h: Math.max(10, o.h + dy) });
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  }

  async function save() {
    const parsed = designSchema.safeParse(design);
    if (!parsed.success) { toast.error(`Invalid design: ${parsed.error.issues[0]?.message}`); return; }
    setSaving(true);
    const { error } = await supabase.from("templates").update({ name, kind, layout, design: parsed.data as never, updated_at: new Date().toISOString() }).eq("id", id);
    setSaving(false);
    if (error) { toast.error(`Not saved: ${error.message}`); return; }
    setDirty(false); toast.success("Template saved");
    qc.invalidateQueries({ queryKey: ["templates"] });
  }

  const layers = [...design.elements].sort((a, b) => b.z - a.z);
  const meta = (p: () => void) => { p(); setDirty(true); };

  return (
    <div className="grid gap-4 lg:grid-cols-[220px_1fr_300px]">
      <aside className="space-y-3 rounded-lg border border-border bg-card p-3">
        <Link to="/templates" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Templates</Link>
        <div className="space-y-1"><Label htmlFor="tn">Name</Label><Input id="tn" value={name} onChange={(e) => meta(() => setName(e.target.value))} /></div>
        <div className="space-y-1"><Label htmlFor="tk">Type</Label>
          <select id="tk" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={kind} onChange={(e) => meta(() => setKind(e.target.value))}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></div>
        <div className="space-y-1"><Label htmlFor="tl">Output layer</Label>
          <select id="tl" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={layout} onChange={(e) => meta(() => setLayout(e.target.value as Layout))}><option value="fullscreen">Full screen</option><option value="lowerthird">Lower third</option></select></div>
        <div className="space-y-1"><Label htmlFor="bg">Background (CSS)</Label><Input id="bg" value={design.background} onChange={(e) => update({ ...design, background: e.target.value })} /></div>
        <AnimationPresets design={design} layout={layout} canEdit={canEdit} onApply={(next) => { update(next); setPlaying(true); setReplay((n) => n + 1); }} />
        <div className="space-y-1"><Label htmlFor="tr">Transition</Label>
          <select id="tr" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={design.transition} disabled={!canEdit} onChange={(e) => update({ ...design, transition: e.target.value as Design["transition"] })}>{MOTIONS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></div>
        <div className="space-y-1"><Label htmlFor="tr-duration">Transition duration (ms)</Label><Input id="tr-duration" type="number" min={0} max={10000} step={50} value={design.transitionDuration ?? (design.transition === "slide" ? 500 : 450)} disabled={!canEdit || design.transition === "none"} onChange={(e) => update({ ...design, transitionDuration: Number(e.target.value) })} /></div>
        <div className="space-y-1"><Label htmlFor="tr-easing">Transition easing</Label><select id="tr-easing" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={design.transitionEasing ?? "ease-out"} disabled={!canEdit || design.transition === "none"} onChange={(e) => update({ ...design, transitionEasing: e.target.value as Design["transitionEasing"] })}>{EASINGS.map((e) => <option key={e} value={e}>{e.replaceAll("-", " ")}</option>)}</select></div>
        <Button className="w-full" variant="secondary" onClick={() => { setPlaying(true); setReplay((n) => n + 1); }}><Play /> Replay animation</Button>
        <div className="flex gap-1">
          <Button size="sm" variant="secondary" onClick={() => addEl("text")} aria-label="Add text"><Type /></Button>
          <Button size="sm" variant="secondary" onClick={() => addEl("rect")} aria-label="Add shape"><Square /></Button>
          <Button size="sm" variant="secondary" onClick={() => addEl("image")} aria-label="Add image from link"><Image /></Button>
        </div>
        <Button size="sm" className="w-full" variant="secondary" disabled={!canEdit || uploading} onClick={() => pickFile(null)}><Upload /> {uploading ? "Uploading…" : "Upload photo from PC"}</Button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" aria-label="Choose image file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void uploadImage(f); }} />
        <ul aria-label="Layers" className="space-y-1">
          {layers.map((l) => (
            <li key={l.id}><button type="button" onClick={() => setSel(l.id)} className={`w-full truncate rounded px-2 py-1 text-left text-xs ${sel === l.id ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}>
              {l.type} · {l.type === "text" ? l.text?.slice(0, 24) : l.id}</button></li>
          ))}
        </ul>
        <Button className="w-full" onClick={save} disabled={!canEdit || saving || !dirty}><Save /> {saving ? "Saving…" : dirty ? "Save" : "Saved"}</Button>
      </aside>

      <div>
        <div ref={stageRef} className="monitor-checker relative overflow-hidden rounded-lg border border-border" onPointerDown={() => setSel(null)}>
          <GraphicStage design={design} data={sample} animate={playing} animKey={`replay-${replay}`}>
            {!playing && design.elements.map((el) => (
              <div key={el.id} onPointerDown={(e) => startDrag(e, el, "move")}
                className={`absolute cursor-move ${sel === el.id ? "outline outline-4 outline-primary" : "hover:outline hover:outline-2 hover:outline-primary/50"}`}
                style={{ left: el.x, top: el.y, width: el.w, height: el.h, zIndex: 1000 + el.z }}>
                {sel === el.id && <div onPointerDown={(e) => startDrag(e, el, "resize")} className="absolute -bottom-3 -right-3 h-6 w-6 cursor-se-resize rounded-sm bg-primary" aria-label="Resize" />}
              </div>
            ))}
          </GraphicStage>
        </div>
        <fieldset className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-border p-3 sm:grid-cols-5">
          <legend className="px-1 text-xs text-muted-foreground">Sample data for {"{{fields}}"}</legend>
          {Object.keys(sample).map((k) => (
            <Input key={k} aria-label={`Sample ${k}`} value={sample[k]} onChange={(e) => setSample({ ...sample, [k]: e.target.value })} placeholder={k} />
          ))}
        </fieldset>
      </div>

      <aside className="space-y-3 rounded-lg border border-border bg-card p-3">
        {!selected ? <p className="text-sm text-muted-foreground">Select an element to edit it. Drag to move; drag the corner to resize.</p> : (
          <>
            <div className="grid grid-cols-2 gap-3">
              {(["x", "y", "w", "h"] as const).map((k) => (
                <div key={k}><Label htmlFor={`p-${k}`}>{({ x: "Left", y: "Top", w: "Width", h: "Height" })[k]} (%)</Label><Input id={`p-${k}`} type="number" step={0.1} min={k === "w" || k === "h" ? 0.1 : undefined} disabled={!canEdit} value={toPercentage(k, selected[k])} onChange={(e) => { if (e.target.value !== "" && Number.isFinite(e.target.valueAsNumber)) patchEl(selected.id, { [k]: fromPercentage(k, e.target.valueAsNumber) }); }} /></div>
              ))}
            </div>
            <div><Label htmlFor="op">Opacity {Math.round(selected.opacity * 100)}%</Label><input id="op" type="range" min={0} max={1} step={0.05} className="w-full" value={selected.opacity} onChange={(e) => patchEl(selected.id, { opacity: Number(e.target.value) })} /></div>
            <div className="space-y-1"><Label htmlFor="el-animation">Element animation</Label><select id="el-animation" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={selected.animation ?? "none"} disabled={!canEdit} onChange={(e) => patchEl(selected.id, { animation: e.target.value as GraphicElement["animation"] })}>{MOTIONS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label htmlFor="el-duration">Duration (ms)</Label><Input id="el-duration" type="number" min={0} max={10000} step={50} value={selected.animationDuration ?? 450} disabled={!canEdit} onChange={(e) => patchEl(selected.id, { animationDuration: Number(e.target.value) })} /></div>
              <div><Label htmlFor="el-delay">Delay (ms)</Label><Input id="el-delay" type="number" min={0} max={10000} step={50} value={selected.animationDelay ?? 0} disabled={!canEdit} onChange={(e) => patchEl(selected.id, { animationDelay: Number(e.target.value) })} /></div>
            </div>
            <div><Label htmlFor="el-easing">Animation easing</Label><select id="el-easing" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={selected.animationEasing ?? "ease-out"} disabled={!canEdit} onChange={(e) => patchEl(selected.id, { animationEasing: e.target.value as GraphicElement["animationEasing"] })}>{EASINGS.map((e) => <option key={e} value={e}>{e.replaceAll("-", " ")}</option>)}</select></div>
            {selected.type === "text" && (
              <>
                <div><Label htmlFor="tx">Text (use {"{{text}}"}, {"{{reference}}"}, {"{{title}}"}…)</Label><Textarea id="tx" rows={3} value={selected.text ?? ""} onChange={(e) => patchEl(selected.id, { text: e.target.value })} /></div>
                <div><Label htmlFor="ff">Font</Label><select id="ff" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={selected.fontFamily} onChange={(e) => patchEl(selected.id, { fontFamily: e.target.value })}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select></div>
                <div className="grid grid-cols-2 gap-2">
                  <div><Label htmlFor="fs">Size</Label><Input id="fs" type="number" value={selected.fontSize ?? 40} onChange={(e) => patchEl(selected.id, { fontSize: Number(e.target.value) })} /></div>
                  <div><Label htmlFor="fw">Weight</Label><Input id="fw" type="number" step={100} min={100} max={900} value={selected.fontWeight ?? 400} onChange={(e) => patchEl(selected.id, { fontWeight: Number(e.target.value) })} /></div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div><Label htmlFor="fc">Color</Label><Input id="fc" type="color" value={selected.color ?? "#ffffff"} onChange={(e) => patchEl(selected.id, { color: e.target.value })} /></div>
                  <div><Label htmlFor="al">Align</Label><select id="al" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={selected.align ?? "left"} onChange={(e) => patchEl(selected.id, { align: e.target.value as GraphicElement["align"] })}><option>left</option><option>center</option><option>right</option></select></div>
                </div>
              </>
            )}
            {selected.type === "rect" && (
              <div className="grid grid-cols-2 gap-2">
                <div><Label htmlFor="fl">Fill</Label><Input id="fl" type="color" value={selected.fill?.startsWith("#") ? selected.fill : "#000000"} onChange={(e) => patchEl(selected.id, { fill: e.target.value })} /></div>
                <div><Label htmlFor="rd">Radius</Label><Input id="rd" type="number" value={selected.radius ?? 0} onChange={(e) => patchEl(selected.id, { radius: Number(e.target.value) })} /></div>
              </div>
            )}
            {selected.type === "image" && <div className="space-y-2"><Button size="sm" variant="secondary" className="w-full" disabled={!canEdit || uploading} onClick={() => pickFile(selected.id)}><Upload /> Replace with photo from PC</Button><Label htmlFor="src">or image link (https)</Label><Input id="src" value={selected.src ?? ""} onChange={(e) => patchEl(selected.id, { src: e.target.value })} /></div>}
            <div className="flex gap-1">
              <Button size="sm" variant="secondary" aria-label="Bring forward" onClick={() => patchEl(selected.id, { z: selected.z + 1 })}><ArrowUp /></Button>
              <Button size="sm" variant="secondary" aria-label="Send backward" onClick={() => patchEl(selected.id, { z: selected.z - 1 })}><ArrowDown /></Button>
              <Button size="sm" variant="destructive" className="ml-auto" aria-label="Delete element" onClick={() => { update({ ...design, elements: design.elements.filter((e) => e.id !== selected.id) }); setSel(null); }}><Trash2 /></Button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
