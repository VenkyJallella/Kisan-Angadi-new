import { getTranslations } from "next-intl/server";
import { getPublicSettings, withTerms } from "@/lib/api";
import { Link } from "@/i18n/navigation";
import { Tick } from "@/components/Verified";

type Stage = { when: string; title: string; body: string; you: string };

export async function generateMetadata() {
  const t = await getTranslations("nav");
  return { title: t("sell") };
}

/**
 * SELL: a single road from harvest to bank. The left edge is the road (an ink rule),
 * each stop is marked by when it happens. The practical checklist rides alongside.
 */
export default async function SellPage() {
  const t = await getTranslations("sell");
  const terms = await getPublicSettings();
  const journey = withTerms(t.raw("journey") as Stage[], terms);
  const need = t.raw("need") as string[];

  return (
    <>
      <div className="bg-enamel text-limewash">
        <div className="mx-auto max-w-[90rem] px-4 pt-12 pb-14 sm:px-8">
          <h1 className="sign max-w-5xl text-[clamp(2rem,4.5vw,3.75rem)]">{t("title")}</h1>
          <p className="measure mt-6 text-lg sm:text-xl">{t("lede")}</p>
        </div>
      </div>

      <div className="mx-auto grid max-w-[90rem] grid-cols-[minmax(0,1fr)] gap-12 px-4 py-14 sm:px-8 lg:grid-cols-12">
        <ol className="relative lg:col-span-7" aria-label={t("title")}>
          <span className="absolute top-2 bottom-2 left-[0.6rem] w-1.5 bg-ink" aria-hidden="true" />
          {journey.map((s, i) => (
            <li key={i} className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-4 pb-12 last:pb-0">
              <span
                className={`relative z-10 mt-1.5 h-8 w-8 border-4 border-ink ${i === journey.length - 1 ? "bg-leaf" : "bg-turmeric"}`}
                aria-hidden="true"
              />
              <div>
                <p className="sign-light text-lg text-enamel">{s.when}</p>
                <h2 className="mt-1 text-2xl font-bold [font-stretch:110%] sm:text-3xl">{s.title}</h2>
                <p className="measure mt-2 text-lg text-ink-soft">{s.body}</p>
                <p className="mt-4 inline-flex max-w-full flex-wrap gap-x-2 bg-turmeric px-3 py-2 text-lg text-ink">
                  <span className="font-bold">{t("youDo")}:</span>
                  <span>{s.you}</span>
                </p>
              </div>
            </li>
          ))}
        </ol>

        <aside className="lg:col-span-5">
          <div className="space-y-10 lg:sticky lg:top-6">
            <section aria-labelledby="need" className="border-2 border-ink p-6">
              <h2 id="need" className="text-2xl font-bold [font-stretch:110%]">{t("needTitle")}</h2>
              <ul className="mt-4 space-y-3">
                {need.map((n) => (
                  <li key={n} className="flex gap-3 text-lg">
                    <span className="mt-1 text-leaf"><Tick size={20} /></span>
                    {n}
                  </li>
                ))}
              </ul>
            </section>
            <section aria-labelledby="cost">
              <h2 id="cost" className="text-2xl font-bold [font-stretch:110%]">{t("costTitle")}</h2>
              <p className="mt-2 text-lg">{t("cost", { commission: terms.commissionPercent })}</p>
            </section>
            <section aria-labelledby="nophone" className="border-t-4 border-enamel pt-5">
              <h2 id="nophone" className="text-2xl font-bold [font-stretch:110%]">{t("helpTitle")}</h2>
              <p className="mt-2 text-lg">{t("help")}</p>
            </section>
            <div className="flex flex-wrap gap-3">
              <Link href="/farmer/register" className="grid h-14 place-items-center bg-turmeric px-6 text-lg font-bold text-ink">
                {t("cta")}
              </Link>
              <Link href="/farmer" className="grid h-14 place-items-center border-2 border-ink px-6 text-lg font-bold">
                {t("ctaApp")}
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
