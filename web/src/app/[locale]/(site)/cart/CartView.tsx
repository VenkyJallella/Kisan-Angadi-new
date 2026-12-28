"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatRupees, listingPhotos, pick } from "@/lib/api/format";
import type { CartLine, ListingWithFarmer } from "@/lib/types";
import { useCart } from "@/components/cart/CartProvider";
import { useQtyLabel } from "@/components/Qty";
import { PhotoSlot } from "@/components/PhotoSlot";
import { Rate } from "@/components/Rate";
import { EmptyState, ErrorNote, ShelfSkeleton } from "@/components/states";
import { QtyStepper } from "../produce/[id]/AddToCart";
import { useHydrated } from "@/lib/api/useHydrated";
import { deliveryFor, liveListings, useDeliveryMinFee } from "@/lib/api/client";
import { useResource } from "@/lib/api/store";

export type ResolvedLine = CartLine & { l?: ListingWithFarmer; error?: string };

/** Cart lines checked against stock and prices. Uses the live API when reachable, else the page's copy. */
export function useResolvedCart(initial: ListingWithFarmer[]) {
  const fresh = useResource("listings:live", liveListings);
  const all = fresh.data ?? initial;
  const { lines } = useCart();
  const p = useTranslations("product");
  const c = useTranslations("cart");
  const qty = useQtyLabel();
  const resolved: ResolvedLine[] = lines.map((line) => {
    const l = all.find((x) => x.id === line.listingId);
    let error: string | undefined;
    if (!l || l.status !== "live") error = c("unavailable");
    else if (line.qty < l.minOrder) error = p("belowMin", { qty: qty(l.minOrder, l.unit) });
    else if (line.qty > l.quantity) error = p("aboveStock", { qty: qty(l.quantity, l.unit) });
    return { ...line, l, error };
  });
  const subtotal = resolved.reduce((s, r) => s + (r.l ? r.l.price * r.qty : 0), 0);
  const minFee = useDeliveryMinFee();
  const delivery = deliveryFor(resolved.flatMap((r) => (r.l ? [{ rate: r.l.deliveryRate ?? 0, qty: r.qty }] : [])), minFee);
  return { resolved, subtotal, delivery, total: subtotal + delivery, hasErrors: resolved.some((r) => r.error) };
}

export function CartView({ all }: { all: ListingWithFarmer[] }) {
  const t = useTranslations("cart");
  const p = useTranslations("product");
  const c = useTranslations("common");
  const locale = useLocale();
  const hydrated = useHydrated();
  const { setQty, remove } = useCart();
  const { resolved, subtotal, delivery, total, hasErrors } = useResolvedCart(all);

  if (!hydrated) return <div className="mt-8"><ShelfSkeleton rows={1} label={c("loading")} /></div>;

  if (!resolved.length) {
    return (
      <EmptyState
        className="mt-8"
        title={t("emptyTitle")}
        body={t("emptyBody")}
        action={<Link href="/browse" className="inline-grid h-14 place-items-center bg-turmeric px-6 text-lg font-bold text-ink">{t("emptyCta")}</Link>}
      />
    );
  }

  // Group by farmer: each farmer packs their part separately.
  const groups = new Map<string, ResolvedLine[]>();
  for (const r of resolved) {
    const k = r.l?.farmerId ?? "unknown";
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }

  return (
    <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-12">
      <div className="space-y-10 lg:col-span-8">
        <p className="text-lg text-ink-soft">{t("separate")}</p>
        {[...groups.entries()].map(([fid, rows]) => {
          const f = rows[0].l?.farmer;
          return (
            <section key={fid} aria-label={f ? t("fromFarmer", { name: f.name, district: f.district }) : undefined}>
              {f ? (
                <h2 className="border-b-4 border-ink pb-2 text-xl font-bold">
                  {t("fromFarmer", { name: f.name, district: f.district })}
                </h2>
              ) : null}
              <ul>
                {rows.map((r) => (
                  <li key={r.listingId} className="grid grid-cols-[5rem_minmax(0,1fr)] gap-4 border-b-2 border-rule py-4 sm:grid-cols-[7rem_minmax(0,1fr)_auto]">
                    {r.l ? <PhotoSlot hint={r.l.photoHint} src={listingPhotos(r.l)[0]} illustrative={!!r.l.photoCredit} compact className="h-20 w-full sm:h-24" hideLabel /> : <div className="h-20 bg-slot" />}
                    <div className="min-w-0">
                      <p className="text-xl font-bold">
                        {r.l ? <Link href={`/produce/${r.l.id}`} className="hover:underline">{pick(r.l.crop, locale)}</Link> : r.listingId}
                      </p>
                      {r.l ? <Rate price={r.l.price} unit={r.l.unit} size="sm" /> : null}
                      <div className="mt-3 flex flex-wrap items-center gap-4">
                        {r.l ? (
                          <QtyStepper
                            id={`qty-${r.listingId}`}
                            value={r.qty}
                            onChange={(n) => setQty(r.listingId, n)}
                            min={0}
                            labels={{ decrease: p("decrease"), increase: p("increase"), field: `${p("quantity")}, ${pick(r.l.crop, locale)}` }}
                            invalid={!!r.error}
                            describedBy={r.error ? `err-${r.listingId}` : undefined}
                          />
                        ) : null}
                        <button type="button" onClick={() => remove(r.listingId)} className="h-12 px-2 font-semibold underline underline-offset-4">
                          {t("remove")}
                        </button>
                      </div>
                      {r.error ? <ErrorNote id={`err-${r.listingId}`}>{r.error}</ErrorNote> : null}
                    </div>
                    {r.l ? (
                      <p className="rate col-start-2 text-3xl sm:col-start-3 sm:text-right">₹{formatRupees(r.l.price * r.qty, locale)}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <aside className="lg:col-span-4">
        <div className="bg-enamel p-6 text-limewash lg:sticky lg:top-6">
          <dl className="space-y-3 text-lg">
            <div className="flex justify-between gap-4"><dt>{t("subtotal")}</dt><dd className="rate text-2xl">₹{formatRupees(subtotal, locale)}</dd></div>
            <div className="flex justify-between gap-4"><dt>{t("delivery")}</dt><dd className="rate text-2xl">₹{formatRupees(delivery, locale)}</dd></div>
            <div className="flex items-baseline justify-between gap-4 border-t-4 border-turmeric pt-3">
              <dt className="font-bold">{t("total")}</dt>
              <dd className="rate text-4xl text-turmeric">₹{formatRupees(total, locale)}</dd>
            </div>
          </dl>
          {hasErrors ? (
            <p aria-disabled="true" className="mt-6 grid h-14 place-items-center bg-limewash/30 text-lg font-bold">{t("checkout")}</p>
          ) : (
            <Link href="/checkout" className="mt-6 grid h-14 place-items-center bg-turmeric text-lg font-bold text-ink">
              {t("checkout")}
            </Link>
          )}
        </div>
      </aside>
    </div>
  );
}
