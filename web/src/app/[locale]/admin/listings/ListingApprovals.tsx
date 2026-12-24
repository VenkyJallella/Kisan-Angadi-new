"use client";

import { useState } from "react";
import { adminListings, decideListing } from "@/lib/api/client";
import { useResource } from "@/lib/api/store";
import { staffError } from "@/components/admin/AdminGate";
import { formatDate, formatRupees, listingPhotos } from "@/lib/api/format";
import type { Listing } from "@/lib/types";
import { ActionButton, PageHead, Pill, Tabs, td, th } from "@/components/admin/ui";
import { EmptyState, ErrorNote } from "@/components/states";
import { PhotoSlot } from "@/components/PhotoSlot";
import { SampleTag } from "@/components/SampleTag";

/** Median live price per crop, so staff can spot a typo like ₹380 instead of ₹38. */
function typicalPrice(all: Listing[], l: Listing) {
  const ps = all.filter((x) => x.cropKey === l.cropKey && x.unit === l.unit && x.status === "live" && x.id !== l.id).map((x) => x.price).sort((a, b) => a - b);
  return ps.length ? ps[Math.floor(ps.length / 2)] : null;
}

const REASONS = [
  "Photo doesn't match the crop",
  "Price looks like a typo",
  "Quantity looks wrong",
  "Farmer isn't verified yet",
];

export function ListingApprovals() {
  const res = useResource("admin:listings", adminListings);
  const [filter, setFilter] = useState<"pending" | "rejected">("pending");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState("");
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState(REASONS[0]);

  if (res.loading) return <div aria-busy="true" className="h-96" />;
  if (res.error && !res.data) return <ErrorNote>{staffError(res.error)}</ErrorNote>;

  const all = res.data ?? [];
  const pending = all.filter((l) => l.status === "pending");
  const rejected = all.filter((l) => l.status === "rejected");
  const rows = filter === "pending" ? pending : rejected;

  async function decide(l: Listing, status: "live" | "rejected") {
    setBusy(l.id);
    setMsg(null);
    try {
      await decideListing(l.id, status, status === "rejected" ? reason : undefined);
      setMsg({ ok: true, text: status === "live" ? `${l.crop.en} is on the shelf.` : `${l.crop.en} rejected: ${reason}.` });
      setRejecting(null);
    } catch (x) {
      setMsg({ ok: false, text: staffError(x) });
    } finally {
      setBusy("");
    }
  }

  return (
    <div>
      <PageHead title="Listing approvals">
        {all.some((l) => l.sample) ? <SampleTag className="text-ink-soft" /> : null}
      </PageHead>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <Tabs
          label="Filter listings"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "pending", label: "Waiting", count: pending.length },
            { value: "rejected", label: "Rejected", count: rejected.length },
          ]}
        />
        <p className="text-base text-ink-soft">Check the photo matches the crop and the price isn&rsquo;t a typo.</p>
      </div>
      {msg ? <div className="mb-4">{msg.ok ? <p role="status" className="border-l-4 border-leaf pl-3 font-semibold text-leaf">{msg.text}</p> : <ErrorNote>{msg.text}</ErrorNote>}</div> : null}

      {rows.length === 0 ? (
        <EmptyState title={filter === "pending" ? "No listings waiting. Everything submitted has been checked." : "No rejected listings."} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] border-collapse">
            <thead>
              <tr>
                <th className={th}>Photo</th>
                <th className={th}>Crop</th>
                <th className={th}>Farmer</th>
                <th className={`${th} text-right`}>Quantity</th>
                <th className={`${th} text-right`}>Price</th>
                <th className={th}>Harvested</th>
                <th className={th}>Decision</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => {
                const f = l.farmer;
                const typical = typicalPrice(all, l);
                const odd = typical !== null && (l.price > typical * 2 || l.price < typical / 2);
                return (
                  <tr key={l.id} className="hover:bg-slot/60">
                    <td className={td}><PhotoSlot hint={l.photoHint} src={listingPhotos(l)[0]} alt={`Photo of ${l.crop.en}`} className="h-16 w-24" hideLabel /></td>
                    <td className={td}>
                      <span className="block font-semibold">{l.crop.en}</span>
                      <span className="text-ink-soft">{l.variety ?? ""} {l.photos === 0 ? <Pill tone="warn">No photo</Pill> : null}</span>
                    </td>
                    <td className={td}>
                      {f?.name}
                      <br />
                      <span className="text-ink-soft">{f?.district}</span>{" "}
                      {f && !f.verified ? <Pill tone="warn">Not verified</Pill> : null}
                    </td>
                    <td className={`${td} rate text-right text-xl`}>{formatRupees(l.quantity)} {l.unit}</td>
                    <td className={`${td} text-right`}>
                      <span className="rate text-xl">₹{formatRupees(l.price)}</span>
                      <span className="block text-ink-soft">per {l.unit}</span>
                      {odd ? <Pill tone="warn">Typical ₹{typical}</Pill> : null}
                    </td>
                    <td className={`${td} whitespace-nowrap`}>{formatDate(l.harvestedOn, "en", { year: "numeric" })}</td>
                    <td className={td}>
                      {l.status === "pending" && rejecting === l.id ? (
                        <span className="flex flex-col gap-2">
                          <label htmlFor={`why-${l.id}`} className="font-semibold">Reason the farmer will see</label>
                          <select id={`why-${l.id}`} value={reason} onChange={(e) => setReason(e.target.value)} className="h-12 border-2 border-ink bg-limewash px-2">
                            {REASONS.map((r) => <option key={r}>{r}</option>)}
                          </select>
                          <span className="flex gap-2">
                            <ActionButton tone="danger" disabled={busy === l.id} onClick={() => decide(l, "rejected")}>Reject</ActionButton>
                            <ActionButton onClick={() => setRejecting(null)}>Cancel</ActionButton>
                          </span>
                        </span>
                      ) : l.status === "pending" ? (
                        <span className="flex gap-2">
                          <ActionButton tone="primary" disabled={busy === l.id} onClick={() => decide(l, "live")}>Approve</ActionButton>
                          <ActionButton tone="danger" disabled={busy === l.id} onClick={() => { setRejecting(l.id); setReason(REASONS[0]); }}>Reject…</ActionButton>
                        </span>
                      ) : (
                        <Pill tone={l.status === "live" ? "ok" : "bad"}>{l.status === "live" ? "On the shelf" : "Rejected"}</Pill>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
