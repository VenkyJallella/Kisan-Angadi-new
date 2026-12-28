import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getListings, getPublicSettings, withTerms } from "@/lib/api";
import { Shutter } from "@/components/Shutter";
import { Shelf, chunk } from "@/components/Shelf";
import { SearchBox } from "@/components/SearchBox";
import { LangSwitch } from "@/components/LangSwitch";
import { SampleTag } from "@/components/SampleTag";
import { TodayDate } from "@/components/TodayDate";
import { RateBoard } from "@/components/RateBoard";
import { NavLinks } from "@/components/site/NavLinks";
import { CartLink } from "@/components/cart/CartLink";
import { EmptyState } from "@/components/states";

type Step = { title: string; body: string };

export default async function Home() {
  const locale = await getLocale();
  const t = await getTranslations("home");
  const c = await getTranslations("common");
  const f = await getTranslations("farmer.signIn");
  const items = await getListings();
  const shelves = chunk(items.slice(0, 8), 4);
  const buySteps = t.raw("buySteps") as Step[];
  const sellSteps = withTerms(t.raw("sellSteps") as Step[], await getPublicSettings());

  return (
    <>
      <Shutter />

      {/* The signboard */}
      <header className="bg-enamel p-2 text-limewash sm:p-3">
        <div className="mx-auto max-w-[90rem] border-[3px] border-turmeric px-3 sm:px-7">
          <div className="flex flex-wrap items-center justify-between gap-x-6 border-b-2 border-limewash/25 py-2">
            <Link href="/" className="sign py-2 text-xl text-turmeric">
              {c("brand")}
            </Link>
            <NavLinks className="order-3 -mx-2 w-full lg:order-none lg:w-auto" />
            <div className="flex items-center gap-1">
              <LangSwitch className="hidden sm:flex" />
              <CartLink />
            </div>
            <LangSwitch className="order-4 -mx-2 w-full sm:hidden" />
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 pt-10 pb-12 sm:pt-14 lg:grid-cols-12 lg:items-end lg:pb-16">
            <h1 className="sign text-[clamp(1.875rem,4.4vw,3.75rem)] lg:col-span-12">{t("title")}</h1>
            <p className="measure text-lg sm:text-xl lg:col-span-6">{t("lede")}</p>
            <SearchBox id="search-home" className="lg:col-span-5 lg:col-start-8" />
          </div>
          <p className="sign-light border-t-[3px] border-turmeric py-3 text-base text-turmeric sm:text-lg">
            {c("company")}
          </p>
        </div>
      </header>

      <main id="main">
        {/* Shelves */}
        <section aria-labelledby="shelves" className="mx-auto max-w-[90rem] px-4 pt-8 pb-16 sm:px-8">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <h2 id="shelves" className="text-2xl font-bold [font-stretch:110%]">
              {t.rich("onShelves", { date: () => <TodayDate locale={locale} fallback={t("today")} /> })}
            </h2>
            <div className="flex items-center gap-4">
              {items.some((l) => l.sample) ? <SampleTag className="text-ink-soft" /> : null}
              <Link href="/browse" className="font-semibold underline underline-offset-4">
                {t("browseAll")}
              </Link>
            </div>
          </div>
          {items.length ? (
            <div className="space-y-10">
              {shelves.map((row, i) => (
                <Shelf key={i} items={row} />
              ))}
            </div>
          ) : (
            <EmptyState
              title={t("emptyTitle")}
              body={t("emptyBody")}
              action={
                <Link href="/farmers" className="inline-grid h-14 place-items-center bg-enamel px-6 text-lg font-bold text-limewash">
                  {t("emptyCta")}
                </Link>
              }
            />
          )}
        </section>

        {/* Two doors: buying and selling */}
        <section className="grid grid-cols-[minmax(0,1fr)] border-y-2 border-ink lg:grid-cols-2">
          <div className="px-4 py-12 sm:px-8 lg:py-16 lg:pr-12 lg:pl-[max(2rem,calc((100vw-90rem)/2+2rem))]">
            <h2 className="sign text-2xl sm:text-3xl">{t("buyTitle")}</h2>
            <ol className="mt-8 space-y-6">
              {buySteps.map((s, i) => (
                <li key={i} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-3 border-t-2 border-ink pt-4">
                  <span className="rate text-4xl text-enamel">{i + 1}</span>
                  <span>
                    <span className="block text-xl font-bold">{s.title}</span>
                    <span className="block text-lg text-ink-soft">{s.body}</span>
                  </span>
                </li>
              ))}
            </ol>
            <Link href="/browse" className="mt-8 inline-grid h-14 place-items-center bg-enamel px-6 text-lg font-bold text-limewash">
              {t("buyCta")}
            </Link>
          </div>
          <div className="on-turmeric bg-turmeric px-4 py-12 text-ink sm:px-8 lg:py-16 lg:pl-12">
            <h2 className="sign text-2xl sm:text-3xl">{t("sellTitle")}</h2>
            <ol className="mt-8 space-y-6">
              {sellSteps.map((s, i) => (
                <li key={i} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-3 border-t-2 border-ink pt-4">
                  <span className="rate text-4xl">{i + 1}</span>
                  <span>
                    <span className="block text-xl font-bold">{s.title}</span>
                    <span className="block text-lg">{s.body}</span>
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/farmer/register" className="grid min-h-14 place-items-center bg-ink px-6 text-lg font-bold text-limewash">
                {t("sellCta")}
              </Link>
              <Link href="/farmer/sign-in" className="grid min-h-14 place-items-center border-2 border-ink px-6 text-lg font-bold hover:bg-ink hover:text-limewash">
                {f("signIn")}
              </Link>
            </div>
          </div>
        </section>

        {/* Rate board + bulk */}
        <section className="mx-auto grid max-w-[90rem] grid-cols-[minmax(0,1fr)] gap-10 px-4 py-16 sm:px-8 lg:grid-cols-12">
          {items.length ? <div className="lg:col-span-7">
            <RateBoard
              id="rates"
              title={t("rateTitle")}
              subtitle={t("rateNote")}
              items={items.slice(0, 6)}
              footer={
                <Link href="/browse?view=board" className="mt-6 grid h-14 place-items-center bg-turmeric text-lg font-bold text-ink">
                  {t("rateAll", { count: items.length })}
                </Link>
              }
            />
          </div> : null}
          <div className={items.length ? "lg:col-span-5 lg:pt-4" : "lg:col-span-7"}>
            <h2 className="sign text-2xl sm:text-3xl">{t("bulkTitle")}</h2>
            <p className="measure mt-4 text-lg">{t("bulkBody")}</p>
            <Link href="/bulk" className="mt-6 inline-grid h-14 place-items-center border-2 border-ink px-6 text-lg font-bold hover:bg-ink hover:text-limewash">
              {t("bulkCta")}
            </Link>
          </div>
        </section>
      </main>

      <section aria-labelledby="strip" className="on-turmeric bg-turmeric text-ink">
        <div className="mx-auto grid max-w-[90rem] grid-cols-[minmax(0,1fr)] gap-6 px-4 py-10 sm:px-8 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <h2 id="strip" className="sign text-2xl sm:text-3xl">{t("stripTitle")}</h2>
            <p className="measure mt-3 text-lg">{t("stripBody")}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/farmer/register" className="grid min-h-14 place-items-center bg-ink px-6 text-lg font-bold text-limewash">
              {t("sellCta")}
            </Link>
            <Link href="/farmer/sign-in" className="grid min-h-14 place-items-center border-2 border-ink px-6 text-lg font-bold hover:bg-ink hover:text-limewash">
              {f("signIn")}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
