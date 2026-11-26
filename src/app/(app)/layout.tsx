import { cookies } from "next/headers";
import { requireUser } from "@/lib/server/auth";
import { getNotifications } from "@/lib/server/queries/notifications";
import { Sidebar, SIDEBAR_COOKIE } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";
import { ThemeSync } from "@/components/shell/theme-sync";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [notifications, store] = await Promise.all([getNotifications(user), cookies()]);
  const badges = notifications.count > 0 ? { "/follow-ups": notifications.count } : undefined;

  return (
    <div className="flex min-h-dvh">
      <ThemeSync theme={user.settings.theme} />
      <Sidebar badges={badges} initialCollapsed={store.get(SIDEBAR_COOKIE)?.value === "1"} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          user={{ name: user.settings.fullName, email: user.email, businessName: user.settings.businessName }}
          notifications={notifications}
          badges={badges}
        />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
