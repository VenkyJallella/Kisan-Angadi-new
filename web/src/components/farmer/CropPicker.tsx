"use client";

import { useLocale } from "next-intl";
import { pick } from "@/lib/api/format";
import type { Crop } from "@/lib/types";

const edge: Record<Crop["category"], string> = {
  // Chilli and leaf are reserved for errors and verification, so categories use the neutral palette.
  grains: "border-l-turmeric",
  vegetables: "border-l-enamel",
  fruit: "border-l-rule",
  spices: "border-l-ink-soft",
};

/**
 * Crop tiles: the crop's name in the farmer's language, large, with the English
 * name below for staff. Category shown by a coloured left edge, not icons.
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
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        {crops.map((c) => {
          const on = selected.includes(c.key);
          return (
            <label
              key={c.key}
              className={`flex min-h-20 cursor-pointer flex-col justify-center border-2 border-l-8 px-3 py-2 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-turmeric ${edge[c.category]} ${
                on ? "border-ink bg-ink text-limewash" : "border-ink bg-limewash text-ink"
              }`}
            >
              <input
                type={multiple ? "checkbox" : "radio"}
                name={name}
                checked={on}
                onChange={() => onToggle(c.key)}
                className="sr-only"
              />
              <span className="text-xl leading-tight font-bold">{pick(c.name, locale)}</span>
              {locale !== "en" ? <span className="text-base opacity-80">{c.name.en}</span> : null}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
