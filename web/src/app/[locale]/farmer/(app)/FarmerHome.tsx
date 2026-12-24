"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatRupees, lineCropName } from "@/lib/api/format";
import { answerOrder, farmerListings, farmerOrders, farmerPayouts, signOut } from "@/lib/api/client";
import { useResource } from "@/lib/api/store";
import { useQtyLabel } from "@/components/Qty";
import { ErrorNote } from "@/components/states";
import { SampleTag } from "@/components/SampleTag";
import { useFarmer } from "@/components/farmer/FarmerGate";
import { useSession } from "@/lib/api/session";
import { useErrorText } from "@/components/useErrorText";

export function FarmerHome() {
  const farmer = useFarmer();
  const session = useSession();
  const t = useTranslations("farmer.home");
  const f = useTranslations("farmer");
  const s = useTranslations("farmer.signIn");
  const locale = useLocale();
  const qty = useQtyLabel();
  const errorText = useErrorText();
  const ordersR = useResource("farmer:orders", farmerOrders);
  const payoutsR = useResource("farmer:payouts", farmerPayouts);
  const listingsR = useResource("farmer:listings", farmerListings);
  const [notice, setNotice] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [busy, setBusy] = useState("");

  if (ordersR.loading || payoutsR.loading || listingsR.loading) return <div className="h-[60vh]" aria-busy="true" />;
  const loadError = ordersR.error ?? payoutsR.error ?? listingsR.error;

  const allOrders = ordersR.data ?? [];
  // Orders still waiting for this farmer's answer, plus any answered just now (to show the result).
  const waiting = allOrders.filter((o) => o.status === "placed" && o.lines.some((l) => l.farmerId === farmer.id && l.state === "pending"));
  const shown = [...waiting, ...allOrders.filter((o) => notice[o.id] && !waiting.includes(o))];
  const payouts = payoutsR.data ?? [];
  const due = payouts.filter((p) => p.status !== "paid").reduce((sum, p) => sum + p.amount, 0);
  const paid = payouts.filter((p) => p.status === "paid").reduce((sum, p) => sum + p.amount, 0);
  const live = (listingsR.data ?? []).filter((l) => l.status === "live").length;

  async function answer(id: string, accept: boolean) {
    setBusy(id);
    try {
      await answerOrder(id, accept);
      setNotice((n) => ({ ...n, [id]: { ok: true, text: accept ? t("accepted") : t("declined") } }));
    } catch (x) {
      setNotice((n) => ({ ...n, [id]: { ok: false, text: errorText(x) } }));
    } finally {
      setBusy("");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap-reverse items-start justify-between gap-x-3 gap-y-2">
        <h1 className="min-w-0 text-3xl leading-tight font-bold [font-stretch:105%]">{t("greeting", { name: farmer.name })}</h1>
        {farmer.sample ? <SampleTag className="mt-1 shrink-0 text-ink-soft" /> : null}
      </div>
      <p className="mt-1 text-base text-ink-soft">{f("signedInAs", { name: session ? `${session.phone.slice(0, 5)} ${session.phone.slice(5)}` : farmer.name })}</p>
      {loadError ? <ErrorNote>{errorText(loadError)}</ErrorNote> : null}

      {/* Money first: it's what farmers check */}
      <div className="mt-6 grid grid-cols-2 gap-2">
        <Link href="/farmer/orders?tab=money" className="bg-enamel p-4 text-limewash">
          <span className="block text-farm">{t("moneyDue")}</span>
          <span className="rate mt-1 block text-5xl text-turmeric">₹{formatRupees(due, locale)}</span>
        </Link>
        <Link href="/farmer/orders?tab=money" className="border-2 border-ink p-4">
          <span className="block text-farm">{t("paidMonth")}</span>
          <span className="rate mt-1 block text-5xl">₹{formatRupees(paid, locale)}</span>
        </Link>
      </div>

      <section aria-labelledby="todo" className="mt-8">
        <h2 id="todo" className="border-b-4 border-ink pb-2 text-2xl font-bold">{t("todo")}</h2>
        {shown.length === 0 ? (
          <p className="mt-4 text-farm text-ink-soft">{t("todoNone")}</p>
        ) : (
          <ul>
            {shown.map((o) => {
              const mine = o.lines.filter((l) => l.farmerId === farmer.id);
              const note = notice[o.id];
              return (
                <li key={o.id} className="border-b-2 border-rule py-4">
                  {mine.map((l) => (
                    <p key={l.listingId} className="text-xl font-bold">
                      {t("orderLine", { qty: qty(l.qty, l.unit), crop: lineCropName(l, locale), buyer: o.buyerName })}
                    </p>
                  ))}
                  <p className="stencil text-base text-ink-soft">{o.id}</p>
                  {note ? (
                    note.ok ? (
                      <p role="status" className={`mt-3 border-l-4 pl-3 text-farm font-semibold ${mine.some((l) => l.state === "accepted") ? "border-leaf text-leaf" : "border-ink"}`}>{note.text}</p>
                    ) : (
                      <ErrorNote>{note.text}</ErrorNote>
                    )
                  ) : null}
                  {!note?.ok ? (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button type="button" disabled={busy === o.id} onClick={() => answer(o.id, true)} className="h-14 bg-turmeric text-xl font-bold text-ink disabled:opacity-60">
                        {t("accept")}
                      </button>
                      <button type="button" disabled={busy === o.id} onClick={() => answer(o.id, false)} className="h-14 border-2 border-ink text-xl font-bold disabled:opacity-60">
                        {t("decline")}
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-8 flex flex-wrap items-end justify-between gap-4 border-2 border-ink p-4">
        <div className="min-w-0">
          <h2 className="text-farm">{t("onShelf")}</h2>
          <Link href="/farmer/produce" className="rate text-4xl whitespace-nowrap underline underline-offset-4">{t("lots", { count: live })}</Link>
        </div>
        <Link href="/farmer/produce/new" className="grid h-14 grow place-items-center bg-turmeric px-5 text-xl font-bold whitespace-nowrap text-ink sm:grow-0">
          {t("addCta")}
        </Link>
      </section>

      <p className="mt-10 text-center">
        <button type="button" onClick={() => signOut()} className="h-12 px-3 text-farm font-semibold underline underline-offset-4">{s("signOut")}</button>
      </p>
    </div>
  );
}
