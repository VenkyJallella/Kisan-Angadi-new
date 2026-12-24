import { useTranslations } from "next-intl";

/** Every screen that shows mock farmers, prices or orders carries this. */
export function SampleTag({ className = "" }: { className?: string }) {
  const t = useTranslations("common");
  return (
    <span className={`inline-block shrink-0 border border-current px-1.5 py-px text-cap font-semibold ${className}`}>
      {t("sampleData")}
    </span>
  );
}
