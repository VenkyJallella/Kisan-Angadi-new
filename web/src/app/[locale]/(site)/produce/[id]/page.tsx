import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { formatDate, getFarmerListings, getListing, getListingIds, listingPhotos, pick } from "@/lib/api";
import { PhotoSlot } from "@/components/PhotoSlot";
import { Rate } from "@/components/Rate";
import { Verified } from "@/components/Verified";
import { SampleTag } from "@/components/SampleTag";
import { Shelf } from "@/components/Shelf";
import { QtyText } from "@/components/QtyText";
import { AddToCart } from "./AddToCart";

export async function generateStaticParams() {
  const ids = await getListingIds();
  // Cache Components needs at least one; with an empty shelf this one is a 404. New lots render on demand.
  return routing.locales.flatMap((locale) => (ids.length ? ids : ["none"]).map((id) => ({ locale, id })));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/produce/[id]">) {
  const { id } = await params;
  const l = await getListing(id);
  const locale = await getLocale();
  return { title: l ? `${pick(l.crop, locale)}, ${l.farmer.name}` : undefined };
}

export default async function ProductPage({ params }: PageProps<"/[locale]/produce/[id]">) {
  const { id } = await params;
  const l = await getListing(id);
  if (!l || l.status === "pending" || l.status === "rejected") notFound();
  const locale = await getLocale();
  const t = await getTranslations("product");
  const c = await getTranslations("common");
  const more = (await getFarmerListings(l.farmerId)).filter((x) => x.id !== l.id).slice(0, 3);
  const otherNames = (["en", "kn", "hi", "te"] as const).filter((x) => x !== locale && l.crop[x]);
  const photos = Math.max(1, l.photos);
  const urls = listingPhotos(l);

  return (
    <>
      <div className="mx-auto grid max-w-[90rem] grid-cols-[minmax(0,1fr)] gap-10 px-4 py-10 sm:px-8 lg:grid-cols-12">
        {/* Photos */}
        <div className="lg:col-span-7">
          <PhotoSlot hint={l.photoHint} src={urls[0]} illustrative={!!l.photoCredit} alt={`${pick(l.crop, locale)}, ${l.farmer.name}`} className="aspect-[4/3] w-full border-b-[12px] border-ink" />
          {l.photoCredit && urls.length ? <p className="mt-2 text-base text-ink-soft">{c("illustrativeLong", { credit: l.photoCredit })}</p> : null}
          {photos > 1 ? (
            <ul className="mt-2 grid grid-cols-3 gap-2" aria-label={pick(l.crop, locale)}>
              {Array.from({ length: photos - 1 }).map((_, i) => (
                <li key={i}>
                  <PhotoSlot hint={`${l.photoHint} (${t("photoOf", { n: i + 2, total: photos })})`} src={urls[i + 1]} illustrative={!!l.photoCredit} compact alt={t("photoOf", { n: i + 2, total: photos })} className="aspect-square w-full" hideLabel />
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        {/* The lot */}
        <div className="lg:col-span-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="sign text-[clamp(1.875rem,3.6vw,3rem)]">{pick(l.crop, locale)}</h1>
              {otherNames.length ? (
                <p className="mt-2 text-lg text-ink-soft">
                  {otherNames.map((x, i) => (
                    <span key={x} lang={x}>{i ? " / " : ""}{l.crop[x]}</span>
                  ))}
                </p>
              ) : null}
            </div>
            {l.sample ? <SampleTag className="mt-2 text-ink-soft" /> : null}
          </div>

          <div className="mt-6 border-y-4 border-ink py-4">
            <Rate price={l.price} unit={l.unit} size="xl" className="text-enamel" unitClassName="text-ink text-lg" />
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 text-lg">
            {l.variety ? (
              <div className="col-span-2">
                <dt className="text-base text-ink-soft">{t("variety")}</dt>
                <dd className="font-semibold">{l.variety}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-base text-ink-soft">{t("available")}</dt>
              <dd className={`font-semibold ${l.status === "sold_out" ? "text-chilli" : ""}`}>
                <QtyText count={l.quantity} unit={l.unit} />
              </dd>
            </div>
            <div>
              <dt className="text-base text-ink-soft">{t("minOrder")}</dt>
              <dd className="font-semibold"><QtyText count={l.minOrder} unit={l.unit} /></dd>
            </div>
            <div>
              <dt className="text-base text-ink-soft">{t("harvestedOn")}</dt>
              <dd className="font-semibold">{formatDate(l.harvestedOn, locale, { year: "numeric" })}</dd>
            </div>
          </dl>
          <p className="mt-4 text-base text-ink-soft">{t("pickup", { district: l.farmer.district })}</p>

          <div className="mt-8">
            {l.status === "sold_out" ? (
              <p className="border-l-8 border-chilli py-2 pl-4 text-lg font-semibold">{t("soldOut", { name: l.farmer.name })}</p>
            ) : (
              <AddToCart listingId={l.id} unit={l.unit} price={l.price} min={l.minOrder} max={l.quantity} />
            )}
          </div>
        </div>
      </div>

      {/* The farmer */}
      <section aria-labelledby="grower" className="bg-enamel text-limewash">
        <div className="mx-auto grid max-w-[90rem] grid-cols-[minmax(0,1fr)] gap-6 px-4 py-10 sm:px-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-5">
            <p className="text-lg">{t("grownBy")}</p>
            <h2 id="grower" className="sign mt-1 text-4xl text-turmeric">{l.farmer.name}</h2>
            <p className="mt-2 text-lg">{[l.farmer.village, l.farmer.mandal, l.farmer.district, l.farmer.state].filter(Boolean).join(", ")}</p>
            {l.farmer.verified ? <Verified filled className="mt-3" /> : null}
          </div>
          <blockquote className="measure text-xl lg:col-span-5">“{pick(l.farmer.story, locale)}”</blockquote>
          <div className="lg:col-span-2 lg:text-right">
            <Link href={`/farmers/${l.farmer.id}`} className="inline-grid h-14 place-items-center bg-turmeric px-5 text-lg font-bold text-ink">
              {t("visitShop", { name: l.farmer.name })}
            </Link>
          </div>
        </div>
      </section>

      {more.length ? (
        <section aria-labelledby="more" className="mx-auto max-w-[90rem] px-4 py-14 sm:px-8">
          <h2 id="more" className="mb-6 text-2xl font-bold [font-stretch:110%]">{t("more", { name: l.farmer.name })}</h2>
          <Shelf items={more} />
        </section>
      ) : null}
    </>
  );
}
