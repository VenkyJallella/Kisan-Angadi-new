import { getTranslations } from "next-intl/server";
import { getPublicSettings, withTerms } from "@/lib/api";
import { Link } from "@/i18n/navigation";
import { ContactForm } from "./ContactForm";

type QA = { q: string; a: string };

/** Lets a long email address wrap after the @ rather than mid-word. */
const Email = ({ address }: { address: string }) => {
  const [user, domain] = address.split("@");
  return <>{user}@<wbr />{domain}</>;
};

export async function generateMetadata() {
  const t = await getTranslations("nav");
  return { title: t("help") };
}

/**
 * HELP: three ways to reach a person come first, as big painted tiles.
 * Questions and the message form share the rest.
 */
export default async function HelpPage() {
  const t = await getTranslations("help");
  const faq = withTerms(t.raw("faq") as QA[], await getPublicSettings());
  const channels = [
    { label: t("call"), value: "+91 99635 59936", href: "tel:+919963559936", tone: "bg-enamel text-limewash" },
    { label: t("whatsapp"), value: "+91 99599 56335", href: "https://wa.me/919959956335", tone: "bg-leaf text-limewash" },
    { label: t("email"), value: "kisanangadi8@gmail.com", href: "mailto:kisanangadi8@gmail.com", tone: "bg-ink text-limewash", plain: true },
  ];

  return (
    <div className="mx-auto max-w-[90rem] px-4 py-12 sm:px-8">
      <h1 className="sign text-[clamp(1.75rem,3.6vw,3rem)]">{t("title")}</h1>
      <p className="measure mt-6 text-lg sm:text-xl">{t("lede")}</p>

      <ul className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-2 md:grid-cols-3">
        {channels.map((ch) => (
          <li key={ch.label}>
            <a href={ch.href} className={`block p-6 ${ch.tone}`}>
              <span className="sign-light block text-xl">{ch.label}</span>
              <span className={`mt-3 block text-xl [overflow-wrap:anywhere] sm:text-2xl ${ch.plain ? "font-bold [font-stretch:112%]" : "stencil"}`}>{ch.plain ? <Email address={ch.value} /> : ch.value}</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-base text-ink-soft">{t("hours")}</p>
      <dl className="mt-6 grid max-w-2xl grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 border-t-2 border-ink pt-4 text-lg">
        <dt className="font-bold">{t("office")}</dt>
        <dd>Endapalli (village), Chintalapudi (mandal), Eluru district, Andhra Pradesh 534460</dd>
        <dt className="font-bold">{t("grievance")}</dt>
        <dd className="[overflow-wrap:anywhere]">Gopala Krishna Marikanti, <Email address="kisanangadi8@gmail.com" /></dd>
      </dl>

      <div className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-12">
        <section aria-labelledby="faq" className="lg:col-span-7">
          <h2 id="faq" className="text-3xl font-bold [font-stretch:110%]">{t("faqTitle")}</h2>
          <div className="mt-6">
            {faq.map((qa) => (
              <details key={qa.q} className="group border-t-2 border-ink py-1 last:border-b-2 open:pb-4">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 text-xl font-bold">
                  {qa.q}
                  <span className="rate text-3xl text-enamel group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="measure text-lg">{qa.a}</p>
              </details>
            ))}
          </div>
          <div className="mt-10 bg-turmeric p-6 text-ink">
            <h2 className="text-2xl font-bold [font-stretch:110%]">{t("trackTitle")}</h2>
            <p className="mt-1 text-lg">{t("trackBody")}</p>
            <Link href="/orders/track" className="mt-4 inline-grid h-14 place-items-center bg-ink px-6 text-lg font-bold text-limewash">
              {t("trackCta")}
            </Link>
          </div>
        </section>
        <section aria-labelledby="msg" className="lg:col-span-5">
          <h2 id="msg" className="text-3xl font-bold [font-stretch:110%]">{t("formTitle")}</h2>
          <ContactForm />
        </section>
      </div>
    </div>
  );
}
