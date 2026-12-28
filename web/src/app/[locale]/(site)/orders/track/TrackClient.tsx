"use client";

import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { formatDate, formatRupees, lineCropName } from "@/lib/api/format";
import { trackOrder } from "@/lib/api/client";
import { useResource } from "@/lib/api/store";
import { useHydrated } from "@/lib/api/useHydrated";
import { useErrorText } from "@/components/useErrorText";
import { orderSteps } from "@/lib/types";
import { useQtyLabel } from "@/components/Qty";
import { ErrorNote } from "@/components/states";
import { SampleTag } from "@/components/SampleTag";
import { Tick } from "@/components/Verified";

export function TrackClient() {
  const t = useTranslations("track");
  const c = useTranslations("common");
  const locale = useLocale();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const hydrated = useHydrated();
  const qty = useQtyLabel();
  const errorText = useErrorText();

  const id = (params.get("id") ?? "").trim();
  const found = useResource(hydrated && id ? `order:${id.toUpperCase()}` : null, () => trackOrder(id));
  const order = found.data ?? null;
  const missing = !!id && hydrated && !found.loading && !found.error && !order;
  const reached = order ? orderSteps.indexOf(order.status) : -1;
  const at = (s: string) => order?.history.find((h) => h.status === s)?.at;
  const total = order?.total ?? 0;

  return (
    <div className="mt-8">
      <form
        className="max-w-xl"
        onSubmit={(e) => {
          e.preventDefault();
          const v = (new FormData(e.currentTarget).get("id") as string).trim();
          router.replace(`${pathname}?id=${encodeURIComponent(v)}`);
        }}
      >
        <label htmlFor="track-id" className="block text-lg font-semibold">{t("label")}</label>
        <div className="mt-2 flex border-2 border-ink">
          <input id="track-id" name="id" defaultValue={id} placeholder={t("placeholder")} className="stencil h-14 min-w-0 flex-1 bg-limewash px-4 text-xl" aria-describedby={missing || found.error ? "track-error" : undefined} />
          <button type="submit" className="h-14 bg-turmeric px-5 text-lg font-bold text-ink">{t("find")}</button>
        </div>
        {missing ? <ErrorNote id="track-error">{t("notFound", { id })}</ErrorNote> : null}
        {found.error ? <ErrorNote id="track-error">{errorText(found.error)}</ErrorNote> : null}
        {found.loading ? <p className="mt-3 text-lg text-ink-soft" aria-live="polite">{c("loading")}</p> : null}
      </form>

      {order ? (
        <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-12">
          <section aria-labelledby="ord" className="lg:col-span-7">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 id="ord" className="stencil text-3xl text-enamel">{t("order", { id: order.id })}</h2>
              {order.sample ? <SampleTag className="text-ink-soft" /> : null}
            </div>
            <p className="mt-1 text-lg text-ink-soft">{t("placedOn", { date: formatDate(order.placedAt, locale, { hour: "numeric", minute: "2-digit" }) })}</p>
            {order.paymentStatus === "pending" ? <p className="mt-3 border-l-4 border-turmeric pl-3 text-lg font-semibold">{t("awaitingPayment")}</p> : null}
            {order.paymentStatus === "expired" ? <p className="mt-3 border-l-4 border-chilli pl-3 text-lg font-semibold">{t("notPaid")}</p> : null}
            {order.refunded > 0 ? <p className="mt-3 border-l-4 border-leaf pl-3 text-lg font-semibold">{t("refunded", { amount: formatRupees(order.refunded, locale) })}</p> : null}

            <ol className="mt-8">
              {orderSteps.map((s, i) => {
                const done = i <= reached;
                const current = i === reached;
                return (
                  <li key={s} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4" aria-current={current ? "step" : undefined}>
                    <div className="flex flex-col items-center">
                      <span className={`grid h-10 w-10 place-items-center border-4 ${done ? (s === "delivered" ? "border-leaf bg-leaf text-limewash" : "border-ink bg-ink text-turmeric") : "border-rule bg-limewash"}`}>
                        {done ? <Tick size={18} /> : null}
                      </span>
                      {i < orderSteps.length - 1 ? <span className={`w-1.5 flex-1 ${i < reached ? "bg-ink" : "bg-rule"}`} aria-hidden="true" /> : null}
                    </div>
                    <div className="pb-8">
                      <p className={`text-xl ${current ? "font-bold" : done ? "font-semibold" : "text-ink-soft"}`}>{c(`status.${s}`)}</p>
                      {at(s) ? <p className="text-base text-ink-soft">{formatDate(at(s)!, locale, { hour: "numeric", minute: "2-digit" })}</p> : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          <aside className="lg:col-span-5">
            <div className="border-2 border-ink">
              <h3 className="border-b-2 border-ink px-5 py-3 text-xl font-bold">{t("items")}</h3>
              <ul className="px-5">
                {order.lines.filter((l) => l.state !== "declined").map((l) => (
                  <li key={l.listingId} className="flex justify-between gap-4 border-b border-rule py-3 text-lg">
                    <span>
                      <span className="block font-semibold">{lineCropName(l, locale)}, {qty(l.qty, l.unit)}</span>
                      <span className="text-base text-ink-soft">{t("lineFrom", { name: l.farmerName })}</span>
                    </span>
                    <span className="rate text-2xl">₹{formatRupees(l.qty * l.price, locale)}</span>
                  </li>
                ))}
              </ul>
              {order.deliveryFee ? (
                <p className="flex justify-between gap-4 border-b border-rule px-5 py-3 text-lg">
                  <span>{c("deliveryCharge")}</span>
                  <span className="rate text-2xl">₹{formatRupees(order.deliveryFee, locale)}</span>
                </p>
              ) : null}
              {order.deliverTo ? (
                <p className="flex justify-between gap-4 px-5 py-4 text-lg font-bold">
                  <span>{t("deliverTo")}</span>
                  <span className="text-right font-normal">{order.deliverTo}</span>
                </p>
              ) : null}
              <p className="rate border-t-2 border-ink px-5 py-3 text-right text-4xl text-enamel">₹{formatRupees(total, locale)}</p>
            </div>
            <p className="mt-4 text-base text-ink-soft">{t("contact")}</p>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
