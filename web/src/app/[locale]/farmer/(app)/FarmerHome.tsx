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
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-bold [font-stretch:105%] sm:text-3xl">{t("greeting", { name: farmer.name })}</h1>
          <p className="mt-1 text-base break-all text-ink-soft">{f("signedInAs", { name: session?.email ?? farmer.name })}</p>
        </div>
        {farmer.sample ? <SampleTag className="mt-1 shrink-0 text-ink-soft" /> : null}
      </div>
      {loadError ? <ErrorNote>{errorText(loadError)}</ErrorNote> : null}

      {/* Money first: it's what farmers check */}
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Link href="/farmer/orders?tab=money" className="bg-enamel p-4 text-limewash sm:p-5">
          <span className="block text-farm">{t("moneyDue")}</span>
          <span className="rate mt-2 block text-4xl text-turmeric sm:text-5xl">₹{formatRupees(due, locale)}</span>
        </Link>
        <Link href="/farmer/orders?tab=money" className="border border-rule bg-white p-4 hover:border-ink sm:p-5">
          <span className="block text-farm text-ink-soft">{t("paidMonth")}</span>
          <span className="rate mt-2 block text-4xl sm:text-5xl">₹{formatRupees(paid, locale)}</span>
        </Link>
        <Link href="/farmer/produce" className="col-span-2 flex items-center justify-between gap-3 border border-rule bg-white p-4 hover:border-ink sm:p-5 lg:col-span-1 lg:block">
          <span className="block text-farm text-ink-soft">{t("onShelf")}</span>
          <span className="rate block text-4xl lg:mt-2 lg:text-5xl">{t("lots", { count: live })}</span>
        </Link>
      </div>

      <section aria-labelledby="todo" className="mt-8 border border-rule bg-white">
        <h2 id="todo" className="flex items-center justify-between gap-3 border-b border-rule px-4 py-3 text-xl font-bold sm:px-5">
          {t("todo")}
          {waiting.length ? <span className="rate grid h-8 min-w-8 place-items-center bg-turmeric px-2 text-xl text-ink">{waiting.length}</span> : null}
        </h2>
        {shown.length === 0 ? (
          <p className="px-4 py-6 text-farm text-ink-soft sm:px-5">{t("todoNone")}</p>
        ) : (
          <ul className="divide-y divide-rule">
            {shown.map((o) => {
              const mine = o.lines.filter((l) => l.farmerId === farmer.id);
              const note = notice[o.id];
              return (
                <li key={o.id} className="px-4 py-4 sm:px-5 lg:flex lg:items-center lg:justify-between lg:gap-6">
                  <div className="min-w-0">
                    {mine.map((l) => (
                      <p key={l.listingId} className="text-xl font-bold">
                        {t("orderLine", { qty: qty(l.qty, l.unit), crop: lineCropName(l, locale), buyer: o.buyerName })}
                      </p>
                    ))}
                    <p className="stencil mt-1 text-base text-ink-soft">{o.id}</p>
                    {note ? (
                      note.ok ? (
                        <p role="status" className={`mt-3 border-l-4 pl-3 text-farm font-semibold ${mine.some((l) => l.state === "accepted") ? "border-leaf text-leaf" : "border-ink"}`}>{note.text}</p>
                      ) : (
                        <ErrorNote>{note.text}</ErrorNote>
                      )
                    ) : null}
                  </div>
                  {!note?.ok ? (
                    <div className="mt-3 grid grid-cols-2 gap-2 lg:mt-0 lg:w-80 lg:shrink-0">
                      <button type="button" disabled={busy === o.id} onClick={() => answer(o.id, true)} className="h-14 bg-turmeric text-xl font-bold text-ink disabled:opacity-60">
                        {t("accept")}
                      </button>
                      <button type="button" disabled={busy === o.id} onClick={() => answer(o.id, false)} className="h-14 border-2 border-ink bg-white text-xl font-bold disabled:opacity-60">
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

      <div className="mt-10 grid gap-3 sm:flex sm:items-center sm:gap-6">
        <Link href="/" className="flex h-14 items-center justify-center border-2 border-ink bg-white px-5 text-farm font-bold lg:hidden">
          {f("nav.shop")}
        </Link>
        <button type="button" onClick={() => signOut()} className="h-12 px-3 text-farm font-semibold underline underline-offset-4 lg:px-0">{s("signOut")}</button>
      </div>
    </div>
  );
}
