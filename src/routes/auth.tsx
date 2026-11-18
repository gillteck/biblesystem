import logo from "@/assets/pmcc-logo.png.asset.json";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { usernameEmail } from "@/lib/username-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Sanctuary Broadcast" },
      { name: "description", content: "Operator sign in for the broadcast graphics desk." },
      { property: "og:title", content: "Sign in — Sanctuary Broadcast" },
      { property: "og:description", content: "Operator sign in for the broadcast graphics desk." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"username" | "email">("username");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => data.user && navigate({ to: "/control" }));
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: mode === "username" ? usernameEmail(email) : email.trim(),
        password,
      });
      if (error) throw new Error("Sign-in failed. Check your username or email and password.");
      await navigate({ to: "/control" });
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/auth" });
    if (r.error) toast.error(r.error.message ?? "Google sign-in failed");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-8">
        <img src={logo.url} alt="PMCC logo" className="mx-auto mb-4 h-24 w-auto" />
        <h1 className="font-display text-3xl font-semibold text-primary">Sanctuary Broadcast</h1>
        <p className="mt-1 text-sm text-muted-foreground">Operator sign in</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">{mode === "username" ? "Username" : "Email"}</Label>
              <Input id="email" type={mode === "username" ? "text" : "email"} autoComplete="username" autoCapitalize="none" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pw">Password</Label>
              <Input id="pw" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Please wait…" : "Sign in"}
            </Button>
          </form>
        <Button variant="outline" className="mt-3 w-full" onClick={google}>
          Continue with Google
        </Button>
        <Button variant="ghost"
          type="button"
          className="mt-4 w-full text-center text-sm text-muted-foreground hover:text-foreground"
          onClick={() => {
            setMode(mode === "username" ? "email" : "username");
            setEmail("");
            setPassword("");
          }}
        >
          {mode === "username" ? "Sign in with an existing email account" : "Sign in with a username"}
        </Button>
      </div>
    </div>
  );
}
