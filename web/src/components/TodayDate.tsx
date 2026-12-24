import { Suspense } from "react";
import { io } from "next/cache";
import { todayLabel } from "@/lib/api/format";

async function DateText({ locale }: { locale: string }) {
  await io();
  return <>{todayLabel(locale)}</>;
}

/** Today's date in India, rendered at request time. The static shell shows the fallback. */
export function TodayDate({ locale, fallback }: { locale: string; fallback: string }) {
  return (
    <Suspense fallback={fallback}>
      <DateText locale={locale} />
    </Suspense>
  );
}
