import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { createSession } from "@/lib/broadcast.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export const sessionsQuery = {
  queryKey: ["sessions"],
  queryFn: async () => {
    const { data, error } = await supabase.from("broadcast_sessions").select("id,name").order("name");
    if (error) throw new Error(error.message);
    return data;
  },
};

export function SessionPicker({ value, onChange, canEdit }: { value: string; onChange: (id: string) => void; canEdit: boolean }) {
  const qc = useQueryClient();
  const sessions = useQuery(sessionsQuery);
  const create = useServerFn(createSession);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const id = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await create({ data: { id, name } });
      await qc.invalidateQueries({ queryKey: ["sessions"] });
      toast.success("Session created");
      setOpen(false);
      onChange(id);
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="session" className="text-xs uppercase tracking-wider text-muted-foreground">Session</label>
      <select id="session" className="h-8 rounded-md border border-input bg-background px-2 text-sm" value={value} onChange={(e) => onChange(e.target.value)}>
        {sessions.data?.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.id})</option>)}
        {!sessions.data?.some((s) => s.id === value) && <option value={value}>{value}</option>}
      </select>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button size="sm" variant="ghost" disabled={!canEdit} aria-label="New session"><Plus /></Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader><DialogTitle>New broadcast session</DialogTitle></DialogHeader>
          <form onSubmit={submit} className="space-y-3">
            <Input aria-label="Session name" placeholder="e.g. Youth Hall" value={name} onChange={(e) => setName(e.target.value)} />
            <p className="font-mono text-xs text-muted-foreground">id: {id || "—"}</p>
            <Button type="submit" disabled={!id}>Create</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
