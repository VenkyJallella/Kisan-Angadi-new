"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  addStaffListing,
  adminFarmers,
  adminListings,
  decideListing,
  editStaffListing,
  uploadFile,
} from "@/lib/api/client";
import { useResource } from "@/lib/api/store";
import { staffError } from "@/components/admin/AdminGate";
import { formatDate, formatRupees, listingPhotos, photoUrl } from "@/lib/api/format";
import { shrinkImage } from "@/lib/image";
import type { ListingWithFarmer, Unit } from "@/lib/types";
import { ActionButton, Field, Notice, PageHead, Pill, Tabs, input, td, th } from "@/components/admin/ui";
import { EmptyState, ErrorNote } from "@/components/states";
import { PhotoSlot } from "@/components/PhotoSlot";
import { SampleTag } from "@/components/SampleTag";

type CropOption = { key: string; name: string; unit: Unit };
type Filter = "pending" | "live" | "off" | "rejected";

/** Median live price per crop, so staff can spot a typo like ₹380 instead of ₹38. */
function typicalPrice(all: ListingWithFarmer[], l: ListingWithFarmer) {
  const ps = all.filter((x) => x.cropKey === l.cropKey && x.unit === l.unit && x.status === "live" && x.id !== l.id).map((x) => x.price).sort((a, b) => a - b);
  return ps.length ? ps[Math.floor(ps.length / 2)] : null;
}

const REASONS = [
  "Photo doesn't match the crop",
  "Price looks like a typo",
  "Quantity looks wrong",
  "Farmer isn't verified yet",
];

const statusPill: Record<string, [string, "ok" | "warn" | "bad" | "neutral"]> = {
  live: ["On the shelf", "ok"],
  paused: ["Paused", "neutral"],
  sold_out: ["Sold out", "neutral"],
  rejected: ["Rejected", "bad"],
  pending: ["Waiting", "warn"],
};

const needsPrice = (l: ListingWithFarmer) => l.price <= 0 || l.quantity <= 0;

