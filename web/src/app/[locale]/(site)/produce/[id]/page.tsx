import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { formatDate, formatRupees, getFarmerListings, getListing, getListingIds, getPublicSettings, listingPhotos, pick } from "@/lib/api";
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
  const minFee = (await getPublicSettings()).deliveryMinFee ?? 40;
  const otherNames = (["en", "kn", "hi", "te"] as const).filter((x) => x !== locale && l.crop[x]);
  const photos = Math.max(1, l.photos);
  const urls = listingPhotos(l);

  return (
    <>
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-start gap-8 px-4 py-8 sm:px-8 lg:grid-cols-2 lg:gap-14 lg:py-12">
        {/* Photos */}
        <div className="lg:sticky lg:top-6">
          <PhotoSlot hint={l.photoHint} src={urls[0]} illustrative={!!l.photoCredit} alt={`${pick(l.crop, locale)}, ${l.farmer.name}`} className="aspect-[4/3] w-full overflow-hidden border border-rule" />
          {l.photoCredit && urls.length ? <p className="mt-2 text-cap text-ink-soft">{c("illustrativeLong", { credit: l.photoCredit })}</p> : null}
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
        <div>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="sign text-[clamp(1.75rem,2.6vw,2.25rem)]">{pick(l.crop, locale)}</h1>
              {otherNames.length ? (
                <p className="mt-1 text-base text-ink-soft">
                  {otherNames.map((x, i) => (
                    <span key={x} lang={x}>{i ? " / " : ""}{l.crop[x]}</span>
                  ))}
                </p>
              ) : null}
            </div>
            {l.sample ? <SampleTag className="mt-2 text-ink-soft" /> : null}
          </div>

          <div className="mt-5 border-y border-rule py-4">
            <Rate price={l.price} unit={l.unit} size="lg" className="text-enamel" unitClassName="text-ink-soft" />
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 text-base sm:grid-cols-3">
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
          <p className="mt-4 text-base text-ink-soft">
            {l.deliveryRate
              ? t("deliveryRate", { rate: formatRupees(l.deliveryRate, locale), per: c(`per.${l.unit}`), min: formatRupees(minFee, locale) })
              : t("deliveryMin", { min: formatRupees(minFee, locale) })}
          </p>

          <div className="mt-6 border-t border-rule pt-6">
            {l.status === "sold_out" ? (
              <p className="border-l-4 border-chilli py-2 pl-4 text-base font-semibold">{t("soldOut", { name: l.farmer.name })}</p>
            ) : (
              <AddToCart listingId={l.id} unit={l.unit} price={l.price} min={l.minOrder} max={l.quantity} />
            )}
          </div>
        </div>
      </div>

      {/* The farmer */}
      <section aria-labelledby="grower" className="bg-enamel text-limewash">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-6 px-4 py-10 sm:px-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-5">
            <p className="text-base">{t("grownBy")}</p>
            <h2 id="grower" className="sign mt-1 text-2xl text-turmeric sm:text-3xl">{l.farmer.name}</h2>
            <p className="mt-2 text-base">{[l.farmer.village, l.farmer.mandal, l.farmer.district, l.farmer.state].filter(Boolean).join(", ")}</p>
            {l.farmer.verified ? <Verified filled className="mt-3" /> : null}
            <Link href={`/farmers/${l.farmer.id}`} className="mt-5 flex min-h-12 w-fit items-center bg-turmeric px-5 py-2 text-base font-bold text-ink">
              {t("visitShop", { name: l.farmer.name })}
            </Link>
          </div>
          {pick(l.farmer.story, locale)?.trim() ? (
            <blockquote className="measure text-lg lg:col-span-7 lg:self-center">“{pick(l.farmer.story, locale)}”</blockquote>
          ) : null}
        </div>
      </section>

      {more.length ? (
        <section aria-labelledby="more" className="mx-auto max-w-6xl px-4 py-12 sm:px-8">
          <h2 id="more" className="mb-6 text-xl font-bold [font-stretch:110%]">{t("more", { name: l.farmer.name })}</h2>
          <Shelf items={more} />
        </section>
      ) : null}
    </>
  );
}
