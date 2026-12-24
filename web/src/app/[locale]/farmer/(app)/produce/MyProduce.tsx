"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { listingPhotos, pick } from "@/lib/api/format";
import { farmerListings, updateListing } from "@/lib/api/client";
import { useResource } from "@/lib/api/store";
import type { Listing, ListingStatus } from "@/lib/types";
import { useErrorText } from "@/components/useErrorText";
import { Rate } from "@/components/Rate";
import { useQtyLabel } from "@/components/Qty";
import { EmptyState, ErrorNote } from "@/components/states";
import { PhotoSlot } from "@/components/PhotoSlot";

const statusTone: Record<ListingStatus, string> = {
  live: "bg-leaf text-limewash",
  pending: "bg-turmeric text-ink",
  paused: "bg-slot text-ink",
  sold_out: "bg-ink text-limewash",
  rejected: "bg-chilli text-limewash",
};

export function MyProduce() {
  const t = useTranslations("farmer.produce");
  const errorText = useErrorText();
  const listings = useResource("farmer:listings", farmerListings);
  if (listings.loading) return <div className="h-[60vh]" aria-busy="true" />;
  if (listings.error && !listings.data) return <ErrorNote>{errorText(listings.error)}</ErrorNote>;

  const mine = listings.data ?? [];

  return (
    <div>
      <h1 className="text-3xl font-bold [font-stretch:105%]">{t("title")}</h1>
      {mine.length === 0 ? (
        <EmptyState
          className="mt-6"
          title={t("empty")}
          action={<Link href="/farmer/produce/new" className="grid h-16 place-items-center bg-turmeric text-xl font-bold text-ink">{t("emptyCta")}</Link>}
        />
      ) : (
        <ul className="mt-6 space-y-4">
          {mine.map((l) => <Row key={l.id} l={l} />)}
        </ul>
      )}
    </div>
  );
}

function Row({ l }: { l: Listing }) {
  const t = useTranslations("farmer.produce");
  const c = useTranslations("common");
  const locale = useLocale();
  const qty = useQtyLabel();
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(l.price);
  const [quantity, setQuantity] = useState(l.quantity);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const errorText = useErrorText();

  async function save(patch: Partial<Pick<Listing, "price" | "quantity">> & { status?: "live" | "paused" | "sold_out" }) {
    setBusy(true);
    setMsg(null);
    try {
      await updateListing(l.id, patch);
      setMsg({ ok: true, text: t("saved") });
      setEditing(false);
    } catch (x) {
      setMsg({ ok: false, text: errorText(x) });
    } finally {
      setBusy(false);
    }
  }

  const editable = l.status === "live" || l.status === "paused";

  return (
    <li className="border-2 border-ink">
      <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 p-3">
        <PhotoSlot hint={l.photoHint} src={listingPhotos(l)[0]} className="h-24 w-full" hideLabel />
        <div className="min-w-0">
          <span className={`inline-block px-2 py-0.5 text-base font-semibold ${statusTone[l.status]}`}>{t(`status.${l.status}`)}</span>
          <p className="mt-1 text-2xl leading-tight font-bold">{pick(l.crop, locale)}</p>
          <Rate price={l.price} unit={l.unit} size="sm" />
          <p className="text-farm">{t("left")}: {qty(l.quantity, l.unit)}</p>
        </div>
      </div>

      {editing ? (
        <form
          className="space-y-4 border-t-2 border-ink p-3"
          onSubmit={(e) => {
            e.preventDefault();
            save({ price, quantity });
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-farm font-semibold">{t("price")} (₹ {c(`per.${l.unit}`)})</span>
              <input type="number" inputMode="numeric" min={1} value={price} onChange={(e) => setPrice(Number(e.target.value))} className="rate mt-1 h-14 w-full border-2 border-ink bg-limewash px-3 text-3xl" />
            </label>
            <label className="block">
              <span className="block text-farm font-semibold">{t("left")} ({c(`unitName.${l.unit}`)})</span>
              <input type="number" inputMode="decimal" min={0} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} className="rate mt-1 h-14 w-full border-2 border-ink bg-limewash px-3 text-3xl" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="submit" disabled={busy} className="h-14 bg-turmeric text-xl font-bold text-ink disabled:opacity-60">{busy ? c("working") : t("saveChanges")}</button>
            <button type="button" onClick={() => setEditing(false)} className="h-14 border-2 border-ink text-xl font-bold">{c("cancel")}</button>
          </div>
        </form>
      ) : editable ? (
        <div className="grid grid-cols-3 border-t-2 border-ink">
          <button type="button" onClick={() => setEditing(true)} className="min-h-14 px-1 text-farm font-bold">{c("edit")}</button>
          <button type="button" disabled={busy} onClick={() => save({ status: l.status === "paused" ? "live" : "paused" })} className="min-h-14 border-x-2 border-ink px-1 text-farm font-bold">
            {l.status === "paused" ? t("resume") : t("pause")}
          </button>
          <button type="button" disabled={busy} onClick={() => save({ status: "sold_out", quantity: 0 })} className="min-h-14 px-1 text-farm font-bold">
            {t("soldOut")}
          </button>
        </div>
      ) : null}

      {msg ? (
        <div className="px-3 pb-3">
          {msg.ok ? <p role="status" className="border-l-4 border-leaf pl-3 text-farm font-semibold text-leaf">{msg.text}</p> : <ErrorNote>{msg.text}</ErrorNote>}
        </div>
      ) : null}
    </li>
  );
}
