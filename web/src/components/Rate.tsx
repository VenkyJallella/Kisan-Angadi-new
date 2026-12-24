import { useLocale, useTranslations } from "next-intl";
import { formatRupees } from "@/lib/api/format";
import type { Unit } from "@/lib/types";

const sizes = {
  sm: "text-2xl",
  md: "text-3xl",
  lg: "text-4xl",
  xl: "text-5xl sm:text-6xl",
} as const;

/** A rate-board price: condensed numerals, and the unit is always shown. */
export function Rate({
  price,
  unit,
  size = "md",
  className = "",
  unitClassName = "",
}: {
  price: number;
  unit: Unit;
  size?: keyof typeof sizes;
  className?: string;
  unitClassName?: string;
}) {
  const t = useTranslations("common");
  const locale = useLocale();
  return (
    <span className={`inline-flex items-baseline gap-1 whitespace-nowrap ${className}`}>
      <span className={`rate ${sizes[size]}`}>₹{formatRupees(price, locale)}</span>
      <span className={`text-base font-medium ${unitClassName}`}>{t(`per.${unit}`)}</span>
    </span>
  );
}
