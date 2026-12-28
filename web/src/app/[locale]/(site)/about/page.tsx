import { getTranslations } from "next-intl/server";
import { getFarmers } from "@/lib/api";
import { Link } from "@/i18n/navigation";

type QA = { q: string; a: string };

export async function generateMetadata() {
  const t = await getTranslations("nav");
  return { title: t("about") };
}

/**
 * ABOUT: the defining rule of a producer company, one member one vote, is the
 * page's sign. Company details are a ledger with visible placeholders.
 */
export default async function AboutPage() {
  const t = await getTranslations("about");
  const c = await getTranslations("common");
  const what = t.raw("what") as string[];
  const join = t.raw("join") as QA[];
  // Members are counted from the register, leaving out sample farmers; the row appears once there are any.
  const members = (await getFarmers()).filter((f) => !f.sample).length;
  const facts: [string, string][] = [
    [t("facts.name"), c("company")],
    [t("facts.cin"), "U01611AP2026PTC127231"],
    [t("facts.directors"), "GopalaKrishna Marikanti"],
    ...(members ? [[t("facts.members"), String(members)] as [string, string]] : []),
  ];

  return (
    <>
      <div className="mx-auto grid max-w-[90rem] grid-cols-[minmax(0,1fr)] gap-10 px-4 py-12 sm:px-8 lg:grid-cols-12 lg:py-16">
        <div className="lg:col-span-7">
          <h1 className="sign text-[clamp(1.75rem,3.4vw,2.75rem)]">{t("title")}</h1>
          <p className="measure mt-6 text-lg sm:text-xl">{t("lede")}</p>
        </div>
        <div className="flex items-end lg:col-span-5" aria-hidden="true">
          <div className="w-full bg-enamel p-6 text-limewash">
            <p className="rate text-[clamp(3.375rem,8vw,5.625rem)] leading-[0.8] text-turmeric">1 = 1</p>
            <p className="sign-light mt-3 text-xl">{t("oneVote")}</p>
          </div>
        </div>
      </div>

      <div className="border-y-2 border-ink">
        <div className="mx-auto grid max-w-[90rem] grid-cols-[minmax(0,1fr)] gap-10 px-4 py-14 sm:px-8 lg:grid-cols-12">
          <section aria-labelledby="what" className="lg:col-span-6">
            <h2 id="what" className="text-3xl font-bold [font-stretch:110%]">{t("whatTitle")}</h2>
            <div className="mt-5 space-y-4 text-lg">
              {what.map((p) => (
                <p key={p} className="measure">{p}</p>
              ))}
            </div>
          </section>
          <section aria-labelledby="facts" className="lg:col-span-6">
            <h2 id="facts" className="text-3xl font-bold [font-stretch:110%]">{t("factsTitle")}</h2>
            <dl className="mt-5 border-t-2 border-ink">
              {facts.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[minmax(0,1fr)] gap-1 border-b-2 border-ink py-3 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-4">
                  <dt className="text-base text-ink-soft">{k}</dt>
                  <dd className="stencil text-lg text-enamel">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>

      <section aria-labelledby="join" className="mx-auto max-w-[90rem] px-4 py-14 sm:px-8">
        <h2 id="join" className="sign text-2xl sm:text-3xl">{t("joinTitle")}</h2>
        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-x-12 lg:grid-cols-2">
          {join.map((qa) => (
            <details key={qa.q} className="group border-t-2 border-ink py-1 open:pb-4">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 text-xl font-bold">
                {qa.q}
                <span className="rate text-3xl text-enamel group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="measure text-lg">{qa.a}</p>
            </details>
          ))}
        </div>
        <Link href="/farmer/register" className="mt-10 inline-grid h-14 place-items-center bg-turmeric px-6 text-lg font-bold text-ink">
          {t("joinCta")}
        </Link>
      </section>
    </>
  );
}
