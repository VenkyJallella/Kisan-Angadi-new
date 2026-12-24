"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Farmer } from "@/lib/types";
import { farmerDistance, usePlace } from "@/lib/near";
import { Distance, NearMe } from "@/components/NearMe";
import { Verified } from "@/components/Verified";
import { SampleTag } from "@/components/SampleTag";
import { EmptyState } from "@/components/states";

export type FarmerRow = Farmer & { lots: number; cropNames: string[] };

export function FarmersNear({ farmers }: { farmers: FarmerRow[] }) {
  const t = useTranslations("near");
  const place = usePlace();

  const rows = useMemo(() => {
    const withKm = farmers.map((f) => ({ f, km: farmerDistance(place, f) }));
    // Nearest first; farmers with produce on the shelf before those without; unknown locations last.
    return withKm.sort(
      (a, b) =>
        (a.km ?? Infinity) - (b.km ?? Infinity) || Number(b.f.lots > 0) - Number(a.f.lots > 0) || a.f.name.localeCompare(b.f.name),
    );
  }, [farmers, place]);

  return (
    <div className="mt-10">
      <NearMe id="farmers-near" />
      <div className="mt-8 flex flex-wrap items-baseline justify-between gap-3 border-b-2 border-ink pb-3">
        <h2 className="text-2xl font-bold [font-stretch:110%]" aria-live="polite">
          {place ? t("listNear", { count: rows.length }) : t("listAll", { count: rows.length })}
        </h2>
        {farmers.some((f) => f.sample) ? <SampleTag className="text-ink-soft" /> : null}
      </div>
      {rows.length === 0 ? (
        <EmptyState className="mt-6" title={t("none")} />
      ) : (
        <ol className="divide-y-2 divide-ink border-b-2 border-ink">
          {rows.map(({ f, km }) => (
            <li key={f.id} className="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-1 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <h3 className="text-2xl font-bold [font-stretch:110%]">
                  <Link href={`/farmers/${f.id}`} className="hover:underline">{f.name}</Link>
                </h3>
                <p className="text-lg">
                  {[f.village, f.mandal, f.district, f.state].filter(Boolean).join(", ")}
                  {f.verified ? <Verified className="ml-3 align-middle" /> : null}
                </p>
                <p className="mt-1 text-lg text-ink-soft">{f.cropNames.join(", ")}</p>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 sm:justify-end sm:text-right">
                <span className="flex flex-col">
                  <Distance km={km} className="rate text-3xl text-enamel" />
                  {place && km === undefined ? <span className="text-base text-ink-soft">{t("unknown")}</span> : null}
                  <span className="text-lg font-semibold">{f.lots ? t("lots", { count: f.lots }) : t("noLots")}</span>
                </span>
                <Link href={`/farmers/${f.id}`} className="grid h-12 place-items-center border-2 border-ink px-4 text-lg font-bold">
                  {t("visit")}
                </Link>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
