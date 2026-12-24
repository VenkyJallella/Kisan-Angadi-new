import { getTranslations } from "next-intl/server";
import { getCrops, getListings, SAMPLE_TODAY } from "@/lib/api";
import { SeasonCalendar } from "./SeasonCalendar";

export async function generateMetadata() {
  const t = await getTranslations("nav");
  return { title: t("season") };
}

export default async function SeasonPage() {
  const t = await getTranslations("season");
  const crops = await getCrops();
  const live = await getListings();
  const counts = Object.fromEntries(crops.map((c) => [c.key, live.filter((l) => l.cropKey === c.key).length]));
  const startMonth = Number(SAMPLE_TODAY.slice(5, 7));

  return (
    <div className="mx-auto max-w-[90rem] px-4 py-12 sm:px-8">
      <h1 className="sign text-[clamp(2rem,4.5vw,3.75rem)]">{t("title")}</h1>
      <p className="measure mt-6 text-lg sm:text-xl">{t("lede")}</p>
      <SeasonCalendar crops={crops} counts={counts} startMonth={startMonth} />
      <p className="measure mt-8 text-base text-ink-soft">{t("note")}</p>
    </div>
  );
}
