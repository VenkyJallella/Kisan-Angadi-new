"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { LocationError, findPlace, locateDevice, setPlace, usePlace } from "@/lib/near";
import { useErrorText } from "./useErrorText";

/**
 * "Near me": the buyer shares their device location, or types a pincode or town instead.
 * The place stays on this device and only sorts what is already on the page.
 */
export function NearMe({ id = "near" }: { id?: string }) {
  const t = useTranslations("near");
  const errorText = useErrorText();
  const place = usePlace();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<"" | "device" | "search">("");
  const [error, setError] = useState("");

  async function useDevice() {
    setError("");
    setBusy("device");
    try {
      setPlace(await locateDevice());
      setEditing(false);
    } catch (e) {
      const code = e instanceof LocationError ? e.message : "";
      setError(code === "denied" ? t("denied") : t("unavailable"));
    } finally {
      setBusy("");
    }
  }

  async function search(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    if (q.length < 3) return setError(t("tooShort"));
    setError("");
    setBusy("search");
    try {
      const found = await findPlace(q);
      if (!found) return setError(t("notFound", { q }));
      setPlace(found);
      setEditing(false);
    } catch (x) {
      setError(errorText(x));
    } finally {
      setBusy("");
    }
  }

  if (place && !editing) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-l-4 border-enamel bg-slot px-4 py-3">
        <p className="text-lg font-semibold" aria-live="polite">
          {place.label ? t("from", { place: place.label }) : t("fromDevice")}
        </p>
        <span className="flex gap-4">
          <button type="button" onClick={() => setEditing(true)} className="h-12 font-semibold underline underline-offset-4">
            {t("change")}
          </button>
          <button type="button" onClick={() => setPlace(null)} className="h-12 font-semibold underline underline-offset-4">
            {t("clear")}
          </button>
        </span>
      </div>
    );
  }

  return (
    <div className="border-2 border-ink p-4">
      <p className="text-xl font-bold">{t("ask")}</p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <button
          type="button"
          onClick={useDevice}
          disabled={busy !== ""}
          className="h-12 bg-enamel px-4 text-lg font-bold text-limewash disabled:opacity-70"
        >
          {busy === "device" ? t("locating") : t("useLocation")}
        </button>
        <span className="pb-3 text-lg">{t("or")}</span>
        <form onSubmit={search} className="flex min-w-0 flex-1 basis-64 flex-col">
          <label htmlFor={`${id}-q`} className="font-semibold">{t("searchLabel")}</label>
          <span className="mt-1 flex border-2 border-ink">
            <input
              id={`${id}-q`}
              name="q"
              inputMode="search"
              autoComplete="postal-code"
              placeholder={t("placeholder")}
              aria-describedby={error ? `${id}-err` : undefined}
              className="h-12 min-w-0 flex-1 bg-limewash px-3 text-lg"
            />
            <button type="submit" disabled={busy !== ""} className="h-12 bg-turmeric px-4 font-bold text-ink disabled:opacity-70">
              {busy === "search" ? t("finding") : t("find")}
            </button>
          </span>
        </form>
        {place ? (
          <button type="button" onClick={() => setEditing(false)} className="h-12 font-semibold underline underline-offset-4">
            {t("cancel")}
          </button>
        ) : null}
      </div>
      {error ? <p id={`${id}-err`} role="alert" className="mt-3 border-l-4 border-chilli pl-3 text-lg font-semibold text-chilli">{error}</p> : null}
      <p className="mt-3 text-base text-ink-soft">{t("privacy")}</p>
    </div>
  );
}

/** "About 12 km away". */
export function Distance({ km, className = "" }: { km?: number; className?: string }) {
  const t = useTranslations("near");
  if (km === undefined) return null;
  return <span className={className}>{km < 1 ? t("under1") : t("kmAway", { km: Math.round(km) })}</span>;
}
