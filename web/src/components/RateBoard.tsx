import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { pick } from "@/lib/api/format";
import type { ListingWithFarmer } from "@/lib/types";
import { Rate } from "./Rate";
import { SampleTag } from "./SampleTag";
import { useQtyLabel } from "./Qty";

/** The market rate board: enamel panel, turmeric condensed prices aligned right. */
export function RateBoard({
  items,
  title,
  subtitle,
  footer,
  id,
}: {
  items: ListingWithFarmer[];
  title: string;
  subtitle?: React.ReactNode;
  footer?: React.ReactNode;
  id: string;
}) {
  const locale = useLocale();
  const t = useTranslations("common");
  const qty = useQtyLabel();
  const others = (["en", "kn", "hi", "te"] as const).filter((l) => l !== locale);
  return (
    <section aria-labelledby={id} className="bg-enamel text-limewash">
      <div className="px-4 py-8 sm:px-8 lg:px-10">
        <div className="flex items-start justify-between gap-4 border-b-4 border-turmeric pb-4">
          <div>
            <h2 id={id} className="sign text-3xl sm:text-4xl">
              {title}
            </h2>
            {subtitle ? <p className="mt-1 text-lg">{subtitle}</p> : null}
          </div>
          {items.some((l) => l.sample) ? <SampleTag className="mt-1" /> : null}
        </div>
        <table className="w-full border-collapse">
          <caption className="sr-only">{title}</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">{t("searchLabel")}</th>
              <th scope="col">₹</th>
            </tr>
          </thead>
          <tbody>
            {items.map((l) => (
              <tr key={l.id} className="border-b border-limewash/25">
                <th scope="row" className="py-3 pr-3 text-left align-top font-normal">
                  <Link href={`/produce/${l.id}`} className="hover:underline">
                    <span className="block text-xl leading-tight font-bold">{pick(l.crop, locale)}</span>
                    <span className="block text-base">
                      {others
                        .filter((o) => l.crop[o])
                        .map((o, i) => (
                          <span key={o} lang={o}>
                            {i > 0 ? <span className="mx-2 text-limewash/60" aria-hidden="true">/</span> : null}
                            {l.crop[o]}
                          </span>
                        ))}
                    </span>
                    <span className="block text-base text-limewash/85">
                      {qty(l.quantity, l.unit)}, {l.farmer.district}
                    </span>
                  </Link>
                </th>
                <td className="py-3 text-right align-top">
                  <Rate
                    price={l.price}
                    unit={l.unit}
                    size="lg"
                    className="flex-col items-end gap-0 text-turmeric"
                    unitClassName="text-limewash"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {footer}
      </div>
    </section>
  );
}
