"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function SiteError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const t = useTranslations("errors");
  const c = useTranslations("common");
  return (
    <div className="mx-auto max-w-[90rem] px-4 py-16 sm:px-8">
      <div className="border-l-8 border-chilli pl-6">
        <h1 className="sign text-4xl">{t("title")}</h1>
        <p className="measure mt-4 text-lg">{t("body")}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" onClick={() => retry()} className="h-14 bg-turmeric px-6 text-lg font-bold text-ink">
            {c("retry")}
          </button>
          <Link href="/" className="grid h-14 place-items-center border-2 border-ink px-6 text-lg font-bold">
            {t("home")}
          </Link>
        </div>
      </div>
    </div>
  );
}
