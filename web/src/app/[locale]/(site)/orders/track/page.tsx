import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { TrackClient } from "./TrackClient";

export async function generateMetadata() {
  const t = await getTranslations("track");
  return { title: t("title") };
}

export default async function TrackPage() {
  const t = await getTranslations("track");
  return (
    <div className="mx-auto max-w-[90rem] px-4 py-10 sm:px-8">
      <h1 className="sign text-[clamp(1.625rem,3.2vw,2.625rem)]">{t("title")}</h1>
      <Suspense fallback={<div className="mt-8 h-14 max-w-xl bg-slot" />}>
        <TrackClient />
      </Suspense>
    </div>
  );
}
