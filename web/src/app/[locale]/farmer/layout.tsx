import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LangSwitch } from "@/components/LangSwitch";

export async function generateMetadata() {
  const t = await getTranslations("farmer");
  return { title: t("appName") };
}

/**
 * Farmer app shell: mobile first, works at 360px, text never below 18px.
 * On a desktop it stays phone-width so it reads the same everywhere.
 */
export default async function FarmerLayout({ children }: LayoutProps<"/[locale]/farmer">) {
  const c = await getTranslations("common");
  const t = await getTranslations("farmer");
  return (
    <div className="min-h-dvh bg-limewash text-farm">
      <header className="bg-enamel text-limewash">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-2 pl-4">
          <Link href="/farmer" className="py-2 leading-tight">
            <span className="sign block text-lg text-turmeric">{c("brand")}</span>
            <span className="block text-base">{t("appName")}</span>
          </Link>
          <LangSwitch />
        </div>
      </header>
      <div id="main" className="mx-auto max-w-xl">
        {children}
      </div>
    </div>
  );
}
