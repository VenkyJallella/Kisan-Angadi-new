"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useCart } from "./CartProvider";

export function CartLink({ className = "" }: { className?: string }) {
  const t = useTranslations("common");
  const { count } = useCart();
  return (
    <Link
      href="/cart"
      aria-label={t("cartCount", { count })}
      className={`grid h-12 grid-flow-col place-items-center gap-2 border-2 border-current px-3 font-semibold ${className}`}
    >
      <span>{t("cart")}</span>
      {count > 0 ? (
        <span className="rate grid h-7 min-w-7 place-items-center bg-turmeric px-1 text-xl text-ink" aria-hidden="true">
          {count}
        </span>
      ) : null}
    </Link>
  );
}
