import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { parseSessionRow, resolveOutput, sessionIdSchema } from "@/lib/graphics";

// Public read-only polling fallback for OBS/vMix. Returns only the live graphic state (no preview).
export const Route = createFileRoute("/api/public/output/$session")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const id = sessionIdSchema.safeParse(params.session);
        if (!id.success) return Response.json({ error: "Invalid session id" }, { status: 400 });
        const key = process.env['SUPABASE_PUBLISHABLE_KEY']!;
        const sb = createClient(process.env['SUPABASE_URL']!, key, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: {
            fetch: (input, init) => {
              const h = new Headers(init?.headers);
              if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
              h.set("apikey", key);
              return fetch(input, { ...init, headers: h });
            },
          },
        });
        const { data, error } = await sb
          .from("broadcast_sessions")
          .select("id,name,live,visible,blackout,revision,updated_at")
          .eq("id", id.data)
          .maybeSingle();
        if (error) return Response.json({ error: error.message }, { status: 502 });
        const state = parseSessionRow(data);
        if (!state) return Response.json({ error: "Session not found" }, { status: 404 });
        return Response.json(
          { ...state, preview: null, output: resolveOutput(state, "all") },
          { headers: { "cache-control": "no-store" } },
        );
      },
    },
  },
});
