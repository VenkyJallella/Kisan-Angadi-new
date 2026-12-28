"use client";

import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { formatDate, formatRupees, lineCropName } from "@/lib/api/format";
import { farmerOrders, farmerPayouts } from "@/lib/api/client";
import { useResource } from "@/lib/api/store";
import { useQtyLabel } from "@/components/Qty";
import { EmptyState, ErrorNote } from "@/components/states";
import { useFarmer } from "@/components/farmer/FarmerGate";
import { useErrorText } from "@/components/useErrorText";

export function FarmerOrders() {
  const farmer = useFarmer();
  const errorText = useErrorText();
  const ordersR = useResource("farmer:orders", farmerOrders);
  const payoutsR = useResource("farmer:payouts", farmerPayouts);
  const t = useTranslations("farmer.orders");
  const c = useTranslations("common");
  const locale = useLocale();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const qty = useQtyLabel();
  const tab = params.get("tab") === "money" ? "money" : "orders";

  if (ordersR.loading || payoutsR.loading) return <div className="h-[60vh]" aria-busy="true" />;

  const orders = ordersR.data ?? [];
  const payouts = payoutsR.data ?? [];
  const loadError = ordersR.error ?? payoutsR.error;

  return (
    <div>
      <h1 className="text-2xl font-bold [font-stretch:105%] sm:text-3xl">{t("title")}</h1>
      {loadError ? <ErrorNote>{errorText(loadError)}</ErrorNote> : null}
      <div role="tablist" aria-label={t("title")} className="mt-5 grid grid-cols-2 border border-rule bg-white p-1 sm:max-w-md">
        {(["orders", "money"] as const).map((k) => (
          <button
            key={k}
            role="tab"
            id={`tab-${k}`}
            aria-selected={tab === k}
            aria-controls={`panel-${k}`}
            onClick={() => router.replace(`${pathname}${k === "money" ? "?tab=money" : ""}`)}
            className="h-12 text-farm font-bold text-ink-soft aria-selected:bg-enamel aria-selected:text-limewash"
          >
            {t(k === "orders" ? "tabOrders" : "tabMoney")}
          </button>
        ))}
      </div>

      {tab === "orders" ? (
        <div role="tabpanel" id="panel-orders" aria-labelledby="tab-orders" className="mt-5">
          {orders.length === 0 ? (
            <EmptyState title={t("empty")} />
          ) : (
            <ul className="divide-y divide-rule border border-rule bg-white">
              {orders.map((o) => (
                <li key={o.id} className="px-4 py-4 sm:px-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="stencil text-lg">{o.id}</span>
                    <span className="text-base text-ink-soft">{formatDate(o.placedAt, locale)}</span>
                  </div>
                  {o.lines.filter((l) => l.farmerId === farmer.id).map((l) => (
                    <p key={l.listingId} className={`mt-1 text-xl font-bold ${l.state === "declined" ? "text-ink-soft line-through" : ""}`}>
                      {lineCropName(l, locale)}, {qty(l.qty, l.unit)}
                      <span className="rate ml-2 text-2xl">₹{formatRupees(l.qty * l.price, locale)}</span>
                    </p>
                  ))}
                  <p className={`mt-2 inline-block px-2 py-0.5 text-base font-semibold ${o.status === "delivered" ? "bg-leaf text-limewash" : o.status === "cancelled" ? "bg-slot text-ink-soft" : "bg-turmeric text-ink"}`}>
                    {c(`status.${o.status}`)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div role="tabpanel" id="panel-money" aria-labelledby="tab-money" className="mt-5">
          {payouts.length === 0 ? (
            <EmptyState title={t("noPayments")} />
          ) : (
            <ul className="divide-y divide-rule border border-rule bg-white">
              {payouts.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-4 sm:px-5">
                  <div>
                    <p className={`text-xl font-bold ${p.status === "paid" ? "text-leaf" : ""}`}>
                      {p.status === "paid" ? t("paid", { date: formatDate(p.paidOn!, locale) }) : p.status === "processing" ? t("processing") : t("due")}
                    </p>
                    <p className="text-base text-ink-soft">
                      {t("forOrder", { id: p.orderId })}
                      {p.status !== "paid" ? `. ${t("dueOn", { date: formatDate(p.dueOn, locale) })}` : ""}
                    </p>
                  </div>
                  <span className="rate text-3xl">₹{formatRupees(p.amount, locale)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
