import { z } from "zod";

export const STAGE_W = 1920;
export const STAGE_H = 1080;

export const motionSchema = z.enum(["none", "fade", "slide", "slide-down", "slide-left", "slide-right", "zoom"]);
export const easingSchema = z.enum(["linear", "ease", "ease-in", "ease-out", "ease-in-out"]);

export const elementSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.enum(["text", "rect", "image"]),
  x: z.number().finite(),
  y: z.number().finite(),
  w: z.number().finite().min(1),
  h: z.number().finite().min(1),
  z: z.number().int().default(1),
  opacity: z.number().min(0).max(1).default(1),
  text: z.string().max(4000).optional(),
  fontFamily: z.string().max(80).optional(),
  fontSize: z.number().min(4).max(400).optional(),
  fontWeight: z.number().min(100).max(900).optional(),
  color: z.string().max(80).optional(),
  align: z.enum(["left", "center", "right"]).optional(),
  fill: z.string().max(200).optional(),
  radius: z.number().min(0).max(1000).optional(),
  src: z.string().max(2000).optional(),
  animation: motionSchema.optional(),
  animationDuration: z.number().min(0).max(10000).optional(),
  animationDelay: z.number().min(0).max(10000).optional(),
  animationEasing: easingSchema.optional(),
});
export type GraphicElement = z.infer<typeof elementSchema>;

export const designSchema = z.object({
  background: z.string().max(400).default("transparent"),
  transition: motionSchema.default("fade"),
  transitionDuration: z.number().min(0).max(10000).optional(),
  transitionEasing: easingSchema.optional(),
  elements: z.array(elementSchema).max(60),
});
export type Design = z.infer<typeof designSchema>;

export const layoutSchema = z.enum(["fullscreen", "lowerthird"]);
export type Layout = z.infer<typeof layoutSchema>;

const singleGraphicSchema = z.object({
  templateId: z.string().max(64).nullable(),
  templateName: z.string().max(200),
  layout: layoutSchema,
  design: designSchema,
  data: z.record(z.string().max(80), z.string().max(4000)),
  label: z.string().max(300),
});
// A single atomic broadcast frame can carry a separate design for each audience.
export const graphicSchema = singleGraphicSchema.extend({
  outputs: z.object({ full: singleGraphicSchema, lower: singleGraphicSchema }).optional(),
});
export type Graphic = z.infer<typeof graphicSchema>;

export interface BroadcastState {
  id: string;
  name: string;
  live: Graphic | null;
  preview: Graphic | null;
  visible: boolean;
  blackout: boolean;
  revision: number;
  updated_at: string;
}

export const sessionIdSchema = z.string().regex(/^[a-z0-9-]{1,40}$/, "Session id must be lowercase letters, numbers or dashes");

export const broadcastActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("set_preview"), graphic: graphicSchema.nullable() }),
  z.object({ type: z.literal("take") }),
  z.object({ type: z.literal("send_live"), graphic: graphicSchema }),
  z.object({ type: z.literal("clear") }),
  z.object({ type: z.literal("set_visible"), value: z.boolean() }),
  z.object({ type: z.literal("set_blackout"), value: z.boolean() }),
]);
export type BroadcastAction = z.infer<typeof broadcastActionSchema>;

type Mutable = Pick<BroadcastState, "live" | "preview" | "visible" | "blackout">;

/** Pure state transition used by the server; preview never touches live except on "take" or "send_live". */
export function applyAction(state: Mutable, action: BroadcastAction): Mutable {
  switch (action.type) {
    case "set_preview":
      return { ...state, preview: action.graphic };
    case "take":
      if (!state.preview) return state;
      return { ...state, live: structuredClone(state.preview), visible: true };
    case "send_live":
      return { ...state, preview: action.graphic, live: structuredClone(action.graphic), visible: true };
    case "clear":
      return { ...state, live: null };
    case "set_visible":
      return { ...state, visible: action.value };
    case "set_blackout":
      return { ...state, blackout: action.value };
  }
}

export type OutputMode = "all" | "full" | "lower";

/** What an output browser source should draw. null = fully transparent. */
export function resolveOutput(
  state: Pick<BroadcastState, "live" | "visible" | "blackout"> | null,
  mode: OutputMode,
): { kind: "blackout" } | { kind: "graphic"; graphic: Graphic } | null {
  if (!state) return null;
  if (state.blackout) return { kind: "blackout" };
  if (!state.visible || !state.live) return null;
  const graphic = mode !== "all" && state.live.outputs ? state.live.outputs[mode] : state.live;
  if (mode === "full" && graphic.layout !== "fullscreen") return null;
  if (mode === "lower" && graphic.layout !== "lowerthird") return null;
  return { kind: "graphic", graphic };
}

export function bindText(text: string, data: Record<string, string>): string {
  return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, k: string) => data[k] ?? "");
}

export function parseOutputMode(v: unknown): OutputMode {
  return v === "full" || v === "lower" ? v : "all";
}

/** Accept only rows that look like a broadcast session; used to keep the last valid frame. */
export function parseSessionRow(row: unknown): BroadcastState | null {
  if (!row || typeof row !== "object") return null;
  const r = row as { id?: unknown; name?: unknown; live?: unknown; preview?: unknown; visible?: unknown; blackout?: unknown; revision?: unknown; updated_at?: unknown };
  if (typeof r.id !== "string") return null;
  const live = r.live == null ? null : graphicSchema.safeParse(r.live);
  const preview = r.preview == null ? null : graphicSchema.safeParse(r.preview);
  if ((live && !live.success) || (preview && !preview.success)) return null;
  return {
    id: r.id,
    name: String(r.name ?? r.id),
    live: live?.success ? live.data : null,
    preview: preview?.success ? preview.data : null,
    visible: Boolean(r.visible),
    blackout: Boolean(r.blackout),
    revision: Number(r.revision ?? 0),
    updated_at: String(r.updated_at ?? ""),
  };
}
