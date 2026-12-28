import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { getCrops, getFarmer, getFarmerListings, getFarmers, pick } from "@/lib/api";
import { Verified } from "@/components/Verified";
import { SampleTag } from "@/components/SampleTag";
import { Shelf, chunk } from "@/components/Shelf";
import { EmptyState } from "@/components/states";

export async function generateStaticParams() {
  const ids = (await getFarmers()).map((f) => f.id);
  // Cache Components needs at least one; with no members yet this one is a 404. New members render on demand.
  return routing.locales.flatMap((locale) => (ids.length ? ids : ["none"]).map((id) => ({ locale, id })));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/farmers/[id]">) {
  const { id } = await params;
  const f = await getFarmer(id);
  return { title: f?.name };
}

/** FARMER'S SHOP: their own painted board, their words, their shelf. */
export default async function FarmerShopPage({ params }: PageProps<"/[locale]/farmers/[id]">) {
  const { id } = await params;
  const f = await getFarmer(id);
  if (!f) notFound();
  const locale = await getLocale();
  const t = await getTranslations("farmerShop");
  const [items, crops] = await Promise.all([getFarmerListings(f.id), getCrops()]);
  const cropName = (k: string) => {
    const crop = crops.find((x) => x.key === k);
    return crop ? pick(crop.name, locale) : k;
  };
  const story = f.story?.en ? pick(f.story, locale) : null;

  return (
    <>
      {/* Their signboard */}
      <div className="bg-enamel p-2 text-limewash sm:p-3">
        <div className="mx-auto max-w-[90rem] border-[3px] border-turmeric px-4 py-8 sm:px-8 sm:py-12">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <p className="sign-light text-lg text-turmeric">{[f.village, f.mandal, f.district].filter(Boolean).join(", ")}</p>
            {f.sample ? <SampleTag /> : null}
          </div>
          <h1 className="sign mt-3 text-[clamp(1.875rem,4.8vw,4rem)] text-turmeric">{f.name}</h1>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-t-[3px] border-turmeric pt-4 text-lg">
            <span>{f.state}</span>
            <span>{t("since", { year: f.memberSince })}</span>
            {f.acres ? <span>{t("acres", { acres: f.acres })}</span> : null}
            {f.verified ? <Verified filled /> : null}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[90rem] px-4 py-10 sm:px-8">
        <div>
          {story ? (
            <>
              <h2 className="text-base text-ink-soft">{t("story")}</h2>
              <blockquote className="sign-light measure mt-3 mb-8 text-xl leading-snug sm:text-2xl">“{story}”</blockquote>
            </>
          ) : null}
          <h2 className="text-base text-ink-soft">{t("grows")}</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {f.crops.map((k) => (
              <li key={k} className="stencil border-2 border-ink px-3 py-1.5 text-base">
                {cropName(k)}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <section aria-labelledby="shelf" className="mx-auto max-w-[90rem] px-4 pb-16 sm:px-8">
        <h2 id="shelf" className="mb-6 border-t border-rule pt-6 text-xl font-bold [font-stretch:110%]">{t("onShelf")}</h2>
        {items.length ? (
          <div className="space-y-10">
            {chunk(items, 4).map((row, i) => <Shelf key={i} items={row} />)}
          </div>
        ) : (
          <EmptyState title={t("nothing", { name: f.name })} />
        )}
      </section>
    </>
  );
}
