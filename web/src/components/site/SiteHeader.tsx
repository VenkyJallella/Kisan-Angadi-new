import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LangSwitch } from "../LangSwitch";
import { CartLink } from "../cart/CartLink";
import { NavLinks } from "./NavLinks";

/**
 * Standard header for every page except Home (which has the full signboard).
 * Enamel band: the shop's sign, carried through the site.
 */
export function SiteHeader() {
  const t = useTranslations("common");
  return (
    <header className="bg-enamel text-limewash">
      <div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-x-6 px-4 sm:px-8">
        <Link href="/" className="sign py-3 text-xl text-turmeric">
          {t("brand")}
        </Link>
        <div className="flex items-center gap-1 xl:order-3">
          <LangSwitch className="hidden sm:flex" />
          <CartLink />
        </div>
        <NavLinks className="order-3 -mx-2 w-full border-t-2 border-limewash/25 xl:order-2 xl:mx-0 xl:ml-auto xl:w-auto xl:border-0" />
        <LangSwitch className="order-4 -mx-2 w-full border-t-2 border-limewash/25 sm:hidden" />
      </div>
    </header>
  );
}
