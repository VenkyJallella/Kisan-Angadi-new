import { useLocale, useTranslations } from "next-intl";

/** Produce search. Square, ruled, with the action in turmeric. Submits to /browse?q=. */
export function SearchBox({
  id,
  className = "",
  label,
  showLabel = false,
  defaultValue,
}: {
  id: string;
  className?: string;
  label?: string;
  showLabel?: boolean;
  defaultValue?: string;
}) {
  const t = useTranslations("common");
  const locale = useLocale();
  return (
    <form role="search" action={`/${locale}/browse`} className={className}>
      <label htmlFor={id} className={showLabel ? "mb-2 block text-lg font-semibold" : "sr-only"}>
        {label ?? t("searchLabel")}
      </label>
      <div className="flex border-2 border-ink bg-limewash text-ink">
        <input
          id={id}
          name="q"
          type="search"
          defaultValue={defaultValue}
          placeholder={t("searchPlaceholder")}
          className="h-14 min-w-0 flex-1 bg-transparent px-4 text-lg placeholder:text-ink-soft focus-visible:outline-offset-[-5px]"
        />
        <button type="submit" className="h-14 shrink-0 bg-turmeric px-5 text-lg font-bold text-ink">
          {t("search")}
        </button>
      </div>
    </form>
  );
}
