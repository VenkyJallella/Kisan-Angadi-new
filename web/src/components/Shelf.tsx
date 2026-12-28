import type { CSSProperties } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { approxKg, listingPhotos, pick } from "@/lib/api/format";
import type { ListingWithFarmer } from "@/lib/types";
import { PhotoSlot } from "./PhotoSlot";
import { Rate } from "./Rate";
import { Verified } from "./Verified";
import { useQtyLabel } from "./Qty";
import { Distance } from "./NearMe";

/**
 * One continuous shelf. Produce stands on a single ink plank; each lot's width
 * follows how much the farmer has (√kg), so 2 tonnes of onion takes more shelf
 * than 35 kg of chilli. Price tags hang below the plank, like shelf-edge labels.
 */
export function Shelf({
  items,
  headingLevel = 3,
  distances,
}: {
  items: ListingWithFarmer[];
  headingLevel?: 2 | 3;
  /** km from the buyer, by farmer id, when the buyer has shared where they are. */
  distances?: Record<string, number>;
}) {
  const t = useTranslations("common");
  const locale = useLocale();
  const qty = useQtyLabel();
  const weights = items.map((l) => Math.max(1, Math.round(Math.sqrt(approxKg(l)) / 4)));
  // A short shelf keeps room for more instead of stretching one lot across the page.
  const spare = items.length < 4 ? ((4 - items.length) * weights.reduce((a, b) => a + b, 0)) / items.length : 0;
  const cols = weights.map((w) => `minmax(10rem, ${w}fr)`).concat(spare ? [`minmax(0, ${spare}fr)`] : []).join(" ");
  const H = `h${headingLevel}` as "h2" | "h3";

  return (
    <div>
      <ul
        className="grid gap-y-5 sm:grid-rows-[auto_auto] sm:gap-x-4 sm:gap-y-0 sm:[grid-template-columns:var(--cols)]"
        style={{ "--cols": cols, "--end": items.length + 1 } as CSSProperties}
      >
        {items.map((l, i) => (
          <li
            key={l.id}
            style={{ "--col": i + 1 } as CSSProperties}
            className="grid min-w-0 grid-cols-[7.5rem_minmax(0,1fr)] sm:[grid-row:1/span_2] sm:[grid-column:var(--col)] sm:grid-cols-1 sm:grid-rows-subgrid"
          >
            <PhotoSlot
              hint={l.photoHint}
              src={listingPhotos(l)[0]}
              illustrative={!!l.photoCredit}
              alt={`${pick(l.crop, locale)}, ${l.farmer.name}`}
              className="h-32 border-b-[12px] border-ink sm:h-44 sm:border-b-0"
              compact
              hideLabelOnMobile
            />
            <div className="self-end border-l-2 border-ink pl-3 sm:mt-3 sm:self-auto sm:pt-4">
              <H className="text-lg leading-tight font-bold">
                <Link href={`/produce/${l.id}`} className="hover:underline">
                  {pick(l.crop, locale)}
                </Link>
              </H>
              <p className="text-base text-ink-soft">
                {t("from", { qty: qty(l.quantity, l.unit), place: l.farmer.district })}
              </p>
              <Distance km={distances?.[l.farmer.id]} className="block text-base font-semibold text-enamel" />
              <Rate price={l.price} unit={l.unit} size="sm" className="mt-1" />
              {l.farmer.verified ? (
                <span className="mt-1 block">
                  <Verified />
                </span>
              ) : null}
            </div>
          </li>
        ))}
        {/* the plank: one piece under every lot on wide screens, and no longer than the lots */}
        <li aria-hidden="true" className="hidden h-3 self-start bg-ink sm:block sm:[grid-row:2] sm:[grid-column:1/var(--end)]" />
      </ul>
    </div>
  );
}

/** Splits lots into shelves of `size`. */
export function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}
