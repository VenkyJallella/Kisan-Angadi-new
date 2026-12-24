import { getTranslations } from "next-intl/server";
import { SampleTag } from "@/components/SampleTag";
import { BulkForm } from "./BulkForm";

type Why = { title: string; body: string };
type Row = { item: string; qty: string; rate: string };

export async function generateMetadata() {
  const t = await getTranslations("nav");
  return { title: t("bulk") };
}

/**
 * BULK: the enquiry form is the page. It sits on the enamel board like an
 * indent sheet; the reasons and a sample quote are the margin notes.
 */
export default async function BulkPage() {
  const t = await getTranslations("bulk");
  const why = t.raw("why") as Why[];
  const rows = t.raw("sampleRows") as Row[];

  return (
    <div className="mx-auto max-w-[90rem] px-4 py-12 sm:px-8">
      <h1 className="sign max-w-4xl text-[clamp(2rem,4.5vw,3.75rem)]">{t("title")}</h1>
      <p className="measure mt-6 text-lg sm:text-xl">{t("lede")}</p>

      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-12">
        <section aria-labelledby="enquiry" className="bg-enamel p-5 text-limewash sm:p-8 lg:col-span-7">
          <h2 id="enquiry" className="sign border-b-4 border-turmeric pb-3 text-3xl">
            {t("formTitle")}
          </h2>
          <BulkForm />
        </section>

        <div className="space-y-12 lg:col-span-5">
          <ul className="border-t-2 border-ink">
            {why.map((w) => (
              <li key={w.title} className="border-b-2 border-ink py-5">
                <h2 className="text-xl font-bold">{w.title}</h2>
                <p className="mt-1 text-lg text-ink-soft">{w.body}</p>
              </li>
            ))}
          </ul>

          <section aria-labelledby="quote" className="border-2 border-ink">
            <div className="flex items-center justify-between gap-4 border-b-2 border-ink px-4 py-3">
              <h2 id="quote" className="text-xl font-bold">{t("sampleTitle")}</h2>
              <SampleTag className="text-ink-soft" />
            </div>
            <table className="w-full text-left text-lg">
              <tbody>
                {rows.map((r) => (
                  <tr key={r.item} className="border-b border-rule last:border-0">
                    <th scope="row" className="px-4 py-3 font-semibold">{r.item}</th>
                    <td className="px-2 py-3 text-ink-soft">{r.qty}</td>
                    <td className="rate px-4 py-3 text-right text-2xl">{r.rate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </div>
  );
}
