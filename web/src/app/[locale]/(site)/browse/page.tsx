import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { getAllListings, getCrops, getDistricts } from "@/lib/api";
import { ShelfSkeleton } from "@/components/states";
import { BrowseClient } from "./BrowseClient";

export async function generateMetadata() {
  const t = await getTranslations("nav");
  return { title: t("browse") };
}

export default async function BrowsePage() {
  const t = await getTranslations("browse");
  const c = await getTranslations("common");
  const [all, districts, crops] = await Promise.all([getAllListings(), getDistricts(), getCrops()]);
  return (
    <div className="mx-auto max-w-[90rem] px-4 py-10 sm:px-8">
      <h1 className="sign text-[clamp(1.625rem,3.2vw,2.625rem)]">{t("title")}</h1>
      <Suspense fallback={<div className="mt-8"><ShelfSkeleton label={c("loading")} /></div>}>
        <BrowseClient all={all} districts={districts} crops={crops} />
      </Suspense>
    </div>
  );
}
