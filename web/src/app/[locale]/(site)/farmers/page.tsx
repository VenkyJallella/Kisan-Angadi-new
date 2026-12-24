import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { getAllListings, getCrops, getFarmers, pick } from "@/lib/api";
import { ShelfSkeleton } from "@/components/states";
import { FarmersNear, type FarmerRow } from "./FarmersNear";

export async function generateMetadata() {
  const t = await getTranslations("near");
  return { title: t("title") };
}

/**
 * FARMERS NEAR YOU: every member farmer as a ledger row, nearest first once the buyer says where they are.
 */
export default async function FarmersPage() {
  const t = await getTranslations("near");
  const c = await getTranslations("common");
  const locale = await getLocale();
  const [farmers, listings, crops] = await Promise.all([getFarmers(), getAllListings(), getCrops()]);
  const cropName = (k: string) => {
    const crop = crops.find((x) => x.key === k);
    return crop ? pick(crop.name, locale) : k;
  };
  const rows: FarmerRow[] = farmers.map((f) => {
    const live = listings.filter((l) => l.farmer.id === f.id && l.status === "live");
    return {
      ...f,
      lots: live.length,
      cropNames: [...new Set((live.length ? live.map((l) => l.cropKey) : f.crops).map(cropName))],
    };
  });

  return (
    <div className="mx-auto max-w-[90rem] px-4 py-12 sm:px-8">
      <h1 className="sign text-[clamp(2rem,4.5vw,3.75rem)]">{t("title")}</h1>
      <p className="measure mt-6 text-lg sm:text-xl">{t("lede")}</p>
      <Suspense fallback={<div className="mt-10"><ShelfSkeleton rows={1} label={c("loading")} /></div>}>
        <FarmersNear farmers={rows} />
      </Suspense>
    </div>
  );
}
