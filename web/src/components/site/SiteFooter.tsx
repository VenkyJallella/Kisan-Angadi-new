import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export function SiteFooter() {
  const t = useTranslations("footer");
  const n = useTranslations("nav");
  const c = useTranslations("common");
  const col = "flex flex-col gap-1";
  const a = "inline-block py-1.5 hover:underline";
  return (
    <footer className="bg-ink text-limewash">
      <div className="mx-auto grid max-w-[90rem] grid-cols-[minmax(0,1fr)] gap-10 px-4 pt-12 pb-8 sm:grid-cols-2 sm:px-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="sign text-3xl text-turmeric">{c("brand")}</p>
          <p className="mt-3 max-w-md text-lg">{c("company")}</p>
          <p className="mt-2 text-base text-limewash/80">{t("cin")}</p>
        </div>
        <div className="lg:col-span-2">
          <h2 className="mb-2 text-lg font-bold">{t("shop")}</h2>
          <ul className={col}>
            <li><Link className={a} href="/browse">{n("browse")}</Link></li>
            <li><Link className={a} href="/farmers">{n("farmers")}</Link></li>
            <li><Link className={a} href="/bulk">{n("bulk")}</Link></li>
            <li><Link className={a} href="/season">{n("season")}</Link></li>
            <li><Link className={a} href="/orders/track">{n("track")}</Link></li>
          </ul>
        </div>
        <div className="lg:col-span-2">
          <h2 className="mb-2 text-lg font-bold">{t("farmers")}</h2>
          <ul className={col}>
            <li><Link className={a} href="/farmer/register">{t("register")}</Link></li>
            <li><Link className={a} href="/sell">{t("howSelling")}</Link></li>
            <li><Link className={a} href="/farmer">{n("farmerApp")}</Link></li>
          </ul>
        </div>
        <div className="lg:col-span-3">
          <h2 className="mb-2 text-lg font-bold">{t("company")}</h2>
          <ul className={col}>
            <li><Link className={a} href="/about">{t("membership")}</Link></li>
            <li><Link className={a} href="/help">{t("contact")}</Link></li>
          </ul>
        </div>
      </div>
      <div className="mx-auto flex max-w-[90rem] flex-wrap justify-between gap-4 border-t border-limewash/20 px-4 py-5 text-base sm:px-8">
        <p className="text-limewash/85">{t("preview")}</p>
        <ul className="flex flex-wrap gap-x-5">
          <li><Link className="inline-block py-1.5 hover:underline" href="/policies/terms">{t("terms")}</Link></li>
          <li><Link className="inline-block py-1.5 hover:underline" href="/policies/privacy">{t("privacy")}</Link></li>
          <li><Link className="inline-block py-1.5 hover:underline" href="/policies/refunds">{t("refunds")}</Link></li>
          <li><Link className="inline-block py-1.5 hover:underline" href="/policies/shipping">{t("shipping")}</Link></li>
        </ul>
        <p className="w-full text-limewash/85">
          {t.rich("credit", {
            link: (chunks) => (
              <a className="underline hover:text-turmeric" href="https://www.linkedin.com/in/venky-jallella/" target="_blank" rel="noopener noreferrer">
                {chunks}
              </a>
            ),
          })}
        </p>
      </div>
    </footer>
  );
}
