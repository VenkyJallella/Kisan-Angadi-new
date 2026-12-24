import { useLocale, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/api/format";
import type { Unit } from "@/lib/types";

/** "480 kg", "25 quintals", "90 dozens" in the current language. */
export function useQtyLabel() {
  const t = useTranslations("common.qty");
  const locale = useLocale();
  return (count: number, unit: Unit) =>
    unit === "kg" ? t("kg", { count: formatNumber(count, locale) }) : t(unit, { count });
}
