import { useTranslations } from "next-intl";

/** Leaf green is reserved for verification and success. Use `filled` on coloured surfaces. */
export function Verified({
  className = "",
  filled = false,
}: {
  className?: string;
  filled?: boolean;
}) {
  const t = useTranslations("common");
  const color = filled ? "bg-leaf text-limewash px-1.5" : "text-leaf";
  return (
    <span className={`inline-flex items-center gap-1 text-base font-semibold ${color} ${className}`}>
      <Tick />
      {t("verified")}
    </span>
  );
}

export function Tick({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
      <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" />
    </svg>
  );
}
