"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BellRing, FileSignature, LayoutDashboard, ReceiptText, Settings, Users } from "lucide-react";
import { cn } from "@/lib/utils";

export const NAV_ITEMS = [
  { href: "/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/proposals", label: "Proposals", icon: FileSignature },
  { href: "/invoices", label: "Invoices", icon: ReceiptText },
  { href: "/follow-ups", label: "Follow-ups", icon: BellRing },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function NavLinks({ collapsed = false, onNavigate, badges }: { collapsed?: boolean; onNavigate?: () => void; badges?: Record<string, number> }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        const badge = badges?.[href];
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            title={collapsed ? label : undefined}
            className={cn(
              "group relative flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors sm:h-9",
              active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              collapsed && "justify-center px-0",
            )}
          >
            <Icon className={cn("size-[18px] shrink-0", active ? "text-primary" : "")} />
            {!collapsed ? <span className="truncate">{label}</span> : <span className="sr-only">{label}</span>}
            {badge ? (
              <span
                className={cn(
                  "ml-auto rounded-full bg-destructive px-1.5 text-[11px] leading-[18px] font-semibold text-white",
                  collapsed && "absolute top-1 right-1 ml-0 px-1 text-[10px] leading-4",
                )}
              >
                {badge > 99 ? "99+" : badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
