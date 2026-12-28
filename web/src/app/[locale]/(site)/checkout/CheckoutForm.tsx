"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatRupees, pick } from "@/lib/api/format";
import { ApiError, OfflineError, confirmPayment, placeOrder, type CheckoutDetails, type CheckoutStart } from "@/lib/api/client";
import { pay } from "@/lib/razorpay";
import { invalidate } from "@/lib/api/store";
import type { ListingWithFarmer, Order } from "@/lib/types";
import { useCart } from "@/components/cart/CartProvider";
import { useResolvedCart } from "../cart/CartView";
import { Field, PHONE_RE, TextArea, TextInput, describedBy } from "@/components/form";
import { EmptyState, ErrorNote, ShelfSkeleton, SuccessPanel } from "@/components/states";
import { useHydrated } from "@/lib/api/useHydrated";
import { useQtyLabel } from "@/components/Qty";

export function CheckoutForm({ all }: { all: ListingWithFarmer[] }) {
  const t = useTranslations("checkout");
  const cartT = useTranslations("cart");
  const c = useTranslations("common");
  const locale = useLocale();
  const hydrated = useHydrated();
  const qty = useQtyLabel();
  const { lines, clear } = useCart();
  const { resolved, delivery, total, hasErrors } = useResolvedCart(all);
  const [v, setV] = useState<CheckoutDetails>({ name: "", phone: "", email: "", delivery: "doorstep", address: "" });
  const [err, setErr] = useState<Record<string, string>>({});
  const [state, setState] = useState<
    "idle" | "placing" | "paying" | "unpaid" | "payFailed" | "unverified" | "refunded" | "failed" | "offline" | "changed" | "down" | "paymentsOff"
  >("idle");
  const [placed, setPlaced] = useState<Order | null>(null);
  // An order waiting for payment: the stock is held, so paying again reuses it instead of ordering twice.
  const [pending, setPending] = useState<CheckoutStart | null>(null);
  const [payError, setPayError] = useState("");

  if (!hydrated) return <div className="mt-8"><ShelfSkeleton rows={1} label={c("loading")} /></div>;

  if (placed) {
    return (
      <div className="mt-8 max-w-3xl">
        <SuccessPanel
          title={t("successTitle")}
          body={`${t("successBody", { id: placed.id, total: formatRupees(placed.paidAmount, locale) })}${placed.buyerEmail ? ` ${t("receiptSent", { email: placed.buyerEmail })}` : ""}`}
        >
          <Link href={`/orders/track?id=${placed.id}`} className="grid h-14 place-items-center bg-turmeric px-6 text-lg font-bold text-ink">{t("track")}</Link>
          <Link href="/browse" className="grid h-14 place-items-center border-2 border-ink px-6 text-lg font-bold">{t("keepShopping")}</Link>
        </SuccessPanel>
      </div>
    );
  }

  if (pending && state !== "paying") {
    return (
      <div className="mt-8 max-w-3xl space-y-4">
        <h2 className="text-3xl font-bold [font-stretch:110%]">
          {state === "refunded" ? t("refundedTitle") : state === "unverified" ? t("unverifiedTitle") : t("unpaidTitle")}
        </h2>
        <p className="measure text-lg">
          {state === "refunded"
            ? t("refundedBody", { id: pending.order.id })
            : state === "unverified"
              ? t("unverifiedBody", { id: pending.order.id })
              : t("unpaidBody", { id: pending.order.id })}
        </p>
        {state === "payFailed" ? <ErrorNote>{payError ? t("payFailedWith", { reason: payError }) : t("payFailed")}</ErrorNote> : null}
        {state === "down" ? <ErrorNote>{c("apiDown")}</ErrorNote> : null}
        {state === "offline" ? <ErrorNote>{c("offlineAction")}</ErrorNote> : null}
        <div className="flex flex-wrap gap-3">
          {state === "refunded" ? (
            <button type="button" onClick={() => { setPending(null); setState("idle"); }} className="h-14 bg-turmeric px-6 text-lg font-bold text-ink">
              {t("orderAgain")}
            </button>
          ) : state === "unverified" ? null : (
            <button type="button" onClick={() => startPayment(pending)} className="h-14 bg-turmeric px-6 text-lg font-bold text-ink">
              {t("payNow", { total: formatRupees(pending.amount / 100, locale) })}
            </button>
          )}
          <Link href={`/orders/track?id=${pending.order.id}`} className="grid h-14 place-items-center border-2 border-ink px-6 text-lg font-bold">{t("track")}</Link>
        </div>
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
    if (v.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) errs.email = t("emailInvalid");
    if (!v.address.trim()) errs.address = t("required");
    setErr(errs);
    const first = Object.keys(errs)[0];
    if (first) return document.getElementById(`co-${first}`)?.focus();
    setState("placing");
    let start: CheckoutStart;
    try {
      start = await placeOrder(lines, v);
    } catch (x) {
      if (x instanceof ApiError && x.status === 409) {
        invalidate("listings");
        setState("changed");
      } else if (x instanceof ApiError && x.code === "payments_off") setState("paymentsOff");
      else if (x instanceof ApiError && (x.code === "unreachable" || x.status >= 500)) setState("down");
      else setState(x instanceof OfflineError ? "offline" : "failed");
      return;
    }
    setPending(start);
    await startPayment(start);
  }

  async function startPayment(start: CheckoutStart) {
    setState("paying");
    let result;
    try {
      result = await pay(start, { name: v.name, phone: v.phone });
    } catch {
      setState("down"); // Razorpay's script didn't load
      return;
    }
    if (!result.ok) {
      setPayError(result.message ?? "");
      setState(result.reason === "failed" ? "payFailed" : "unpaid");
      window.scrollTo({ top: 0 });
      return;
    }
    try {
      const order = await confirmPayment(start.order.id, result.proof);
      if (order.paymentStatus === "paid") {
        clear();
        setPending(null);
        setPlaced(order);
      } else {
        // Paid after the hold ran out: the server refunded it. Never show this as a success.
        setState(order.paymentStatus === "refunded" || order.paymentStatus === "partially_refunded" ? "refunded" : "unverified");
      }
    } catch (x) {
      // Money may have moved. The webhook or the 30-minute check will still match it, or refund it.
      setState(x instanceof ApiError && x.code === "underpaid" ? "refunded" : "unverified");
    }
    window.scrollTo({ top: 0 });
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
          <Field id="co-email" label={t("email")} hint={t("emailHint")} error={err.email}>
            <TextInput id="co-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={v.email ?? ""} invalid={!!err.email} aria-describedby={describedBy("co-email", { hint: true, error: !!err.email })} onChange={(e) => setV({ ...v, email: e.target.value })} />
          </Field>
        </fieldset>

        <fieldset className="space-y-3">
          <H n={2}>{t("deliveryTitle")}</H>
          <p className="measure text-lg">{t("doorstep", { fee: formatRupees(delivery, locale) })}</p>
          <div className="pt-3">
            <Field id="co-address" label={t("address")} error={err.address}>
              <TextArea id="co-address" autoComplete="street-address" value={v.address} aria-invalid={!!err.address || undefined} aria-describedby={describedBy("co-address", { error: !!err.address })} onChange={(e) => setV({ ...v, address: e.target.value })} />
            </Field>
          </div>
        </fieldset>

        <section className="space-y-3" aria-labelledby="co-pay">
          <h2 id="co-pay" className="mb-4 flex items-baseline gap-3 text-2xl font-bold [font-stretch:110%]">
            <span className="rate text-4xl text-enamel">3</span>
            {t("paymentTitle")}
          </h2>
          <p className="measure text-lg">{t("payWith")}</p>
        </section>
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
          <div className="flex justify-between gap-4 border-b border-rule px-5 py-3 text-lg">
            <span>{cartT("delivery")}</span>
            <span className="rate text-2xl">₹{formatRupees(delivery, locale)}</span>
          </div>
          <div className="flex items-baseline justify-between px-5 py-4">
            <span className="text-lg font-bold">{cartT("total")}</span>
            <span className="rate text-4xl text-enamel">₹{formatRupees(total, locale)}</span>
          </div>
          <div className="px-5 pb-5">
            {state === "failed" ? <ErrorNote>{t("failed")}</ErrorNote> : null}
            {state === "offline" ? <ErrorNote>{c("offlineAction")}</ErrorNote> : null}
            {state === "changed" ? <ErrorNote>{t("changed")}</ErrorNote> : null}
            {state === "down" ? <ErrorNote>{c("apiDown")}</ErrorNote> : null}
            {state === "paymentsOff" ? <ErrorNote>{t("paymentsOff")}</ErrorNote> : null}
            <button type="submit" disabled={state === "placing" || state === "paying"} className="mt-3 h-14 w-full bg-turmeric px-6 text-lg font-bold text-ink disabled:opacity-70">
              {state === "placing" || state === "paying" ? t("placing") : t("payNow", { total: formatRupees(total, locale) })}
            </button>
            <p className="mt-2 text-base text-ink-soft">{t("payNote")}</p>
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
