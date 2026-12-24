import { useTranslations } from "next-intl";

/** The farmer's photo when there is one; otherwise a slot that says exactly what photo belongs here. */
export function PhotoSlot({
  hint,
  src,
  alt,
  className = "",
  compact = false,
  hideLabelOnMobile = false,
  hideLabel = false,
  illustrative = false,
}: {
  hint: string;
  /** An uploaded photo. */
  src?: string;
  /** Text for the photo when there is one, e.g. "Ragi from Lakshmamma". */
  alt?: string;
  className?: string;
  compact?: boolean;
  hideLabelOnMobile?: boolean;
  hideLabel?: boolean;
  /** A stock picture, not this lot: labelled "Illustrative photo" on the image. */
  illustrative?: boolean;
}) {
  const t = useTranslations("common");
  if (src && illustrative) {
    return (
      <div className={`relative ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt ?? ""} loading="lazy" className="block h-full w-full object-cover" />
        <span className={`absolute bottom-0 left-0 m-2 bg-limewash/90 px-1.5 py-0.5 leading-tight text-ink ${compact ? "text-cap" : "text-cap sm:text-base"}`}>
          {t("illustrative")}
        </span>
      </div>
    );
  }
  if (src) {
    // Farmers' photos are served by the API at their own size, so a plain img is right here.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt ?? ""} loading="lazy" className={`block object-cover ${className}`} />;
  }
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
