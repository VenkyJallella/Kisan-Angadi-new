import { useTranslations } from "next-intl";

/** Placeholder for a real crop photo. Shows exactly what photo belongs here. */
export function PhotoSlot({
  hint,
  className = "",
  compact = false,
  hideLabelOnMobile = false,
  hideLabel = false,
}: {
  hint: string;
  className?: string;
  compact?: boolean;
  hideLabelOnMobile?: boolean;
  hideLabel?: boolean;
}) {
  const t = useTranslations("common");
  const label = t("photoTo", { hint });
  return (
    <div role="img" aria-label={label} className={`photo-slot relative flex items-end ${className}`}>
      {hideLabel ? null : (
        <span
          className={`m-2 bg-limewash/90 px-1.5 py-0.5 leading-tight text-ink-soft ${
            compact ? "text-cap" : "text-cap sm:text-base"
          } ${hideLabelOnMobile ? "hidden sm:inline" : ""}`}
        >
          {label}
        </span>
      )}
    </div>
  );
}
