"use client";

import { useEffect, useState } from "react";
import { adminApplications, decideApplication, fetchPrivateFile } from "@/lib/api/client";
import { useResource } from "@/lib/api/store";
import { staffError } from "@/components/admin/AdminGate";
import { formatDate } from "@/lib/api/format";
import type { Application, DocStatus } from "@/lib/types";
import { ActionButton, PageHead, Pill, Tabs, td, th } from "@/components/admin/ui";
import { EmptyState, ErrorNote, SuccessPanel } from "@/components/states";
import { PhotoSlot } from "@/components/PhotoSlot";
import { SampleTag } from "@/components/SampleTag";

type Filter = "waiting" | "needs_info" | "done";
const docTone: Record<DocStatus, "ok" | "warn" | "bad"> = { uploaded: "ok", unclear: "warn", missing: "bad" };
const docLabel = { id: "ID", land: "Land", bank: "Bank" } as const;
const lang = { en: "English", kn: "Kannada", hi: "Hindi", te: "Telugu" } as const;

export function VerificationQueue({ cropNames }: { cropNames: Record<string, string> }) {
  const apps = useResource("admin:applications", adminApplications);
  const [filter, setFilter] = useState<Filter>("waiting");
  const [openId, setOpenId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (apps.loading) return <div aria-busy="true" className="h-96" />;
  if (apps.error && !apps.data) return <ErrorNote>{staffError(apps.error)}</ErrorNote>;

  const all = apps.data ?? [];
  const inFilter = (a: Application) =>
    filter === "done" ? a.status === "approved" || a.status === "rejected" : a.status === filter;
  const rows = all.filter(inFilter);
  const open = all.find((a) => a.id === openId) ?? null;

  async function decide(a: Application, status: Exclude<Application["status"], "waiting">) {
    setBusy(true);
    setMsg(null);
    try {
      await decideApplication(a.id, status, note);
      setMsg({ ok: true, text: status === "approved" ? `${a.name} approved. They can now sign in to the farmer app with their email.` : status === "rejected" ? `${a.name} rejected.` : `Asked ${a.name} for more information${note ? `: ${note}` : ""}.` });
      setNote("");
      setOpenId(null);
    } catch (x) {
      setMsg({ ok: false, text: staffError(x) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHead title="Farmer applications">
        {all.some((a) => a.sample) ? <SampleTag className="text-ink-soft" /> : null}
      </PageHead>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <Tabs
          label="Filter applications"
          value={filter}
          onChange={(v) => { setFilter(v); setOpenId(null); }}
          options={[
            { value: "waiting", label: "Waiting", count: all.filter((a) => a.status === "waiting").length },
            { value: "needs_info", label: "Needs info", count: all.filter((a) => a.status === "needs_info").length },
            { value: "done", label: "Decided", count: all.filter((a) => a.status === "approved" || a.status === "rejected").length },
          ]}
        />
        <p className="text-base text-ink-soft">Check that the name, land record and bank details match before approving.</p>
      </div>

      {msg ? <div className="mb-5">{msg.ok ? <SuccessPanel title={msg.text} /> : <ErrorNote>{msg.text}</ErrorNote>}</div> : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
        {rows.length === 0 ? (
          <EmptyState title={filter === "waiting" ? "No applications waiting. You're up to date." : "Nothing here."} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] border-collapse">
              <thead>
                <tr>
                  <th className={th}>Applicant</th>
                  <th className={th}>Place</th>
                  <th className={th}>Crops</th>
                  <th className={th}>Submitted</th>
                  <th className={th}>Documents</th>
                  <th className={th}><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id} className={openId === a.id ? "bg-slot" : "hover:bg-slot/60"}>
                    <td className={td}>
                      <span className="block font-semibold">{a.name}</span>
                      <span className="text-ink-soft">{a.id}, {lang[a.language]}</span>
                    </td>
                    <td className={td}>
                      {[a.village, a.mandal, a.district].filter(Boolean).join(", ")}
                      <br />
                      <span className="text-ink-soft">{[a.state, a.pincode].filter(Boolean).join(", ")}</span>{" "}
                      {a.located ? <Pill tone="ok">Farm GPS</Pill> : null}
                    </td>
                    <td className={td}>{a.crops.map((k) => cropNames[k] ?? k).join(", ")}</td>
                    <td className={`${td} whitespace-nowrap`}>{formatDate(a.submittedAt, "en", { hour: "numeric", minute: "2-digit" })}</td>
                    <td className={td}>
                      <span className="flex flex-wrap gap-1">
                        {(Object.keys(a.docs) as (keyof typeof a.docs)[]).map((k) => (
                          <Pill key={k} tone={docTone[a.docs[k]]}>{docLabel[k]}: {a.docs[k]}</Pill>
                        ))}
                      </span>
                    </td>
                    <td className={td}>
                      <ActionButton onClick={() => setOpenId(a.id)}>{a.status === "waiting" || a.status === "needs_info" ? "Review" : "View"}</ActionButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {open ? (
          <section aria-labelledby="detail" className="border-2 border-ink p-4 xl:sticky xl:top-6 xl:self-start">
            <div className="flex items-start justify-between gap-3">
              <h2 id="detail" className="text-2xl font-bold">{open.name}</h2>
              <button type="button" onClick={() => setOpenId(null)} className="h-12 px-2 font-semibold underline">Close</button>
            </div>
            <p className="break-all text-ink-soft">{open.email}</p>
            <p className="text-ink-soft">{[open.phone ? `+91 ${open.phone}` : null, open.village, open.mandal, open.district, open.pincode].filter(Boolean).join(", ")}</p>
            {open.payTo ? <p className="mt-1">Pay to: <span className="stencil">{open.payTo}</span></p> : null}
            {open.note ? <p className="mt-2 border-l-4 border-turmeric pl-2">{open.note}</p> : null}
            <div className="mt-4 grid grid-cols-3 gap-2">
              {(Object.keys(open.docs) as (keyof typeof open.docs)[]).map((k) => (
                <div key={k}>
                  <DocView id={open.docFiles?.[k]} label={`${docLabel[k]} document of ${open.name}`} />
                  <p className="mt-1 text-base">{docLabel[k]} <Pill tone={docTone[open.docs[k]]}>{open.docs[k]}</Pill></p>
                </div>
              ))}
            </div>
            {open.status === "waiting" || open.status === "needs_info" ? (
              <div className="mt-5 space-y-3">
                <label htmlFor="note" className="block font-semibold">Note to the farmer (needed for &ldquo;Ask for info&rdquo;)</label>
                <input id="note" value={note} onChange={(e) => setNote(e.target.value)} className="h-12 w-full border-2 border-ink bg-limewash px-3" placeholder="e.g. Land record photo is blurred" />
                <div className="flex flex-wrap gap-2">
                  <ActionButton tone="primary" disabled={busy} onClick={() => decide(open, "approved")}>Approve</ActionButton>
                  <ActionButton disabled={busy} onClick={() => decide(open, "needs_info")}>Ask for info</ActionButton>
                  <ActionButton tone="danger" disabled={busy} onClick={() => decide(open, "rejected")}>Reject</ActionButton>
                </div>
              </div>
            ) : (
              <p className="mt-4"><Pill tone={open.status === "approved" ? "ok" : "bad"}>{open.status}</Pill></p>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}

/** A farmer's private document, fetched with the staff session. Opens full size in a new tab. */
function DocView({ id, label }: { id?: string; label: string }) {
  const [file, setFile] = useState<{ url: string; type: string } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!id) return;
    let url = "";
    let live = true;
    fetchPrivateFile(id)
      .then((f) => {
        url = f.url;
        if (live) setFile(f);
        else URL.revokeObjectURL(f.url);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);

  if (!id) return <PhotoSlot hint={label} className="aspect-[3/4]" hideLabel />;
  if (failed) return <div className="grid aspect-[3/4] place-items-center bg-slot p-2 text-center text-base">Couldn&rsquo;t load</div>;
  if (!file) return <div aria-busy="true" className="aspect-[3/4] bg-slot" />;
  return (
    <a href={file.url} target="_blank" rel="noopener" className="block border-2 border-ink" aria-label={`Open ${label}`}>
      {file.type === "application/pdf" ? (
        <span className="grid aspect-[3/4] place-items-center bg-slot font-bold">PDF</span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={file.url} alt={label} className="aspect-[3/4] w-full object-cover" />
      )}
    </a>
  );
}
