"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

const MESSAGES: Record<string, string> = {
  created: "Created successfully.",
  updated: "Changes saved.",
  deleted: "Deleted.",
  paid: "Payment recorded.",
};

/** Shows a toast for ?created=1 / ?updated=1 / ?deleted=1 flags after a redirect, then cleans the URL. */
export function Flash() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const shown = useRef(false);

  useEffect(() => {
    if (shown.current) return;
    const key = Object.keys(MESSAGES).find((k) => params.get(k) === "1");
    if (!key) return;
    shown.current = true;
    toast.success(MESSAGES[key]);
    const sp = new URLSearchParams(params.toString());
    sp.delete(key);
    router.replace(sp.size ? `${pathname}?${sp.toString()}` : pathname, { scroll: false });
  }, [params, pathname, router]);

  return null;
}
