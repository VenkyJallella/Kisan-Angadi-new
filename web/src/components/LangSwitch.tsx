"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { localeNames, routing } from "@/i18n/routing";

function Links({ className }: { className: string }) {
  const t = useTranslations("common");
  const locale = useLocale();
  const pathname = usePathname();
  const search = useSearchParams();
  const qs = search.toString();
  return (
    <ul className={`flex items-stretch ${className}`} aria-label={t("language")}>
      {routing.locales.map((l) => (
        <li key={l}>
          <Link
            href={qs ? `${pathname}?${qs}` : pathname}
            locale={l}
            lang={l}
            aria-current={l === locale ? "true" : undefined}
            className="grid h-12 min-w-12 place-items-center px-2.5 text-base font-semibold aria-[current=true]:underline aria-[current=true]:decoration-2 aria-[current=true]:underline-offset-4"
          >
            {localeNames[l]}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Switches language and keeps the current page and filters. */
export function LangSwitch({ className = "" }: { className?: string }) {
  return (
    <Suspense fallback={<div className={`h-12 w-56 ${className}`} />}>
      <Links className={className} />
    </Suspense>
  );
}
