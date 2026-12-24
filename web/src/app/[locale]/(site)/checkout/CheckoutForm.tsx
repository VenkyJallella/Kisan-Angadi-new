"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatRupees, pick } from "@/lib/api/format";
import { ApiError, OfflineError, placeOrder, type CheckoutDetails } from "@/lib/api/client";
import { invalidate } from "@/lib/api/store";
import type { ListingWithFarmer, Order } from "@/lib/types";
import { useCart } from "@/components/cart/CartProvider";
import { useResolvedCart } from "../cart/CartView";
import { Choice, Field, PHONE_RE, Select, TextArea, TextInput, describedBy } from "@/components/form";
import { EmptyState, ErrorNote, ShelfSkeleton, SuccessPanel } from "@/components/states";
import { useHydrated } from "@/lib/api/useHydrated";
import { useQtyLabel } from "@/components/Qty";

export function CheckoutForm({ all, centres }: { all: ListingWithFarmer[]; centres: string[] }) {
  const t = useTranslations("checkout");
  const cartT = useTranslations("cart");
  const c = useTranslations("common");
  const locale = useLocale();
  const hydrated = useHydrated();
  const qty = useQtyLabel();
  const { lines, clear } = useCart();
  const { resolved, subtotal, hasErrors } = useResolvedCart(all);
  const [v, setV] = useState<CheckoutDetails>({ name: "", phone: "", delivery: "doorstep", address: "", payment: "upi" });
  const [centre, setCentre] = useState(centres[0] ?? "");
  const [err, setErr] = useState<Record<string, string>>({});
  const [state, setState] = useState<"idle" | "placing" | "failed" | "offline" | "changed" | "down">("idle");
  const [placed, setPlaced] = useState<Order | null>(null);

  if (!hydrated) return <div className="mt-8"><ShelfSkeleton rows={1} label={c("loading")} /></div>;

  if (placed) {
    return (
      <div className="mt-8 max-w-3xl">
        <SuccessPanel title={t("successTitle")} body={t("successBody", { id: placed.id })}>
          <Link href={`/orders/track?id=${placed.id}`} className="grid h-14 place-items-center bg-turmeric px-6 text-lg font-bold text-ink">{t("track")}</Link>
          <Link href="/browse" className="grid h-14 place-items-center border-2 border-ink px-6 text-lg font-bold">{t("keepShopping")}</Link>
        </SuccessPanel>
      </div>
    );
  }

  if (!lines.length || hasErrors) {
    return (
      <EmptyState
        className="mt-8"
        title={lines.length ? t("fixCart") : cartT("emptyTitle")}
        action={<Link href={lines.length ? "/cart" : "/browse"} className="inline-grid h-14 place-items-center bg-turmeric px-6 text-lg font-bold text-ink">{lines.length ? t("backToCart") : cartT("emptyCta")}</Link>}
      />
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!v.name.trim()) errs.name = t("required");
    if (!PHONE_RE.test(v.phone)) errs.phone = t("phoneInvalid");
    if (v.delivery === "doorstep" && !v.address.trim()) errs.address = t("required");
    setErr(errs);
    const first = Object.keys(errs)[0];
    if (first) return document.getElementById(`co-${first}`)?.focus();
    setState("placing");
    try {
      const order = await placeOrder(lines, { ...v, address: v.delivery === "pickup" ? centre : v.address });
      clear();
      setPlaced(order);
      window.scrollTo({ top: 0 });
    } catch (x) {
      if (x instanceof ApiError && x.status === 409) {
        invalidate("listings");
        setState("changed");
      } else if (x instanceof ApiError && x.code === "unreachable") setState("down");
      else setState(x instanceof OfflineError ? "offline" : "failed");
    }
  }

  return (
    <form noValidate onSubmit={submit} className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-12">
      <div className="space-y-10 lg:col-span-7">
        <fieldset className="space-y-5">
          <H n={1}>{t("contact")}</H>
          <Field id="co-name" label={t("name")} error={err.name}>
            <TextInput id="co-name" autoComplete="name" value={v.name} invalid={!!err.name} aria-describedby={describedBy("co-name", { error: !!err.name })} onChange={(e) => setV({ ...v, name: e.target.value })} />
          </Field>
          <Field id="co-phone" label={t("phone")} error={err.phone}>
            <TextInput id="co-phone" type="tel" inputMode="numeric" maxLength={10} autoComplete="tel-national" value={v.phone} invalid={!!err.phone} aria-describedby={describedBy("co-phone", { error: !!err.phone })} onChange={(e) => setV({ ...v, phone: e.target.value })} />
          </Field>
        </fieldset>

        <fieldset className="space-y-3">
          <H n={2}>{t("deliveryTitle")}</H>
          <Choice name="delivery" value="doorstep" checked={v.delivery === "doorstep"} onChange={() => setV({ ...v, delivery: "doorstep" })}>
            <span className="flex flex-wrap justify-between gap-2"><span>{t("doorstep")}</span><span className="font-semibold">{t("doorstepFee")}</span></span>
          </Choice>
          <Choice name="delivery" value="pickup" checked={v.delivery === "pickup"} onChange={() => setV({ ...v, delivery: "pickup" })}>
            <span className="flex flex-wrap justify-between gap-2"><span>{t("pickup")}</span><span className="font-semibold">{t("pickupFee")}</span></span>
          </Choice>
          <div className="pt-3">
            {v.delivery === "doorstep" ? (
              <Field id="co-address" label={t("address")} error={err.address}>
                <TextArea id="co-address" autoComplete="street-address" value={v.address} aria-invalid={!!err.address || undefined} aria-describedby={describedBy("co-address", { error: !!err.address })} onChange={(e) => setV({ ...v, address: e.target.value })} />
              </Field>
            ) : (
              <Field id="co-centre" label={t("centre")}>
                <Select id="co-centre" value={centre} onChange={(e) => setCentre(e.target.value)}>
                  {centres.map((x) => <option key={x}>{x}</option>)}
                </Select>
              </Field>
            )}
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <H n={3}>{t("paymentTitle")}</H>
          <p className="border-l-4 border-ink bg-slot px-3 py-2 text-base font-semibold">{t("mockPayment")}</p>
          {(["upi", "card", "cod"] as const).map((m) => (
            <Choice key={m} name="payment" value={m} checked={v.payment === m} onChange={() => setV({ ...v, payment: m })}>
              {t(m)}
            </Choice>
          ))}
        </fieldset>
      </div>

      <aside className="lg:col-span-5">
        <div className="border-2 border-ink lg:sticky lg:top-6">
          <h2 className="border-b-2 border-ink px-5 py-3 text-xl font-bold">{t("summary")}</h2>
          <ul className="px-5">
            {resolved.map((r) =>
              r.l ? (
                <li key={r.listingId} className="flex justify-between gap-4 border-b border-rule py-3 text-lg">
                  <span>
                    <span className="block font-semibold">{pick(r.l.crop, locale)}</span>
                    <span className="text-base text-ink-soft">{qty(r.qty, r.l.unit)}, {r.l.farmer.name}</span>
                  </span>
                  <span className="rate text-2xl">₹{formatRupees(r.l.price * r.qty, locale)}</span>
                </li>
              ) : null,
            )}
          </ul>
          <div className="flex items-baseline justify-between px-5 py-4">
            <span className="text-lg font-bold">{cartT("total")}</span>
            <span className="rate text-5xl text-enamel">₹{formatRupees(subtotal, locale)}</span>
          </div>
          <div className="px-5 pb-5">
            {state === "failed" ? <ErrorNote>{t("failed")}</ErrorNote> : null}
            {state === "offline" ? <ErrorNote>{c("offlineAction")}</ErrorNote> : null}
            {state === "changed" ? <ErrorNote>{t("changed")}</ErrorNote> : null}
            {state === "down" ? <ErrorNote>{c("apiDown")}</ErrorNote> : null}
            <button type="submit" disabled={state === "placing"} className="mt-3 h-14 w-full bg-turmeric px-6 text-lg font-bold text-ink disabled:opacity-70">
              {state === "placing" ? t("placing") : t("place", { total: formatRupees(subtotal, locale) })}
            </button>
          </div>
        </div>
      </aside>
    </form>
  );
}

function H({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <legend className="mb-4 flex items-baseline gap-3 text-2xl font-bold [font-stretch:110%]">
      <span className="rate text-4xl text-enamel">{n}</span>
      {children}
    </legend>
  );
}
