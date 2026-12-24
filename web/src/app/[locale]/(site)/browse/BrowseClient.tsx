"use client";

import { useMemo, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { approxKg, daysBetween, pick } from "@/lib/api/format";
import { filterListings } from "@/lib/api/filter";
import type { Category, Crop, ListingWithFarmer } from "@/lib/types";
import { categories } from "@/lib/types";
import { Shelf, chunk } from "@/components/Shelf";
import { RateBoard } from "@/components/RateBoard";
import { EmptyState } from "@/components/states";
import { SampleTag } from "@/components/SampleTag";
import { Select } from "@/components/form";
import { NearMe } from "@/components/NearMe";
import { farmerDistance, usePlace } from "@/lib/near";

const KG_STEPS = [10, 100, 500, 1000];
const PRICE_STEPS = [50, 100, 500, 1000];
const FRESH_STEPS = [3, 7, 30];

export function BrowseClient({
  all,
  districts,
  crops,
}: {
  all: ListingWithFarmer[];
  districts: string[];
  crops: Crop[];
}) {
  const t = useTranslations("browse");
  const c = useTranslations("common");
  const locale = useLocale();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  const query = {
    q: params.get("q") ?? undefined,
    category: (params.get("category") as Category) || undefined,
    crop: params.get("crop") ?? undefined,
    district: params.get("district") ?? undefined,
    minKg: Number(params.get("minKg")) || undefined,
    maxPrice: Number(params.get("maxPrice")) || undefined,
    freshDays: Number(params.get("fresh")) || undefined,
  };
  const view = params.get("view") === "board" ? "board" : "shelves";
  const place = usePlace();
  // Once the buyer has said where they are, nearest comes first unless they picked another order.
  const sort = params.get("sort") ?? (place ? "near" : "fresh");

  const distances = useMemo(() => {
    const out: Record<string, number> = {};
    for (const l of all) {
      const km = farmerDistance(place, l.farmer);
      if (km !== undefined) out[l.farmer.id] = km;
    }
    return out;
  }, [all, place]);

  const results = useMemo(() => {
    const r = filterListings(all, query);
    if (sort === "near" && place) {
      // Farmers whose location isn't known yet go last.
      return [...r].sort((a, b) => (distances[a.farmer.id] ?? Infinity) - (distances[b.farmer.id] ?? Infinity));
    }
    if (sort === "priceLow") return [...r].sort((a, b) => a.price - b.price);
    if (sort === "qty") return [...r].sort((a, b) => approxKg(b) - approxKg(a));
    return [...r].sort((a, b) => daysBetween(a.harvestedOn) - daysBetween(b.harvestedOn));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, params, sort, distances]);

  function update(key: string, value?: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  }

  const activeCount = ["category", "crop", "district", "minKg", "maxPrice", "fresh", "q"].filter((k) => params.get(k)).length;
  const cropName = query.crop ? crops.find((x) => x.key === query.crop) : undefined;

  return (
    <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[18rem_minmax(0,1fr)]">
      {/* Filter rail */}
      <div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="filters"
          onClick={() => setOpen((o) => !o)}
          className="mb-4 h-12 w-full border-2 border-ink px-4 text-left font-semibold lg:hidden"
        >
          {open ? t("hideFilters") : t("showFilters")} {activeCount ? `(${activeCount})` : ""}
        </button>
        <form
          id="filters"
          role="search"
          aria-label={t("filters")}
          className={`${open ? "block" : "hidden"} space-y-6 lg:block`}
          onSubmit={(e) => {
            e.preventDefault();
            update("q", (new FormData(e.currentTarget).get("q") as string) || undefined);
          }}
        >
          <div>
            <label htmlFor="bq" className="block text-lg font-semibold">{c("searchLabel")}</label>
            <div className="mt-2 flex border-2 border-ink">
              <input id="bq" name="q" type="search" defaultValue={query.q} placeholder={c("searchPlaceholder")} className="h-12 min-w-0 flex-1 bg-limewash px-3 text-lg" />
              <button type="submit" className="h-12 bg-turmeric px-4 font-bold text-ink">{c("search")}</button>
            </div>
          </div>

          <fieldset>
            <legend className="text-lg font-semibold">{t("category")}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {(["all", ...categories] as const).map((k) => {
                const on = k === "all" ? !query.category : query.category === k;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={on}
                    onClick={() => update("category", k === "all" ? undefined : k)}
                    className="h-12 border-2 border-ink px-3 font-semibold aria-pressed:bg-ink aria-pressed:text-limewash"
                  >
                    {c(`category.${k}`)}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <FilterSelect id="f-district" label={t("district")} value={query.district ?? ""} onChange={(v) => update("district", v)}>
            <option value="">{t("anyDistrict")}</option>
            {districts.map((d) => <option key={d} value={d}>{d}</option>)}
          </FilterSelect>
          <FilterSelect id="f-qty" label={t("quantity")} value={String(query.minKg ?? "")} onChange={(v) => update("minKg", v)}>
            <option value="">{t("anyQty")}</option>
            {KG_STEPS.map((k) => <option key={k} value={k}>{t("atLeast", { qty: c("qty.kg", { count: k }) })}</option>)}
          </FilterSelect>
          <FilterSelect id="f-price" label={t("price")} value={String(query.maxPrice ?? "")} onChange={(v) => update("maxPrice", v)}>
            <option value="">{t("anyPrice")}</option>
            {PRICE_STEPS.map((p) => <option key={p} value={p}>₹{p}</option>)}
          </FilterSelect>
          <FilterSelect id="f-fresh" label={t("fresh")} value={String(query.freshDays ?? "")} onChange={(v) => update("fresh", v)}>
            <option value="">{t("anyTime")}</option>
            {FRESH_STEPS.map((d) => <option key={d} value={d}>{t("days", { count: d })}</option>)}
          </FilterSelect>

          {activeCount ? (
            <button type="button" onClick={() => startTransition(() => router.replace(`${pathname}?view=${view}`))} className="h-12 font-semibold underline underline-offset-4">
              {t("clear")}
            </button>
          ) : null}
        </form>
      </div>

      {/* Results */}
      <div>
        <div className="mb-6">
          <NearMe id="browse-near" />
        </div>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b-2 border-ink pb-4">
          <p className="text-xl font-bold" aria-live="polite">
            {t("results", { count: results.length })}
            {cropName ? <span className="font-normal">: {pick(cropName.name, locale)}</span> : null}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {results.some((l) => l.sample) ? <SampleTag className="text-ink-soft" /> : null}
            <label className="flex items-center gap-2 font-semibold">
              {t("sort")}
              <select value={sort} onChange={(e) => update("sort", e.target.value)} className="h-12 border-2 border-ink bg-limewash px-2">
                {(place ? (["near", "fresh", "priceLow", "qty"] as const) : (["fresh", "priceLow", "qty"] as const)).map((s) => (
                  <option key={s} value={s}>{t(`sorts.${s}`)}</option>
                ))}
              </select>
            </label>
            <div role="group" aria-label={t("view")} className="flex">
              {(["shelves", "board"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => update("view", v === "shelves" ? undefined : v)}
                  className="h-12 border-2 border-ink px-3 font-semibold not-first:-ml-0.5 aria-pressed:bg-ink aria-pressed:text-limewash"
                >
                  {t(v === "shelves" ? "viewShelves" : "viewBoard")}
                </button>
              ))}
            </div>
          </div>
        </div>

        {results.length === 0 ? (
          <EmptyState
            title={t("emptyTitle")}
            body={t("emptyBody")}
            action={
              <Link href="/bulk" className="inline-grid h-14 place-items-center bg-turmeric px-6 text-lg font-bold text-ink">
                {t("emptyCta")}
              </Link>
            }
          />
        ) : view === "board" ? (
          <RateBoard id="browse-board" title={t("viewBoard")} items={results} />
        ) : (
          <div className="space-y-10">
            {chunk(results, 3).map((row, i) => (
              <Shelf key={i} items={row} distances={place ? distances : undefined} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function FilterSelect({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v?: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-lg font-semibold">{label}</label>
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value || undefined)} className="mt-2 !h-12">
        {children}
      </Select>
    </div>
  );
}
