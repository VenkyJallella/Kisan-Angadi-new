import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getPolicy, policies, policySlugs } from "@/lib/policies";
import { getPublicSettings, withTerms } from "@/lib/api";

export function generateStaticParams() {
  return routing.locales.flatMap((locale) => policySlugs.map((slug) => ({ locale, slug })));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/policies/[slug]">) {
  const { slug } = await params;
  return { title: getPolicy(slug)?.title };
}

/** Placeholders the company still has to fill stay visible, marked in turmeric. */
function Text({ children }: { children: string }) {
  return children.split(/(\[[^\]]+\])/).map((part, i) =>
    /^\[.+\]$/.test(part) ? <mark key={i} className="bg-turmeric px-1 text-ink">{part}</mark> : part,
  );
}

/**
 * POLICIES: plain reading pages. One column at reading width, the other policies listed beside it.
 */
export default async function PolicyPage({ params }: PageProps<"/[locale]/policies/[slug]">) {
  const { slug } = await params;
  const found = getPolicy(slug);
  if (!found) notFound();
  const p = withTerms(found, await getPublicSettings());
  const t = await getTranslations("policies");

  return (
    <div className="mx-auto grid max-w-[90rem] grid-cols-[minmax(0,1fr)] gap-10 px-4 py-12 sm:px-8 lg:grid-cols-12">
      <article lang="en" className="lg:col-span-8">
        <h1 className="sign text-[clamp(1.625rem,3.2vw,2.625rem)]">{p.title}</h1>
        <p className="measure mt-5 text-lg sm:text-xl">{p.summary}</p>
        <p className="measure mt-5 border-l-4 border-turmeric pl-3 text-base">
          Draft. Highlighted values like <mark className="bg-turmeric px-1 text-ink">[DELIVERY DAYS]</mark> are still being
          decided by the company. Effective from <mark className="bg-turmeric px-1 text-ink">[EFFECTIVE DATE]</mark>.
        </p>
        {p.sections.map((s) => (
          <section key={s.heading} className="measure mt-10">
            <h2 className="border-b-2 border-ink pb-1 text-2xl font-bold [font-stretch:110%]">{s.heading}</h2>
            {s.body.map((b, i) =>
              typeof b === "string" ? (
                <p key={i} className="mt-3 text-lg"><Text>{b}</Text></p>
              ) : (
                <ul key={i} className="mt-3 list-disc space-y-1 pl-6 text-lg">
                  {b.map((li) => <li key={li}><Text>{li}</Text></li>)}
                </ul>
              ),
            )}
          </section>
        ))}
      </article>
      <nav aria-labelledby="other-policies" className="lg:col-span-3 lg:col-start-10">
        <h2 id="other-policies" className="text-xl font-bold">{t("others")}</h2>
        <p className="mt-1 text-base text-ink-soft">{t("englishOnly")}</p>
        <ul className="mt-3 border-t-2 border-ink">
          {policies.map((x) => (
            <li key={x.slug} className="border-b border-ink/30">
              <Link
                href={`/policies/${x.slug}`}
                aria-current={x.slug === p.slug ? "page" : undefined}
                className="block py-3 text-lg font-semibold hover:underline aria-[current=page]:text-enamel"
                lang="en"
              >
                {x.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
