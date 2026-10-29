import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { applyAction, broadcastActionSchema, parseSessionRow, sessionIdSchema } from "./graphics";

/** Applies one broadcast action. Uses optimistic revision checks so concurrent operators never overwrite each other silently. */
export const runBroadcastAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ session: sessionIdSchema, action: broadcastActionSchema }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: row, error } = await supabase
        .from("broadcast_sessions")
        .select("*")
        .eq("id", data.session)
        .maybeSingle();
      if (error) throw new Error(`Could not read session: ${error.message}`);
      const current = parseSessionRow(row);
      if (!current) throw new Error("Session not found");
      const next = applyAction(current, data.action);
      const { data: updated, error: upErr } = await supabase
        .from("broadcast_sessions")
        .update({
          live: next.live as never,
          preview: next.preview as never,
          visible: next.visible,
          blackout: next.blackout,
          revision: current.revision + 1,
          updated_at: new Date().toISOString(),
          updated_by: userId,
        })
        .eq("id", data.session)
        .eq("revision", current.revision)
        .select("*");
      if (upErr) throw new Error(`Could not save: ${upErr.message}`);
      if (updated && updated.length === 1) return parseSessionRow(updated[0])!;
      if (updated && updated.length === 0) {
        // Either a concurrent write (retry) or no permission (RLS hides the update).
        const { data: roleOk } = await supabase.rpc("is_operator", { _user_id: userId });
        if (!roleOk) throw new Error("Your account is not an operator. Ask an admin to grant access.");
      }
    }
    throw new Error("Another operator changed this session at the same moment. Please try again.");
  });

export const createSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: sessionIdSchema, name: z.string().trim().min(1).max(80) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("broadcast_sessions").insert({ id: data.id, name: data.name });
    if (error) throw new Error(error.code === "23505" ? "That session id already exists" : error.message);
    return { ok: true };
  });

/** Suggests scripture references for a sermon topic. Suggestions only — not Bible text. */
export const suggestScripture = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ topic: z.string().trim().min(2).max(200) }).parse(input))
  .handler(async ({ data }) => {
    const key = process.env['LOVABLE_API_KEY'];
    if (!key) throw new Error("AI suggestions are not configured");
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content:
              "You suggest Bible references for sermon topics. Return ONLY references and a short reason, never verse text.",
          },
          { role: "user", content: `Sermon topic: ${data.topic}` },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "suggest",
              parameters: {
                type: "object",
                properties: {
                  items: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: { reference: { type: "string" }, reason: { type: "string" } },
                      required: ["reference", "reason"],
                    },
                  },
                },
                required: ["items"],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "suggest" } },
      }),
    });
    if (res.status === 429) throw new Error("Too many requests — try again in a moment");
    if (res.status === 402) throw new Error("AI credits are exhausted for this workspace");
    if (!res.ok) throw new Error(`Suggestion service error (${res.status})`);
    const json = await res.json();
    const args = json.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
    const parsed = z
      .object({ items: z.array(z.object({ reference: z.string(), reason: z.string() })).max(12) })
      .safeParse(args ? JSON.parse(args) : null);
    if (!parsed.success) throw new Error("Suggestion service returned an unexpected answer");
    return parsed.data.items;
  });
