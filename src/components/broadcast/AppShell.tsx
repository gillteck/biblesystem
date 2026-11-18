import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Radio, LayoutTemplate, MonitorUp, Shield, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/hooks/use-role";
import { Button } from "@/components/ui/button";
import logo from "@/assets/pmcc-logo.png.asset.json";
import { accountLabel } from "@/lib/username-auth";

const nav = [
  { to: "/control", label: "Control", icon: Radio },
  { to: "/templates", label: "Templates", icon: LayoutTemplate },
  { to: "/setup", label: "OBS / vMix", icon: MonitorUp },
  { to: "/admin", label: "Admin", icon: Shield },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const me = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 flex min-h-16 items-center gap-2 border-b border-border bg-card/95 px-4 py-2 backdrop-blur lg:gap-5 lg:px-6">
        <Link to="/control" className="flex min-w-0 items-center gap-2 font-display text-xl font-semibold text-primary sm:shrink-0">
          <img src={logo.url} alt="PMCC logo" className="h-10 w-auto" />
          <span className="truncate">Sanctuary Broadcast</span>
        </Link>
        <nav className="flex shrink-0 gap-1" aria-label="Main">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              title={n.label}
              className="flex items-center gap-2 rounded-md px-2 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground lg:px-3"
              activeProps={{ className: "bg-accent text-foreground" }}
            >
              <n.icon className="h-4 w-4" />
              <span className="hidden md:inline">{n.label}</span>
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-3 text-sm">
          {me.data && (
            <span className="hidden text-muted-foreground xl:inline">
              {accountLabel(me.data.user.email)} ·{" "}
              <span className="font-mono text-xs uppercase text-primary">
                {me.data.isAdmin ? "admin" : me.data.isOperator ? "operator" : "viewer"}
              </span>
            </span>
          )}
          <Button variant="ghost" size="sm" onClick={signOut} aria-label="Sign out">
            <LogOut /> <span className="hidden sm:inline">Sign out</span>
          </Button>
        </div>
      </header>
      {me.data && !me.data.isOperator && (
        <div role="status" className="border-b border-warning/40 bg-warning/10 px-4 py-2 text-sm text-warning">
          Your account is view-only. Ask an administrator to grant you the operator role.
        </div>
      )}
      <main className="p-4 lg:p-6">{children}</main>
    </div>
  );
}
