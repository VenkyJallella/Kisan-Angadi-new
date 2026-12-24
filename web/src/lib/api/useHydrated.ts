"use client";

import { useSyncExternalStore } from "react";

/** True after hydration; anything read from localStorage (cart, session, drafts) is only valid then. */
export function useHydrated() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
