"use client";

import { useEffect } from "react";

/** After the roll-up finishes, mark it done so client-side navigations never replay it. */
export function ShutterSettle() {
  useEffect(() => {
    const t = window.setTimeout(() => {
      document.documentElement.dataset.shutter = "skip";
    }, 1200);
    return () => window.clearTimeout(t);
  }, []);
  return null;
}
