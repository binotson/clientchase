"use client";

import Link from "next/link";
import { useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { NavLinks } from "./nav";

export const SIDEBAR_COOKIE = "cc_sidebar";

export function Sidebar({ badges, initialCollapsed = false }: { badges?: Record<string, number>; initialCollapsed?: boolean }) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-r bg-sidebar transition-[width] duration-200 lg:flex",
        collapsed ? "w-[68px]" : "w-60",
      )}
    >
      <div className={cn("flex h-16 items-center px-4", collapsed && "justify-center px-0")}>
        <Link href="/overview" aria-label="ClientChase overview">
          {collapsed ? <LogoMark /> : <Logo />}
        </Link>
      </div>
      <div className={cn("flex-1 overflow-y-auto px-3 py-2", collapsed && "px-2")}>
        <NavLinks collapsed={collapsed} badges={badges} />
      </div>
      <div className={cn("border-t p-3", collapsed && "px-2")}>
        <button
          type="button"
          onClick={toggle}
          className={cn(
            "flex h-9 w-full items-center gap-3 rounded-md px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground",
            collapsed && "justify-center px-0",
          )}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
        >
          {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
          {!collapsed ? "Collapse" : null}
        </button>
      </div>
    </aside>
  );
}
