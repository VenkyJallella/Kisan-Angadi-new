"use client";

import { useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { FarmInput } from "@/components/farmer/Wizard";
import { pick } from "@/lib/api/format";
import { categories, type Crop } from "@/lib/types";

/**
 * Crop tiles grouped by category: the crop's name in the farmer's language, large, with the
 * English name below for staff. A search box narrows the list, matching any language.
 */
export function CropPicker({
  crops,
  selected,
  onToggle,
  multiple,
  name,
  legend,
}: {
  crops: Crop[];
  selected: string[];
  onToggle: (key: string) => void;
  multiple: boolean;
  name: string;
  legend: string;
}) {
  const locale = useLocale();
  const c = useTranslations("common");
  const searchId = useId();
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const matches = (cr: Crop) => !needle || Object.values(cr.name).some((n) => n?.toLowerCase().includes(needle));
  const groups = categories
    .map((cat) => ({
      cat,
      items: crops
        .filter((cr) => cr.category === cat && matches(cr))
        .sort((a, b) => pick(a.name, locale).localeCompare(pick(b.name, locale), locale)),
    }))
    .filter((g) => g.items.length);

  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <label htmlFor={searchId} className="mb-2 block text-lg font-semibold">{c("cropSearch")}</label>
      <FarmInput id={searchId} type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      {groups.length === 0 ? (
        <p className="mt-4 text-lg" role="status">{c("cropNone", { q: q.trim() })}</p>
      ) : null}
      {groups.map(({ cat, items }) => (
        <section key={cat} className="mt-6" aria-labelledby={`${searchId}-${cat}`}>
          <h3 id={`${searchId}-${cat}`} className="mb-2 border-b border-rule pb-1 text-lg font-semibold text-ink-soft">
            {c(`category.${cat}`)}
          </h3>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            {items.map((cr) => {
              const on = selected.includes(cr.key);
              return (
                <label
                  key={cr.key}
                  className={`flex min-h-20 cursor-pointer flex-col justify-center border-2 px-3 py-2 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-turmeric ${
                    on ? "border-enamel bg-enamel text-limewash" : "border-ink-soft bg-white text-ink hover:border-enamel"
                  }`}
                >
                  <input
                    type={multiple ? "checkbox" : "radio"}
                    name={name}
                    checked={on}
                    onChange={() => onToggle(cr.key)}
                    className="sr-only"
                  />
                  <span className="text-xl leading-tight font-bold">{pick(cr.name, locale)}</span>
                  {locale !== "en" ? <span className="text-lg leading-tight opacity-80">{cr.name.en}</span> : null}
                </label>
              );
            })}
          </div>
        </section>
      ))}
    </fieldset>
  );
}
