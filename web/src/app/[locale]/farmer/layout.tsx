import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LangSwitch } from "@/components/LangSwitch";

export async function generateMetadata() {
  const t = await getTranslations("farmer");
  return { title: t("appName") };
}

/**
 * Farmer app shell: mobile first, works at 360px, text never below 18px.
 * Phones get a bottom tab bar; from lg the tabs move to a sidebar and the content uses the width.
 */
export default async function FarmerLayout({ children }: LayoutProps<"/[locale]/farmer">) {
  const c = await getTranslations("common");
  const t = await getTranslations("farmer");
  return (
    <div className="min-h-dvh bg-limewash text-farm">
      <header className="sticky top-0 z-30 bg-enamel text-limewash">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 pl-4 sm:px-6">
          {/* The brand goes back to the shop (as everywhere on the site); the app name to the farmer home. */}
          <div className="flex shrink-0 flex-col py-2 leading-tight sm:flex-row sm:items-baseline sm:gap-2 sm:py-3">
            <Link href="/" className="sign text-lg whitespace-nowrap text-turmeric hover:underline">{c("brand")}</Link>
            <Link href="/farmer" className="text-base whitespace-nowrap text-limewash/85 hover:underline">{t("appName")}</Link>
          </div>
          <LangSwitch className="[&_a]:px-1.5 sm:[&_a]:px-2.5" />
        </div>
      </header>
      <div id="main" className="mx-auto w-full max-w-6xl">
        {children}
      </div>
    </div>
  );
}
