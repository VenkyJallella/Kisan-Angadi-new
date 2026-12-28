"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { IconHome, IconPlus, IconRupee, IconSack, IconShop } from "./icons";

const tabs = [
  ["home", "/farmer", IconHome],
  ["produce", "/farmer/produce", IconSack],
  ["add", "/farmer/produce/new", IconPlus],
  ["orders", "/farmer/orders", IconRupee],
] as const;

/**
 * Phones: a bottom tab bar, four big targets with the label under the icon.
 * From lg: the same links as a sidebar, label beside the icon.
 */
export function TabBar() {
  const t = useTranslations("farmer.nav");
  const path = usePathname();
  return (
    <nav
      aria-label={t("home")}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-white pb-[env(safe-area-inset-bottom)] lg:sticky lg:top-24 lg:bottom-auto lg:self-start lg:border-0 lg:bg-transparent lg:pb-0"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-4 lg:max-w-none lg:grid-cols-1 lg:gap-1">
        {tabs.map(([key, href, Icon]) => {
          const current = path === href;
          const isAdd = key === "add";
          return (
            <li key={key} className={isAdd ? "lg:order-last lg:mt-4" : ""}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={`relative flex min-h-[4.25rem] flex-col items-center justify-center gap-1 px-1 text-center text-base leading-tight font-semibold lg:min-h-14 lg:flex-row lg:justify-start lg:gap-3 lg:px-4 lg:text-left lg:text-farm ${
                  isAdd
                    ? "bg-turmeric text-ink"
                    : current
                      ? "text-enamel after:absolute after:inset-x-3 after:top-0 after:h-1 after:bg-enamel lg:bg-enamel lg:text-limewash lg:after:hidden"
                      : "text-ink-soft hover:text-ink lg:hover:bg-slot"
                }`}
              >
                <Icon />
                <span>{t(key)}</span>
              </Link>
            </li>
          );
        })}
        <li className="hidden lg:order-last lg:mt-8 lg:block">
          <Link href="/" className="flex min-h-14 items-center gap-3 border-t border-rule px-4 pt-2 text-farm font-semibold text-ink-soft hover:text-ink">
            <IconShop />
            <span>{t("shop")}</span>
          </Link>
        </li>
      </ul>
    </nav>
  );
}
