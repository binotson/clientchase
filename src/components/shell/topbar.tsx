"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { AlertCircle, Bell, CalendarClock, LogOut, Menu, Monitor, Moon, ReceiptText, Settings, Sun, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Logo } from "@/components/brand/logo";
import { saveThemePreference } from "@/lib/server/actions/settings";
import type { NotificationItem } from "@/lib/server/queries/notifications";
import { NavLinks } from "./nav";

export function Topbar({
  user,
  notifications,
  badges,
}: {
  user: { name: string; email: string; businessName: string };
  notifications: { count: number; items: NotificationItem[] };
  badges?: Record<string, number>;
}) {
  const router = useRouter();
  const { setTheme: applyTheme } = useTheme();
  const setTheme = (t: "light" | "dark" | "system") => {
    applyTheme(t);
    void saveThemePreference(t).then(() => router.refresh());
  };
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function logout() {
    setSigningOut(true);
    // Load the Firebase SDK only when signing out, so it is not part of every page's JavaScript.
    const { signOutEverywhere } = await import("@/lib/client/firebase");
    await signOutEverywhere(false);
    router.replace("/login");
    router.refresh();
  }

  const initials =
    (user.name || user.email)
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase())
      .join("") || "U";

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur sm:px-6">
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation">
            <Menu className="size-5" />
          </Button>
        </SheetTrigger>
        <SheetContent>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Main navigation menu</SheetDescription>
          <div className="flex h-16 items-center px-4">
            <Logo />
          </div>
          <div className="px-3 py-2">
            <NavLinks onNavigate={() => setMenuOpen(false)} badges={badges} />
          </div>
        </SheetContent>
      </Sheet>
      <Link href="/overview" className="lg:hidden" aria-label="Overview">
        <Logo className="[&>span:last-child]:hidden sm:[&>span:last-child]:inline" />
      </Link>

      <div className="ml-auto flex items-center gap-1">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative" aria-label={`Notifications (${notifications.count})`}>
              <Bell className="size-5" />
              {notifications.count > 0 ? (
                <span className="absolute top-1.5 right-1.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-4 font-semibold text-white">
                  {notifications.count > 99 ? "99+" : notifications.count}
                </span>
              ) : null}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
            <div className="flex items-center justify-between border-b px-3 py-2.5">
              <p className="text-sm font-semibold">Needs attention</p>
              <span className="text-xs text-muted-foreground">{notifications.count} item{notifications.count === 1 ? "" : "s"}</span>
            </div>
            {notifications.items.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">You&apos;re all caught up.</p>
            ) : (
              <div className="max-h-80 overflow-y-auto p-1">
                {notifications.items.map((item) => (
                  <DropdownMenuItem key={item.id} asChild className="items-start">
                    <Link href={item.href}>
                      {item.kind === "invoice_overdue" ? (
                        <ReceiptText className="mt-0.5 !text-destructive" />
                      ) : item.kind === "followup_overdue" ? (
                        <AlertCircle className="mt-0.5 !text-destructive" />
                      ) : (
                        <CalendarClock className="mt-0.5 !text-warning" />
                      )}
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{item.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">{item.detail}</span>
                      </span>
                    </Link>
                  </DropdownMenuItem>
                ))}
              </div>
            )}
            <div className="border-t p-1">
              <DropdownMenuItem asChild className="justify-center text-primary">
                <Link href="/follow-ups">View all follow-ups</Link>
              </DropdownMenuItem>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="ml-1 flex size-9 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
              aria-label="Account menu"
            >
              {initials}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="font-normal">
              <span className="block truncate text-sm font-medium text-foreground">{user.name || "Your account"}</span>
              <span className="block truncate text-xs">{user.email}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/settings">
                <UserRound /> Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/settings?tab=preferences">
                <Settings /> Preferences
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Theme</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => setTheme("light")}>
              <Sun /> Light
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setTheme("dark")}>
              <Moon /> Dark
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setTheme("system")}>
              <Monitor /> System
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={logout} disabled={signingOut}>
              <LogOut /> {signingOut ? "Signing out…" : "Sign out"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
