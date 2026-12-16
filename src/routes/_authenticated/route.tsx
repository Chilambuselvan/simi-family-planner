import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { Boxes, CalendarDays, ClipboardCheck, Home, ListChecks, LogOut, ScrollText, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { authDiagnosticsText, recordAuthEvent } from "@/lib/auth-diagnostics";
import { meQuery } from "@/lib/queries";
import { MemberAvatar } from "@/components/app/member-avatar";
import { NotificationBell } from "@/components/app/notification-bell";
import { Onboarding } from "@/components/app/onboarding";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    // Read the session saved on this device (refreshing it if needed). getUser() needs the network,
    // so a phone waking up offline or on flaky signal looked "signed out" and bounced to /auth.
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      recordAuthEvent("beforeLoad:no-session", false);
      throw redirect({ to: "/auth" });
    }
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(meQuery),
  component: AppLayout,
  pendingComponent: Loading,
});

const nav = [
  { to: "/dashboard", label: "Home", icon: Home },
  { to: "/tasks", label: "Tasks", icon: ListChecks },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/inventory", label: "Inventory", icon: Boxes },
  { to: "/waste", label: "Bins", icon: Trash2 },
  { to: "/review", label: "Review", icon: ClipboardCheck },
] as const;

function Loading() {
  return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading…</div>;
}

function AppLayout() {
  const { data: me } = useSuspenseQuery(meQuery);
  const qc = useQueryClient();
  const navigate = useNavigate();
  if (!me.profile.family_id) return <Onboarding name={me.profile.display_name} />;

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  async function copyDiagnostics() {
    const text = authDiagnosticsText();
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Sign-in diagnostics copied — paste them wherever you're reporting the issue");
    } catch {
      toast.error("Couldn't copy automatically — check the browser console for the log instead");
      console.info(text);
    }
  }

  return (
    <div className="min-h-screen md:flex">
      <aside className="glass-panel sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r p-4 md:flex">
        <Link to="/dashboard" className="mb-8 flex items-center gap-2 px-2 font-display text-xl font-bold">
          <span className="control-glossy flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Home className="size-5" /></span>HomeBase
        </Link>
        <nav className="grid gap-1">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} className="flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent/70" activeProps={{ className: "control-glossy !bg-sidebar-accent !text-sidebar-foreground" }}>
              <n.icon className="size-5" />{n.label}
            </Link>
          ))}
          <Link to="/family" className="flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent/70" activeProps={{ className: "control-glossy !bg-sidebar-accent !text-sidebar-foreground" }}>
            <Users className="size-5" />Family & settings
          </Link>
        </nav>
        <div className="card-surface mt-auto p-3 text-sm">
          <p className="font-semibold">{me.family?.name}</p>
          <p className="text-muted-foreground">Family home</p>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="glass-panel sticky top-0 z-30 flex items-center justify-between border-b px-4 py-3 md:px-8">
          <Link to="/dashboard" className="flex items-center gap-2 font-display text-lg font-bold md:invisible">
            <span className="control-glossy flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Home className="size-4" /></span>HomeBase
          </Link>
          <div className="flex items-center gap-1">
            <Suspense fallback={null}><NotificationBell /></Suspense>
            <DropdownMenu>
              <DropdownMenuTrigger className="rounded-full p-1" aria-label="Account menu"><MemberAvatar profile={me.profile} /></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>{me.profile.display_name}<div className="text-xs font-normal text-muted-foreground">{me.email}</div></DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild><Link to="/family"><Users /> Family & settings</Link></DropdownMenuItem>
                <DropdownMenuItem onClick={copyDiagnostics}><ScrollText /> Copy sign-in diagnostics</DropdownMenuItem>
                <DropdownMenuItem onClick={signOut}><LogOut /> Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 pb-28 pt-6 md:px-8 md:pb-12">
          <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}><Outlet /></Suspense>
        </main>
      </div>
      <nav className="glass-panel fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t pb-[env(safe-area-inset-bottom)] md:hidden">
        {nav.map((n) => (
          <Link key={n.to} to={n.to} className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium text-muted-foreground transition-colors" activeProps={{ className: "!text-primary" }}>
            <n.icon className="size-5" />{n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
