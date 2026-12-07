"use client";

import { useEffect, type ReactNode } from "react";
import { loadProfile } from "@/lib/memory";
import { applyTheme } from "@/lib/theme";

/** Applies the saved colour mode on load; applyTheme follows the device in system mode. */
export default function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    applyTheme(loadProfile().theme ?? "system");
  }, []);

  return <>{children}</>;
}