export function Listings({ crops }: { crops: CropOption[] }) {
  const res = useResource("admin:listings", adminListings);
  const params = useSearchParams();
  const newFor = params.get("new");
  const [filter, setFilter] = useState<Filter>("pending");
  const [editing, setEditing] = useState<ListingWithFarmer | { farmerId: string } | null>(newFor ? { farmerId: newFor } : null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState("");
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState(REASONS[0]);

  if (res.loading) return <div aria-busy="true" className="h-96" />;
  if (res.error && !res.data) return <ErrorNote>{staffError(res.error)}</ErrorNote>;

  const all = res.data ?? [];
  const groups: Record<Filter, ListingWithFarmer[]> = {
    pending: all.filter((l) => l.status === "pending"),
    live: all.filter((l) => l.status === "live"),
    off: all.filter((l) => l.status === "paused" || l.status === "sold_out"),
    rejected: all.filter((l) => l.status === "rejected"),
  };
  const rows = groups[filter];

  async function run(l: ListingWithFarmer, job: () => Promise<unknown>, done: string) {
    setBusy(l.id);
    setMsg(null);
    try {
      await job();
      setMsg({ ok: true, text: done });
      setRejecting(null);
    } catch (x) {
      setMsg({ ok: false, text: staffError(x) });
    } finally {
      setBusy("");
    }
  }

  return (
    <div>
      <PageHead title="Listings">
        <span className="flex items-center gap-3">
          {all.some((l) => l.sample) ? <SampleTag className="text-ink-soft" /> : null}
          <ActionButton tone="primary" onClick={() => { setEditing({ farmerId: "" }); setMsg(null); }}>Add a lot</ActionButton>
        </span>
      </PageHead>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <Tabs
          label="Filter listings"
          value={filter}
          onChange={(v) => { setFilter(v); setRejecting(null); }}
          options={[
            { value: "pending", label: "Waiting", count: groups.pending.length },
            { value: "live", label: "On the shelf", count: groups.live.length },
            { value: "off", label: "Paused or sold out", count: groups.off.length },
            { value: "rejected", label: "Rejected", count: groups.rejected.length },
          ]}
        />
        <p className="text-base text-ink-soft">Check the photo matches the crop and the price isn&rsquo;t a typo.</p>
      </div>
      <div className="mb-4"><Notice msg={msg} /></div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 2xl:grid-cols-[minmax(0,1fr)_30rem]">
        {rows.length === 0 ? (
          <EmptyState title={filter === "pending" ? "No lots waiting. Everything submitted has been checked." : "Nothing here."} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[60rem] border-collapse">
              <thead>
                <tr>
                  <th className={th}>Photo</th>
                  <th className={th}>Crop</th>
                  <th className={th}>Farmer</th>
                  <th className={`${th} text-right`}>Quantity</th>
                  <th className={`${th} text-right`}>Price</th>
                  <th className={th}>Harvested</th>
                  <th className={th}>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => {
                  const f = l.farmer;
                  const typical = typicalPrice(all, l);
                  const odd = typical !== null && l.price > 0 && (l.price > typical * 2 || l.price < typical / 2);
                  const open = editing && "id" in editing && editing.id === l.id;
                  return (
                    <tr key={l.id} className={open ? "bg-slot" : "hover:bg-slot/60"}>
                      <td className={td}>
                        <PhotoSlot hint={l.photoHint} src={listingPhotos(l)[0]} illustrative={!!l.photoCredit} compact alt={`Photo of ${l.crop.en}`} className="h-16 w-24" hideLabel />
                      </td>
                      <td className={td}>
                        <span className="block font-semibold">{l.crop.en}</span>
                        <span className="text-ink-soft">{l.variety ?? ""}</span>{" "}
                        {l.photos === 0 ? <Pill tone="warn">No photo</Pill> : l.photoCredit ? <Pill tone="info">Stock photo</Pill> : null}
                      </td>
                      <td className={td}>
                        {f?.name}
                        <br />
                        <span className="text-ink-soft">{[f?.village, f?.district].filter(Boolean).join(", ")}</span>{" "}
                        {f && !f.verified ? <Pill tone="warn">Not verified</Pill> : null}
                      </td>
                      <td className={`${td} rate text-right text-xl whitespace-nowrap`}>
                        {l.quantity > 0 ? `${formatRupees(l.quantity)} ${l.unit}` : <Pill tone="warn">Set quantity</Pill>}
                      </td>
                      <td className={`${td} text-right`}>
                        {l.price > 0 ? (
                          <>
                            <span className="rate text-xl">₹{formatRupees(l.price)}</span>
                            <span className="block text-ink-soft">per {l.unit}</span>
                          </>
                        ) : <Pill tone="warn">Set price</Pill>}
                        {odd ? <Pill tone="warn">Typical ₹{typical}</Pill> : null}
                      </td>
                      <td className={`${td} whitespace-nowrap`}>{formatDate(l.harvestedOn, "en", { year: "numeric" })}</td>
                      <td className={td}>
                        {l.status === "pending" && rejecting === l.id ? (
                          <span className="flex flex-col gap-2">
                            <label htmlFor={`why-${l.id}`} className="font-semibold">Reason the farmer will see</label>
                            <select id={`why-${l.id}`} value={reason} onChange={(e) => setReason(e.target.value)} className={input}>
                              {REASONS.map((r) => <option key={r}>{r}</option>)}
                            </select>
                            <span className="flex gap-2">
                              <ActionButton tone="danger" disabled={busy === l.id} onClick={() => run(l, () => decideListing(l.id, "rejected", reason), `${l.crop.en} rejected: ${reason}.`)}>Reject</ActionButton>
                              <ActionButton onClick={() => setRejecting(null)}>Cancel</ActionButton>
                            </span>
                          </span>
                        ) : (
                          <span className="flex flex-wrap gap-2">
                            <ActionButton onClick={() => { setEditing(l); setMsg(null); }}>Edit</ActionButton>
                            {l.status === "pending" ? (
                              <>
                                <ActionButton tone="primary" disabled={busy === l.id || needsPrice(l)} onClick={() => run(l, () => decideListing(l.id, "live"), `${l.crop.en} from ${f?.name} is on the shelf.`)}>Approve</ActionButton>
                                <ActionButton tone="danger" disabled={busy === l.id} onClick={() => { setRejecting(l.id); setReason(REASONS[0]); }}>Reject…</ActionButton>
                              </>
                            ) : l.status === "live" ? (
                              <ActionButton disabled={busy === l.id} onClick={() => run(l, () => editStaffListing(l.id, { status: "paused" }), `${l.crop.en} paused. Buyers can't see it.`)}>Pause</ActionButton>
                            ) : l.status === "paused" || l.status === "sold_out" ? (
                              <ActionButton disabled={busy === l.id || needsPrice(l)} onClick={() => run(l, () => editStaffListing(l.id, { status: "live" }), `${l.crop.en} is back on the shelf.`)}>Put back</ActionButton>
                            ) : null}
                            {l.status !== "pending" ? <Pill tone={statusPill[l.status][1]}>{statusPill[l.status][0]}</Pill> : null}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {editing ? (
          <LotForm
            key={"id" in editing ? editing.id : `new-${editing.farmerId}`}
            lot={"id" in editing ? editing : null}
            farmerId={editing.farmerId}
            crops={crops}
            onClose={() => setEditing(null)}
            onSaved={(text) => { setEditing(null); setMsg({ ok: true, text }); }}
          />
        ) : null}
      </div>
    </div>
  );
}

function LotForm({
  lot,
  farmerId,
  crops,
  onClose,
  onSaved,
}: {
  lot: ListingWithFarmer | null;
  farmerId: string;
  crops: CropOption[];
  onClose: () => void;
  onSaved: (text: string) => void;
}) {
  const farmers = useResource("admin:farmers", adminFarmers);
  const [v, setV] = useState(() => ({
    farmerId: lot?.farmerId ?? farmerId,
    cropKey: lot?.cropKey ?? "",
    variety: lot?.variety ?? "",
    quantity: lot && lot.quantity > 0 ? String(lot.quantity) : "",
    unit: (lot?.unit ?? "kg") as Unit,
    price: lot && lot.price > 0 ? String(lot.price) : "",
    minOrder: String(lot?.minOrder ?? 1),
    harvestedOn: lot?.harvestedOn ?? new Date().toISOString().slice(0, 10),
    natural: lot?.natural ?? false,
    photoIds: lot?.photoIds ?? [],
    photoCredit: lot?.photoCredit ?? "",
    deliveryRate: lot?.deliveryRate ? String(lot.deliveryRate) : "",
  }));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = (patch: Partial<typeof v>) => setV((x) => ({ ...x, ...patch }));
  const members = (farmers.data ?? []).filter((f) => !f.sample || f.id === v.farmerId);

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setError("");
    setUploading(true);
    try {
      const ids: string[] = [];
      for (const file of Array.from(files).slice(0, 5 - v.photoIds.length)) ids.push(await uploadFile(await shrinkImage(file), "photo"));
      set({ photoIds: [...v.photoIds, ...ids] });
    } catch (x) {
      setError(staffError(x));
    } finally {
      setUploading(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!v.farmerId || !v.cropKey) return setError("Pick the farmer and the crop.");
    const quantity = Number(v.quantity) || 0;
    const price = Math.round(Number(v.price) || 0);
    const minOrder = Number(v.minOrder) || 1;
    if (quantity < 0 || price < 0) return setError("Quantity and price can't be negative.");
    const crop = crops.find((c) => c.key === v.cropKey)!;
    const draft = quantity <= 0 || price <= 0;
    const fields = {
      variety: v.variety.trim() || null,
      quantity,
      unit: v.unit,
      price,
      minOrder,
      harvestedOn: v.harvestedOn,
      natural: v.natural,
      photoIds: v.photoIds,
      photoCredit: v.photoCredit.trim() || null,
      deliveryRate: Math.round(Number(v.deliveryRate) || 0),
    };
    setBusy(true);
    try {
      if (lot) await editStaffListing(lot.id, { ...fields, photoCredit: fields.photoCredit ?? "" });
      else await addStaffListing({ ...fields, farmerId: v.farmerId, cropKey: v.cropKey });
      const who = members.find((f) => f.id === v.farmerId)?.name ?? "";
      onSaved(lot
        ? `${crop.name} saved.`
        : `${crop.name} from ${who} added. ${draft ? "Set the price and quantity, then approve it." : "Approve it to put it on the shelf."}`);
    } catch (x) {
      setError(staffError(x));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} noValidate aria-labelledby="lot-form" className="border-2 border-ink p-4 2xl:sticky 2xl:top-6 2xl:self-start">
      <div className="flex items-start justify-between gap-3">
        <h2 id="lot-form" className="text-2xl font-bold">{lot ? `Edit ${lot.crop.en}` : "Add a lot"}</h2>
        <button type="button" onClick={onClose} className="h-12 px-2 font-semibold underline">Close</button>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Farmer" htmlFor="l-farmer">
          <select id="l-farmer" className={input} value={v.farmerId} disabled={!!lot} onChange={(e) => set({ farmerId: e.target.value })}>
            <option value="">Choose…</option>
            {members.map((f) => <option key={f.id} value={f.id}>{f.name}, {f.village}</option>)}
          </select>
        </Field>
        <Field label="Crop" htmlFor="l-crop">
          <select
            id="l-crop"
            className={input}
            value={v.cropKey}
            disabled={!!lot}
            onChange={(e) => set({ cropKey: e.target.value, unit: crops.find((c) => c.key === e.target.value)?.unit ?? v.unit })}
          >
            <option value="">Choose…</option>
            {crops.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Variety or grade" htmlFor="l-variety" className="sm:col-span-2">
          <input id="l-variety" className={input} value={v.variety} onChange={(e) => set({ variety: e.target.value })} placeholder="e.g. Sona Masuri, raw" />
        </Field>
        <Field label="Quantity available" htmlFor="l-qty" hint="Leave empty to save as a draft.">
          <span className="flex">
            <input id="l-qty" className={`${input} rate`} inputMode="decimal" value={v.quantity} onChange={(e) => set({ quantity: e.target.value.replace(/[^\d.]/g, "") })} />
            <select aria-label="Unit" className="h-12 border-2 border-l-0 border-ink bg-limewash px-2" value={v.unit} onChange={(e) => set({ unit: e.target.value as Unit })}>
              {(["kg", "quintal", "dozen", "piece"] as const).map((u) => <option key={u}>{u}</option>)}
            </select>
          </span>
        </Field>
        <Field label={`Price per ${v.unit} (₹)`} htmlFor="l-price" hint="Leave empty to save as a draft.">
          <input id="l-price" className={`${input} rate`} inputMode="numeric" value={v.price} onChange={(e) => set({ price: e.target.value.replace(/\D/g, "") })} />
        </Field>
        <Field label={`Delivery per ${v.unit} (₹)`} htmlFor="l-delivery" hint="Courier cost for one unit, anywhere in India. Each order pays at least ₹40.">
          <input id="l-delivery" className={`${input} rate`} inputMode="numeric" value={v.deliveryRate} onChange={(e) => set({ deliveryRate: e.target.value.replace(/\D/g, "") })} />
        </Field>
        <Field label={`Smallest order (${v.unit})`} htmlFor="l-min">
          <input id="l-min" className={`${input} rate`} inputMode="decimal" value={v.minOrder} onChange={(e) => set({ minOrder: e.target.value.replace(/[^\d.]/g, "") })} />
        </Field>
        <Field label="Harvested on" htmlFor="l-date">
          <input id="l-date" type="date" className={input} value={v.harvestedOn} onChange={(e) => set({ harvestedOn: e.target.value })} />
        </Field>
        <label className="flex min-h-12 items-center gap-3 font-semibold sm:col-span-2">
          <input type="checkbox" className="h-6 w-6 accent-ink" checked={v.natural} onChange={(e) => set({ natural: e.target.checked })} />
          Grown without chemical fertiliser or pesticide (farmer says so)
        </label>
        <fieldset className="sm:col-span-2">
          <legend className="font-semibold">Photos (first is the cover, up to 5)</legend>
          <ul className="mt-2 flex flex-wrap gap-2">
            {v.photoIds.map((id, i) => (
              <li key={id} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl(id)} alt={`Photo ${i + 1}`} className="h-20 w-28 border-2 border-ink object-cover" />
                <button type="button" onClick={() => set({ photoIds: v.photoIds.filter((x) => x !== id) })} className="mt-1 block h-10 font-semibold underline">Remove</button>
              </li>
            ))}
            {v.photoIds.length < 5 ? (
              <li>
                <label className="grid h-20 w-28 cursor-pointer place-items-center border-2 border-dashed border-ink text-center font-semibold">
                  {uploading ? "Uploading…" : "Add photo"}
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" disabled={uploading} onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
                </label>
              </li>
            ) : null}
          </ul>
        </fieldset>
        <Field
          label="Stock photo credit"
          htmlFor="l-credit"
          className="sm:col-span-2"
          hint="Only for pictures that aren't this farmer's crop. Buyers then see “Illustrative photo” and this credit. Empty it once real photos are up."
        >
          <input id="l-credit" className={input} value={v.photoCredit} onChange={(e) => set({ photoCredit: e.target.value })} placeholder="Photo: name, licence, source" />
        </Field>
      </div>
      {error ? <div className="mt-4"><ErrorNote>{error}</ErrorNote></div> : null}
      <div className="mt-5 flex gap-2">
        <ActionButton type="submit" tone="primary" disabled={busy || uploading}>{busy ? "Saving…" : lot ? "Save changes" : "Add lot"}</ActionButton>
        <ActionButton onClick={onClose}>Cancel</ActionButton>
      </div>
    </form>
  );
}
