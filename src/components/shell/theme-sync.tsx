"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";

/** Apply the theme saved in the user's preferences once per page load. */
export function ThemeSync({ theme }: { theme: string }) {
  const { setTheme } = useTheme();
  const applied = useRef<string | null>(null);
  useEffect(() => {
    if (applied.current === theme) return;
    applied.current = theme;
    setTheme(theme);
  }, [theme, setTheme]);
  return null;
}
