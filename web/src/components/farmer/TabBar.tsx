"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { IconHome, IconPlus, IconRupee, IconSack } from "./icons";

const tabs = [
  ["home", "/farmer", IconHome],
  ["produce", "/farmer/produce", IconSack],
  ["add", "/farmer/produce/new", IconPlus],
  ["orders", "/farmer/orders", IconRupee],
] as const;

/** Bottom tab bar: four big targets, label always visible under the icon. */
export function TabBar() {
  const t = useTranslations("farmer.nav");
  const path = usePathname();
  return (
    <nav aria-label={t("home")} className="fixed inset-x-0 bottom-0 z-30 border-t-4 border-ink bg-limewash">
      <ul className="mx-auto grid max-w-xl grid-cols-4">
        {tabs.map(([key, href, Icon]) => {
          const current = path === href;
          const isAdd = key === "add";
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={`flex min-h-[4.5rem] flex-col items-center justify-center gap-0.5 px-1 text-center text-base leading-tight font-semibold ${
                  isAdd ? "bg-turmeric text-ink" : current ? "bg-ink text-limewash" : "text-ink"
                }`}
              >
                <Icon />
                <span>{t(key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
