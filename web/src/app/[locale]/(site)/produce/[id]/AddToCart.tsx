"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatRupees } from "@/lib/api/format";
import type { Unit } from "@/lib/types";
import { useCart } from "@/components/cart/CartProvider";
import { useQtyLabel } from "@/components/Qty";
import { ErrorNote, SuccessPanel } from "@/components/states";

export function QtyStepper({
  id,
  value,
  onChange,
  step = 1,
  min = 0,
  labels,
  invalid,
  describedBy,
}: {
  id: string;
  value: number;
  onChange: (n: number) => void;
  step?: number;
  min?: number;
  labels: { decrease: string; increase: string; field: string };
  invalid?: boolean;
  describedBy?: string;
}) {
  return (
    <div className={`flex w-full max-w-[15rem] border-2 ${invalid ? "border-chilli" : "border-ink"}`}>
      <button type="button" aria-label={labels.decrease} onClick={() => onChange(Math.max(min, value - step))} className="h-12 w-12 shrink-0 bg-slot text-xl font-bold">
        −
      </button>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        aria-label={labels.field}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        value={Number.isFinite(value) ? value : ""}
        onChange={(e) => onChange(Number(e.target.value))}
        className="rate h-12 min-w-0 flex-1 bg-limewash text-center text-2xl [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button type="button" aria-label={labels.increase} onClick={() => onChange(value + step)} className="h-12 w-12 shrink-0 bg-slot text-xl font-bold">
        +
      </button>
    </div>
  );
}

export function AddToCart({ listingId, unit, price, min, max }: { listingId: string; unit: Unit; price: number; min: number; max: number }) {
  const t = useTranslations("product");
  const c = useTranslations("common");
  const locale = useLocale();
  const qtyLabel = useQtyLabel();
  const { add } = useCart();
  const [qty, setQty] = useState(min);
  const [added, setAdded] = useState(false);
  const step = unit === "kg" && min >= 5 ? 5 : 1;

  const error = qty < min ? t("belowMin", { qty: qtyLabel(min, unit) }) : qty > max ? t("aboveStock", { qty: qtyLabel(max, unit) }) : "";

  if (added) {
    return (
      <SuccessPanel title={t("added")} body={qtyLabel(qty, unit)}>
        <Link href="/cart" className="grid h-14 place-items-center bg-turmeric px-6 text-lg font-bold text-ink">
          {t("goCart")}
        </Link>
        <button type="button" onClick={() => setAdded(false)} className="h-14 border-2 border-ink px-5 text-lg font-bold">
          {t("add")}
        </button>
      </SuccessPanel>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (error) return document.getElementById("buy-qty")?.focus();
        add(listingId, qty);
        setAdded(true);
      }}
    >
      <label htmlFor="buy-qty" className="block text-base font-semibold">{t("quantity")} ({c(`unitName.${unit}`)})</label>
      <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-3">
        <QtyStepper
          id="buy-qty"
          value={qty}
          onChange={setQty}
          step={step}
          labels={{ decrease: t("decrease"), increase: t("increase"), field: t("quantity") }}
          invalid={!!error}
          describedBy={error ? "buy-qty-error" : undefined}
        />
        <p className="text-base">
          {t("total")}: <span className="rate text-2xl">₹{formatRupees(Math.max(0, qty) * price, locale)}</span>
        </p>
      </div>
      {error ? <ErrorNote id="buy-qty-error">{error}</ErrorNote> : null}
      <button type="submit" className="mt-5 h-12 w-full bg-turmeric px-8 text-base font-bold text-ink sm:w-auto">
        {t("add")}
      </button>
    </form>
  );
}
