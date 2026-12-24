import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";

export default function LocaleNotFound() {
  const t = useTranslations("errors");
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-[90rem] px-4 py-16 sm:px-8">
        <p className="rate text-[5.5rem] leading-none text-enamel" aria-hidden="true">404</p>
        <h1 className="sign mt-4 text-4xl">{t("notFoundTitle")}</h1>
        <p className="measure mt-4 text-lg">{t("notFoundBody")}</p>
        <Link href="/browse" className="mt-8 inline-grid h-14 place-items-center bg-turmeric px-6 text-lg font-bold text-ink">
          {t("home")}
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
