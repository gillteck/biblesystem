import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Role = "admin" | "operator" | "viewer";

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const { data: u, error } = await supabase.auth.getUser();
      if (error || !u.user) throw new Error("Not signed in");
      const { data: roles, error: rErr } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
      if (rErr) throw new Error(rErr.message);
      const set = new Set((roles ?? []).map((r) => r.role as Role));
      return {
        user: u.user,
        isAdmin: set.has("admin"),
        isOperator: set.has("admin") || set.has("operator"),
      };
    },
  });
}
