"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const items = [
  ["browse", "/browse"],
  ["farmers", "/farmers"],
  ["sell", "/sell"],
  ["bulk", "/bulk"],
  ["season", "/season"],
  ["about", "/about"],
  ["help", "/help"],
] as const;

export function NavLinks({ className = "" }: { className?: string }) {
  const t = useTranslations("nav");
  const path = usePathname();
  return (
    <nav aria-label={t("main")} className={className}>
      <ul className="flex flex-wrap lg:flex-nowrap">
        {items.map(([key, href]) => {
          const current = path === href || path.startsWith(`${href}/`);
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className="grid h-12 place-items-center px-3 text-base font-semibold whitespace-nowrap hover:underline aria-[current=page]:underline aria-[current=page]:decoration-turmeric aria-[current=page]:decoration-4 aria-[current=page]:underline-offset-8"
              >
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
