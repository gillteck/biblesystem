import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { BIBLE_FILE_ACCEPT, parseBibleFile } from "@/lib/bible-import";
import { useMe } from "@/hooks/use-role";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin — Sanctuary Broadcast" },
      { name: "description", content: "Manage operators and Bible data." },
      { property: "og:title", content: "Admin — Sanctuary Broadcast" },
      { property: "og:description", content: "Manage operators and Bible data." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Admin,
});

function Admin() {
  const me = useMe();
  if (me.isLoading) return <p className="text-muted-foreground">Loading…</p>;
  if (!me.data?.isAdmin) return <p role="alert" className="text-muted-foreground">Only administrators can manage users and Bible data.</p>;
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <h1 className="font-display text-3xl font-semibold">Administration</h1>
      <Users selfId={me.data.user.id} />
      <BibleImport />
    </div>
  );
}

function Users({ selfId }: { selfId: string }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const [{ data: profiles, error: e1 }, { data: roles, error: e2 }] = await Promise.all([
        supabase.from("profiles").select("id,display_name,created_at").order("created_at"),
        supabase.from("user_roles").select("user_id,role"),
      ]);
      if (e1 || e2) throw new Error((e1 ?? e2)!.message);
      return profiles.map((p) => ({ ...p, roles: roles.filter((r) => r.user_id === p.id).map((r) => r.role) }));
    },
  });

  async function toggle(userId: string, role: "admin" | "operator", has: boolean) {
    const { error } = has
      ? await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role)
      : await supabase.from("user_roles").insert({ user_id: userId, role });
    if (error) toast.error(error.message);
    else { toast.success("Role updated"); qc.invalidateQueries({ queryKey: ["admin-users"] }); }
  }

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <h2 className="text-lg font-semibold">Team</h2>
      <p className="text-sm text-muted-foreground">New sign-ups are view-only until you make them operators.</p>
      {q.error && <p className="text-destructive">{(q.error as Error).message}</p>}
      <table className="mt-3 w-full text-sm">
        <thead><tr className="text-left text-muted-foreground"><th className="py-1">Name</th><th>Operator</th><th>Admin</th></tr></thead>
        <tbody>
          {q.data?.map((u) => (
            <tr key={u.id} className="border-t border-border">
              <td className="py-2">{u.display_name ?? u.id.slice(0, 8)}{u.id === selfId && " (you)"}</td>
              {(["operator", "admin"] as const).map((r) => {
                const has = u.roles.includes(r);
                return (
                  <td key={r}>
                    <input type="checkbox" aria-label={`${r} role for ${u.display_name}`} checked={has}
                      disabled={u.id === selfId && r === "admin"} onChange={() => toggle(u.id, r, has)} />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function BibleImport() {
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [license, setLicense] = useState("Public domain");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    try {
      const rows = parseBibleFile(file.name, await file.text());
      const c = code.trim().toUpperCase();
      const { error: tErr } = await supabase.from("bible_translations").upsert({ code: c, name: name.trim(), license: license.trim() });
      if (tErr) throw tErr;
      setProgress(0);
      for (let i = 0; i < rows.length; i += 500) {
        const { error } = await supabase.from("bible_verses").upsert(rows.slice(i, i + 500).map((r) => ({ ...r, translation: c })));
        if (error) throw new Error(`Stopped at row ${i + 1}: ${error.message}`);
        setProgress(Math.round(((i + 500) / rows.length) * 100));
      }
      toast.success(`Imported ${rows.length} verses into ${c}`);
      qc.invalidateQueries({ queryKey: ["translations"] });
      qc.invalidateQueries({ queryKey: ["bible-index"] });
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setProgress(null);
    }
  }

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <h2 className="text-lg font-semibold">Import Bible translation</h2>
      <p className="text-sm text-muted-foreground">
        Upload CSV, TSV, JSON, XML (OSIS, Zefania, Beblia) or plain text lines like “John 3:16 For God so loved…”. Books can be names, abbreviations or numbers 1–66. Only import translations you are licensed to display. A short public-domain KJV sample is included.
      </p>
      <form onSubmit={run} className="mt-3 grid gap-3 sm:grid-cols-2">
        <div><Label htmlFor="c">Code</Label><Input id="c" required maxLength={12} placeholder="WEB" value={code} onChange={(e) => setCode(e.target.value)} /></div>
        <div><Label htmlFor="n">Name</Label><Input id="n" required placeholder="World English Bible" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><Label htmlFor="l">License</Label><Input id="l" required value={license} onChange={(e) => setLicense(e.target.value)} /></div>
        <div><Label htmlFor="f">File</Label><Input id="f" type="file" accept={BIBLE_FILE_ACCEPT} required onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
        <div className="sm:col-span-2 flex items-center gap-3">
          <Button type="submit" disabled={progress !== null}>Import</Button>
          {progress !== null && <Progress value={Math.min(progress, 100)} className="flex-1" />}
        </div>
      </form>
    </section>
  );
}
