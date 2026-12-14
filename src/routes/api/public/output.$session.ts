import { createFileRoute } from "@tanstack/react-router";
import { parseSessionRow, resolveOutput, sessionIdSchema } from "@/lib/graphics";

// Public read-only endpoint for OBS/vMix outputs. The table is not readable anonymously;
// this handler returns only the live frame for one named session (never preview or other sessions).
export const Route = createFileRoute("/api/public/output/$session")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const id = sessionIdSchema.safeParse(params.session);
        if (!id.success) return Response.json({ error: "Invalid session id" }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin
          .from("broadcast_sessions")
          .select("id,name,live,visible,blackout,revision,updated_at")
          .eq("id", id.data)
          .maybeSingle();
        if (error) {
          console.error("output read failed", error);
          return Response.json({ error: "Output unavailable" }, { status: 502 });
        }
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
