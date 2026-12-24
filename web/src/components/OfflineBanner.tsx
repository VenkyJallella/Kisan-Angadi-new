"use client";

import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline() {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}

/** Pinned notice while the device is offline. Reading still works; sending waits. */
export function OfflineBanner() {
  const online = useOnline();
  const t = useTranslations("common");
  if (online) return null;
  return (
    <div role="status" className="sticky top-0 z-40 bg-ink px-4 py-3 text-base font-semibold text-limewash">
      <span className="mr-2 inline-block h-3 w-3 bg-turmeric align-middle" aria-hidden="true" />
      {t("offline")}
    </div>
  );
}
