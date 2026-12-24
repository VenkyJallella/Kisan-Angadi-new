"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { pick } from "@/lib/api/format";
import type { Category, Crop } from "@/lib/types";
import { categories } from "@/lib/types";
import { EmptyState } from "@/components/states";

/**
 * Crops down the side, months across. Filled cells are harvest months.
 * Choosing a month lights its column in turmeric and lists what comes in.
 */
export function SeasonCalendar({
  crops,
  counts,
  startMonth,
}: {
  crops: Crop[];
  counts: Record<string, number>;
  startMonth: number;
}) {
  const t = useTranslations("season");
  const c = useTranslations("common");
  const locale = useLocale();
  const months = c.raw("months") as string[];
  const short = c.raw("monthsShort") as string[];
  const [month, setMonth] = useState(startMonth);
  const [cat, setCat] = useState<Category | "all">("all");

  const shown = crops.filter((cr) => cat === "all" || cr.category === cat);
  const inSeason = shown.filter((cr) => cr.harvestMonths.includes(month));

  return (
    <div className="mt-10">
      {/* Month picker */}
      <fieldset>
        <legend className="mb-3 text-lg font-semibold">{t("pick")}</legend>
        <div className="grid grid-cols-4 gap-1 sm:grid-cols-6 lg:grid-cols-12">
          {short.map((m, i) => {
            const n = i + 1;
            const on = n === month;
            return (
              <label
                key={m}
                className={`grid h-14 cursor-pointer place-items-center border-2 text-lg font-bold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink ${
                  on ? "border-ink bg-turmeric text-ink" : "border-ink bg-limewash hover:bg-slot"
                }`}
              >
                <input type="radio" name="month" className="sr-only" checked={on} onChange={() => setMonth(n)} />
                <span aria-hidden="true">{m}</span>
                <span className="sr-only">{months[i]}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={c("category.all")}>
        {(["all", ...categories] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={cat === k}
            onClick={() => setCat(k)}
            className="h-12 border-2 border-ink px-4 font-semibold aria-pressed:bg-ink aria-pressed:text-limewash"
          >
            {c(`category.${k}`)}
          </button>
        ))}
      </div>

      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-10 xl:grid-cols-12">
        {/* The calendar */}
        <div className="overflow-x-auto xl:col-span-8">
          <table className="w-full min-w-[46rem] border-collapse text-left">
            <caption className="sr-only">{t("title")}</caption>
            <thead>
              <tr>
                <th scope="col" className="w-44 py-2 pr-3 text-base font-semibold">{t("crop")}</th>
                {short.map((m, i) => (
                  <th
                    key={m}
                    scope="col"
                    className={`py-2 text-center text-base font-semibold ${i + 1 === month ? "bg-turmeric text-ink" : ""}`}
                  >
                    <abbr title={months[i]} className="no-underline">{m}</abbr>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((cr) => (
                <tr key={cr.key} className="border-t border-rule">
                  <th scope="row" className="py-2 pr-3 text-lg font-semibold">
                    {pick(cr.name, locale)}
                  </th>
                  {short.map((m, i) => {
                    const on = cr.harvestMonths.includes(i + 1);
                    const sel = i + 1 === month;
                    return (
                      <td key={m} className={`h-10 p-0.5 ${sel ? "bg-turmeric" : ""}`}>
                        <span
                          className={`block h-full ${on ? (sel ? "bg-ink" : "bg-enamel") : ""}`}
                          aria-label={on ? `${pick(cr.name, locale)}: ${months[i]}` : undefined}
                          role={on ? "img" : undefined}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* What comes in this month */}
        <section aria-live="polite" className="xl:col-span-4">
          <h2 className="sign text-3xl">{t("now", { month: months[month - 1] })}</h2>
          {inSeason.length === 0 ? (
            <EmptyState className="mt-6" title={t("none", { month: months[month - 1] })} />
          ) : (
            <ul className="mt-6 border-t-2 border-ink">
              {inSeason.map((cr) => (
                <li key={cr.key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b-2 border-ink py-4">
                  <span>
                    <span className="block text-xl font-bold">{pick(cr.name, locale)}</span>
                    <span className="text-base text-ink-soft">{t("available", { count: counts[cr.key] ?? 0 })}</span>
                  </span>
                  {counts[cr.key] ? (
                    <Link href={`/browse?crop=${cr.key}`} className="text-base font-semibold underline underline-offset-4">
                      {t("see", { crop: pick(cr.name, locale) })}
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
