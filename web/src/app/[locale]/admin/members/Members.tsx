"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { addFarmer, adminFarmers, adminListings, editFarmer, type FarmerInput } from "@/lib/api/client";
import { useResource } from "@/lib/api/store";
import { staffError } from "@/components/admin/AdminGate";
import type { FarmerAdmin } from "@/lib/types";
import { ActionButton, Field, Notice, PageHead, Pill, input, td, th } from "@/components/admin/ui";
import { EmptyState, ErrorNote } from "@/components/states";
import { SampleTag } from "@/components/SampleTag";

type CropOption = { key: string; name: string };

const located: Record<string, { label: string; tone: "ok" | "info" | "warn" }> = {
  device: { label: "Farm GPS", tone: "ok" },
  village: { label: "Village", tone: "ok" },
  pincode: { label: "Pincode area", tone: "info" },
  district: { label: "District only", tone: "warn" },
};

export function Members({ crops }: { crops: CropOption[] }) {
  const farmers = useResource("admin:farmers", adminFarmers);
  const listings = useResource("admin:listings", adminListings);
  const params = useSearchParams();
  const [editing, setEditing] = useState<FarmerAdmin | "new" | null>(params.get("add") ? "new" : null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState("");

  if (farmers.loading) return <div aria-busy="true" className="h-96" />;
  if (farmers.error && !farmers.data) return <ErrorNote>{staffError(farmers.error)}</ErrorNote>;

  const all = farmers.data ?? [];
  const lots = listings.data ?? [];
  const cropName = (k: string) => crops.find((c) => c.key === k)?.name ?? k;

  async function relocate(f: FarmerAdmin) {
    setBusy(f.id);
    setMsg(null);
    try {
      const out = await editFarmer(f.id, { village: f.village });
      setMsg(out.lat != null
        ? { ok: true, text: `${f.name} is on the map (${located[out.locatedBy ?? ""]?.label ?? "found"}).` }
        : { ok: false, text: `Still couldn't find ${f.village}. Check the spelling and pincode, or enter the farm's GPS.` });
    } catch (x) {
      setMsg({ ok: false, text: staffError(x) });
    } finally {
      setBusy("");
    }
  }

  return (
    <div>
      <PageHead title="Members">
        <span className="flex items-center gap-3">
          {all.some((f) => f.sample) ? <SampleTag className="text-ink-soft" /> : null}
          <ActionButton tone="primary" onClick={() => { setEditing("new"); setMsg(null); }}>Add a member</ActionButton>
        </span>
      </PageHead>
      <p className="mb-5 max-w-3xl text-base text-ink-soft">
        Farmers who join in person are added here. Their place decides who sees them under &ldquo;Farmers near you&rdquo;:
        the farm&rsquo;s GPS is best, then the village, then the pincode.
      </p>
      <div className="mb-4"><Notice msg={msg} /></div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 2xl:grid-cols-[minmax(0,1fr)_30rem]">
        {all.length === 0 ? (
          <EmptyState title="No members yet. Add the first one." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[60rem] border-collapse">
              <thead>
                <tr>
                  <th className={th}>Member</th>
                  <th className={th}>Place</th>
                  <th className={th}>On the map</th>
                  <th className={th}>Crops</th>
                  <th className={`${th} text-right`}>Lots</th>
                  <th className={th}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {all.map((f) => {
                  const mine = lots.filter((l) => l.farmerId === f.id);
                  const live = mine.filter((l) => l.status === "live").length;
                  const waiting = mine.filter((l) => l.status === "pending").length;
                  const where = located[f.locatedBy ?? ""];
                  return (
                    <tr key={f.id} className={editing !== "new" && editing?.id === f.id ? "bg-slot" : "hover:bg-slot/60"}>
                      <td className={td}>
                        <Link href={`/farmers/${f.id}`} className="block font-semibold hover:underline">{f.name}</Link>
                        <span className="text-ink-soft">{f.phone ? `+91 ${f.phone}` : "No phone"}</span>{" "}
                        <span className="block break-all text-ink-soft">{f.email ?? "No email: can't sign in"}</span>
                        {f.verified ? <Pill tone="ok">Verified</Pill> : <Pill tone="warn">Not verified</Pill>}
                        {f.sample ? <> <Pill tone="neutral">Sample</Pill></> : null}
                      </td>
                      <td className={td}>
                        {[f.village, f.mandal].filter(Boolean).join(", ")}
                        <br />
                        <span className="text-ink-soft">{[f.district, f.state, f.pincode].filter(Boolean).join(", ")}</span>
                      </td>
                      <td className={td}>
                        {where && f.lat != null ? <Pill tone={where.tone}>{where.label}</Pill> : <Pill tone="bad">Not found</Pill>}
                        {f.lat != null ? <span className="block text-cap text-ink-soft">{f.lat}, {f.lng}</span> : null}
                      </td>
                      <td className={td}>{f.crops.map(cropName).join(", ") || "—"}</td>
                      <td className={`${td} text-right whitespace-nowrap`}>
                        <span className="rate text-xl">{live}</span> live
                        {waiting ? <span className="block text-ink-soft">{waiting} waiting</span> : null}
                      </td>
                      <td className={td}>
                        <span className="flex flex-wrap gap-2">
                          <ActionButton onClick={() => { setEditing(f); setMsg(null); }}>Edit</ActionButton>
                          <Link href={`/admin/listings?new=${encodeURIComponent(f.id)}`} className="grid h-12 place-items-center border-2 border-ink px-3 font-semibold whitespace-nowrap">Add a lot</Link>
                          {f.lat == null || f.locatedBy === "district" ? (
                            <ActionButton disabled={busy === f.id} onClick={() => relocate(f)}>{busy === f.id ? "Looking…" : "Look up again"}</ActionButton>
                          ) : null}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {editing ? (
          <MemberForm
            key={editing === "new" ? "new" : editing.id}
            initial={editing === "new" ? null : editing}
            crops={crops}
            onClose={() => setEditing(null)}
            onSaved={(f, isNew) => {
              setEditing(null);
              setMsg({
                ok: true,
                text: `${f.name} ${isNew ? "added" : "saved"}. ${f.lat != null ? `On the map by ${located[f.locatedBy ?? ""]?.label.toLowerCase() ?? "place"}.` : "Not on the map yet: we'll keep looking every minute, or enter the farm's GPS."}`,
              });
            }}
          />
        ) : null}
      </div>
    </div>
  );
}

/** "17.0754, 81.1012" (as copied from Google Maps) → numbers, or null. */
function parseGps(s: string): { lat: number; lng: number } | null {
  const m = s.trim().match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return lat >= 6 && lat <= 38 && lng >= 68 && lng <= 98 ? { lat, lng } : null;
}

function MemberForm({
  initial,
  crops,
  onClose,
  onSaved,
}: {
  initial: FarmerAdmin | null;
  crops: CropOption[];
  onClose: () => void;
  onSaved: (f: FarmerAdmin, isNew: boolean) => void;
}) {
  const [v, setV] = useState({
    name: initial?.name ?? "",
    phone: initial?.phone ?? "",
    email: initial?.email ?? "",
    village: initial?.village ?? "",
    mandal: initial?.mandal ?? "",
    district: initial?.district ?? "",
    state: initial?.state ?? "",
    pincode: initial?.pincode ?? "",
    gps: initial?.locatedBy === "device" && initial.lat != null ? `${initial.lat}, ${initial.lng}` : "",
    language: initial?.language ?? "en",
    crops: initial?.crops ?? [],
    acres: initial?.acres ? String(initial.acres) : "",
    story: initial?.story?.en ?? "",
    verified: initial?.verified ?? true,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof v>) => setV((x) => ({ ...x, ...patch }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!v.name.trim() || !v.village.trim() || !v.district.trim() || !v.state.trim()) return setError("Name, village, district and state are needed.");
    if (v.phone && !/^[6-9]\d{9}$/.test(v.phone)) return setError("Phone: 10 digits starting with 6, 7, 8 or 9, or leave it empty.");
    if (v.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) return setError("Email: an address like name@gmail.com, or leave it empty.");
    if (v.pincode && !/^[1-9]\d{5}$/.test(v.pincode)) return setError("Pincode: 6 digits.");
    const gps = v.gps.trim() ? parseGps(v.gps) : null;
    if (v.gps.trim() && !gps) return setError("Farm GPS: two numbers like 17.0754, 81.1012 (copy them from Google Maps).");
    const body: FarmerInput = {
      name: v.name.trim(),
      phone: v.phone || null,
      email: v.email.trim().toLowerCase() || null,
      village: v.village.trim(),
      mandal: v.mandal.trim() || null,
      district: v.district.trim(),
      state: v.state.trim(),
      pincode: v.pincode || null,
      language: v.language as FarmerInput["language"],
      crops: v.crops,
      acres: Number(v.acres) || 0,
      story: v.story.trim(),
      verified: v.verified,
    };
    const hadGps = initial?.locatedBy === "device";
    if (gps) Object.assign(body, gps);
    else if (hadGps) Object.assign(body, { lat: null, lng: null }); // GPS removed: look the place up instead
    setBusy(true);
    try {
      const out = initial ? await editFarmer(initial.id, body) : await addFarmer(body);
      onSaved(out, !initial);
    } catch (x) {
      setError(staffError(x));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} noValidate aria-labelledby="member-form" className="border-2 border-ink p-4 2xl:sticky 2xl:top-6 2xl:self-start">
      <div className="flex items-start justify-between gap-3">
        <h2 id="member-form" className="text-2xl font-bold">{initial ? `Edit ${initial.name}` : "Add a member"}</h2>
        <button type="button" onClick={onClose} className="h-12 px-2 font-semibold underline">Close</button>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="m-name" className="sm:col-span-2">
          <input id="m-name" className={input} value={v.name} onChange={(e) => set({ name: e.target.value })} autoComplete="off" />
        </Field>
        <Field label="Mobile" htmlFor="m-phone" hint="Staff and buyers call this number.">
          <input id="m-phone" className={`${input} rate`} inputMode="numeric" maxLength={10} value={v.phone} onChange={(e) => set({ phone: e.target.value.replace(/\D/g, "") })} />
        </Field>
        <Field label="Email" htmlFor="m-email" hint="They sign in to the farmer app with this email.">
          <input id="m-email" type="email" className={input} value={v.email} onChange={(e) => set({ email: e.target.value })} autoComplete="off" />
        </Field>
        <Field label="Language" htmlFor="m-lang">
          <select id="m-lang" className={input} value={v.language} onChange={(e) => set({ language: e.target.value as typeof v.language })}>
            <option value="en">English</option>
            <option value="te">Telugu</option>
            <option value="kn">Kannada</option>
            <option value="hi">Hindi</option>
          </select>
        </Field>
        <Field label="Village" htmlFor="m-village">
          <input id="m-village" className={input} value={v.village} onChange={(e) => set({ village: e.target.value })} />
        </Field>
        <Field label="Mandal or taluk" htmlFor="m-mandal">
          <input id="m-mandal" className={input} value={v.mandal} onChange={(e) => set({ mandal: e.target.value })} />
        </Field>
        <Field label="District" htmlFor="m-district">
          <input id="m-district" className={input} value={v.district} onChange={(e) => set({ district: e.target.value })} />
        </Field>
        <Field label="State" htmlFor="m-state">
          <input id="m-state" className={input} list="m-states" value={v.state} onChange={(e) => set({ state: e.target.value })} />
          <datalist id="m-states">
            {["Andhra Pradesh", "Telangana", "Karnataka", "Tamil Nadu", "Maharashtra", "Madhya Pradesh", "Haryana"].map((s) => <option key={s} value={s} />)}
          </datalist>
        </Field>
        <Field label="Pincode" htmlFor="m-pin">
          <input id="m-pin" className={`${input} rate`} inputMode="numeric" maxLength={6} value={v.pincode} onChange={(e) => set({ pincode: e.target.value.replace(/\D/g, "") })} />
        </Field>
        <Field label="Farm GPS (optional)" htmlFor="m-gps" hint="Paste from Google Maps, e.g. 17.0754, 81.1012. Stored to about 1 km.">
          <input id="m-gps" className={input} value={v.gps} onChange={(e) => set({ gps: e.target.value })} placeholder="lat, lng" />
        </Field>
        <Field label="Acres" htmlFor="m-acres">
          <input id="m-acres" className={`${input} rate`} inputMode="decimal" value={v.acres} onChange={(e) => set({ acres: e.target.value.replace(/[^\d.]/g, "") })} />
        </Field>
        <label className="flex h-12 items-center gap-3 self-end font-semibold">
          <input type="checkbox" className="h-6 w-6 accent-ink" checked={v.verified} onChange={(e) => set({ verified: e.target.checked })} />
          Verified member
        </label>
        <fieldset className="sm:col-span-2">
          <legend className="font-semibold">Crops they grow</legend>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {crops.map((c) => (
              <label key={c.key} className="flex min-h-10 items-center gap-2">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-ink"
                  checked={v.crops.includes(c.key)}
                  onChange={() => set({ crops: v.crops.includes(c.key) ? v.crops.filter((k) => k !== c.key) : [...v.crops, c.key] })}
                />
                {c.name}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="In their words (shown on their page)" htmlFor="m-story" className="sm:col-span-2" hint="Only what they told you. Leave empty if unsure.">
          <textarea id="m-story" rows={3} className="w-full border-2 border-ink bg-limewash p-3" value={v.story} onChange={(e) => set({ story: e.target.value })} />
        </Field>
      </div>
      {error ? <div className="mt-4"><ErrorNote>{error}</ErrorNote></div> : null}
      <div className="mt-5 flex gap-2">
        <ActionButton type="submit" tone="primary" disabled={busy}>{busy ? "Saving…" : initial ? "Save changes" : "Add member"}</ActionButton>
        <ActionButton onClick={onClose}>Cancel</ActionButton>
      </div>
    </form>
  );
}
