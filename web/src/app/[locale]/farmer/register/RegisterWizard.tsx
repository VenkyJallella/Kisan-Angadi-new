"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { localeNames, routing, type AppLocale } from "@/i18n/routing";
import {
  ApiError,
  clearRegistration,
  fetchMe,
  loadRegistration,
  saveRegistration,
  sendOtp,
  submitRegistration,
  uploadFile,
  useCodesLive,
  verifyOtp,
  type RegistrationDraft,
} from "@/lib/api/client";
import { useHydrated } from "@/lib/api/useHydrated";
import { getSession } from "@/lib/api/session";
import { shrinkImage } from "@/lib/image";
import { LocationError, locateDevice } from "@/lib/near";
import { useErrorText } from "@/components/useErrorText";
import { pick } from "@/lib/api/format";
import type { Crop } from "@/lib/types";
import { BigButton, FarmInput, WizardFrame } from "@/components/farmer/Wizard";
import { CropPicker } from "@/components/farmer/CropPicker";
import { Choice } from "@/components/form";
import { ErrorNote, SuccessPanel } from "@/components/states";
import { IconCamera } from "@/components/farmer/icons";

const STEPS = ["email", "otp", "lang", "name", "phone", "place", "crops", "bank", "docs", "review"] as const;

export function RegisterWizard({ crops }: { crops: Crop[] }) {
  const hydrated = useHydrated();
  if (!hydrated) return <div className="h-[60vh]" aria-busy="true" />;
  return <Wizard crops={crops} />;
}

function Wizard({ crops }: { crops: Crop[] }) {
  const t = useTranslations("farmer.register");
  const s = useTranslations("farmer.signIn");
  const c = useTranslations("common");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const [d, setD] = useState<RegistrationDraft>(() => loadRegistration() ?? { step: 0 });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [otp, setOtp] = useState("");
  const [appId, setAppId] = useState(d.applicationId ?? "");
  const [member, setMember] = useState(false);
  // An application from this email is already with staff: its number.
  const [applied, setApplied] = useState("");
  const errorText = useErrorText();
  const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);
  const codesLive = useCodesLive();
  const [gps, setGps] = useState<"" | "busy" | "denied" | "failed">("");

  async function useFarmLocation() {
    setGps("busy");
    try {
      const p = await locateDevice();
      update({ lat: p.lat, lng: p.lng });
      setGps("");
    } catch (x) {
      setGps(x instanceof LocationError && x.message === "denied" ? "denied" : "failed");
    }
  }

  async function pickDoc(k: "id" | "land" | "bank", file: File) {
    setError("");
    setUploadingDoc(k);
    try {
      const id = await uploadFile(await shrinkImage(file, 2400, 0.9), "doc");
      update({ docs: { ...d.docs, [k]: id } });
    } catch (x) {
      setError(errorText(x));
    } finally {
      setUploadingDoc(null);
    }
  }

  const step = Math.min(d.step ?? 0, STEPS.length - 1);
  const key = STEPS[step];

  function update(patch: Partial<RegistrationDraft>) {
    const next = { ...d, ...patch };
    setD(next);
    saveRegistration(next);
  }
  const go = (n: number) => {
    setError("");
    update({ step: n });
  };

  async function next(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      switch (key) {
        case "email":
          setBusy(true);
          await sendOtp(d.email ?? "");
          return go(step + 1);
        case "otp":
          setBusy(true);
          {
            const session = await verifyOtp(d.email ?? "", otp);
            if (session.role !== "applicant") return setMember(true);
            const me = await fetchMe();
            if (me.applicationStatus === "waiting") return setApplied(me.applicationId ?? "");
          }
          update({ verified: true, step: step + 1 });
          return;
        case "lang":
          return go(step + 1);
        case "name":
          if (!d.name?.trim()) return setError(t("required"));
          return go(step + 1);
        case "phone":
          if (!/^[6-9]\d{9}$/.test(d.phone ?? "")) return setError(t("phoneInvalid"));
          return go(step + 1);
        case "place":
          if (!d.village?.trim() || !d.district?.trim() || !d.state?.trim()) return setError(t("required"));
          if (!/^[1-9]\d{5}$/.test(d.pincode ?? "")) return setError(t("pinInvalid"));
          return go(step + 1);
        case "crops":
          if (!d.crops?.length) return setError(t("required"));
          return go(step + 1);
        case "bank":
          if (!d.upi?.trim() && !(d.bankAccount?.trim() && d.ifsc?.trim())) return setError(t("payInvalid"));
          return go(step + 1);
        case "docs":
          return go(step + 1);
        case "review": {
          if (getSession()?.email !== d.email?.trim().toLowerCase()) {
            update({ step: 0, verified: false });
            return setError(t("signInAgain"));
          }
          setBusy(true);
          const res = await submitRegistration(d);
          setAppId(res.applicationId);
          return;
        }
      }
    } catch (x) {
      if (x instanceof ApiError && x.status === 401) {
        update({ step: 0, verified: false });
        setError(t("signInAgain"));
      } else if (x instanceof ApiError && x.code === "already_member") setMember(true);
      else if (x instanceof ApiError && x.code === "already_applied") setApplied(x.message.match(/A-\d+/)?.[0] ?? "");
      else setError(errorText(x));
    } finally {
      setBusy(false);
    }
  }

  if (member || applied) {
    // Not a success: this email can't register again. Say why, and what to do instead.
    return (
      <div className="mx-auto max-w-xl px-4 py-10">
        <div role="alert" className="border-l-8 border-chilli bg-white px-5 py-6">
          <p className="text-2xl font-bold [font-stretch:105%]">{t("emailTaken")}</p>
          <p className="measure mt-2 text-farm">{member ? t("alreadyMember") : t("alreadyApplied", { id: applied || "A-…" })}</p>
          <div className="mt-6 grid gap-3">
            <Link href="/farmer" className="grid h-14 w-full place-items-center bg-turmeric text-xl font-bold text-ink">{t("doneCta")}</Link>
            <button
              type="button"
              onClick={() => { setMember(false); setApplied(""); setOtp(""); update({ step: 0, verified: false, email: "" }); }}
              className="h-14 px-2 text-lg font-semibold underline underline-offset-4"
            >
              {t("useOtherEmail")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (appId || d.submitted) {
    return (
      <div className="px-4 py-10">
        <SuccessPanel title={t("doneTitle")} body={t("doneBody", { id: appId || "A-…" })}>
          <Link href="/farmer" className="grid h-16 w-full place-items-center bg-turmeric text-xl font-bold text-ink">{t("doneCta")}</Link>
          <button type="button" onClick={() => { clearRegistration(); setAppId(""); setD({ step: 0 }); }} className="h-14 px-2 text-lg font-semibold underline underline-offset-4">
            {t("startOver")}
          </button>
        </SuccessPanel>
      </div>
    );
  }

  const questions: Record<(typeof STEPS)[number], string> = {
    email: t("emailQ"),
    phone: t("phoneQ"),
    otp: t("otpQ", { email: d.email ?? "" }),
    lang: t("langQ"),
    name: t("nameQ"),
    place: t("placeQ"),
    crops: t("cropsQ"),
    bank: t("bankQ"),
    docs: t("docsQ"),
    review: t("reviewQ"),
  };
  const helps: Partial<Record<(typeof STEPS)[number], React.ReactNode>> = {
    email: t("emailHelp"),
    phone: t("phoneHelp"),
    otp: codesLive ? t("otpSent") : <span className="border-l-4 border-ink bg-slot px-2 font-semibold">{t("otpHelp")}</span>,
    name: t("nameHelp"),
    crops: t("cropsHelp"),
    docs: t("docsHelp"),
  };
  const actionLabel =
    key === "email" ? t("sendCode") : key === "otp" ? t("verify") : key === "review" ? (busy ? t("submitting") : t("submit")) : busy ? c("working") : c("continue");

  const err = error ? <ErrorNote id="reg-error">{error}</ErrorNote> : null;
  const errProps = { invalid: !!error, "aria-describedby": error ? "reg-error" : undefined };

  return (
    <form noValidate onSubmit={next}>
      <WizardFrame
        step={step}
        total={STEPS.length}
        progressLabel={`${t("progress", { step: step + 1, total: STEPS.length })}. ${t("saved")}`}
        question={questions[key]}
        help={helps[key]}
        onBack={step > 0 ? () => go(step - 1) : undefined}
        backLabel={c("back")}
        action={<BigButton disabled={busy}>{actionLabel}</BigButton>}
      >
        {key === "email" && (
          <>
            <label htmlFor="r-email" className="sr-only">{t("emailQ")}</label>
            <FarmInput id="r-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="name@gmail.com" value={d.email ?? ""} onChange={(e) => update({ email: e.target.value.trim() })} {...errProps} />
            {err}
            <p className="mt-6 text-farm">
              {s("haveAccount")}{" "}
              <Link href="/farmer/sign-in" className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4">{s("signIn")}</Link>
            </p>
          </>
        )}

        {key === "phone" && (
          <>
            <label htmlFor="r-phone" className="sr-only">{t("phoneQ")}</label>
            <div className="flex">
              <span className="grid h-16 place-items-center border-2 border-r-0 border-ink bg-slot px-3 text-2xl">+91</span>
              <FarmInput id="r-phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={d.phone ?? ""} onChange={(e) => update({ phone: e.target.value.replace(/\D/g, "") })} className="rate tracking-wider" {...errProps} />
            </div>
            {err}
          </>
        )}

        {key === "otp" && (
          <>
            <label htmlFor="r-otp" className="sr-only">{questions.otp}</label>
            <FarmInput id="r-otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} className="rate text-center !text-4xl tracking-[0.4em]" {...errProps} />
            {err}
            <button type="button" className="mt-4 h-12 font-semibold underline underline-offset-4" onClick={() => { setOtp(""); setError(""); sendOtp(d.email ?? "").catch((x) => setError(errorText(x))); }}>
              {t("resend")}
            </button>
          </>
        )}

        {key === "lang" && (
          <div className="space-y-3">
            {routing.locales.map((l) => (
              <Choice
                key={l}
                name="lang"
                value={l}
                checked={(d.language ?? locale) === l}
                onChange={() => {
                  update({ language: l });
                  if (l !== locale) router.replace(pathname, { locale: l });
                }}
              >
                <span lang={l} className="text-2xl font-bold">{localeNames[l]}</span>
              </Choice>
            ))}
          </div>
        )}

        {key === "name" && (
          <>
            <label htmlFor="r-name" className="sr-only">{t("nameQ")}</label>
            <FarmInput id="r-name" autoComplete="name" value={d.name ?? ""} onChange={(e) => update({ name: e.target.value })} {...errProps} />
            {err}
          </>
        )}

        {key === "place" && (
          <div className="space-y-5">
            {(["village", "mandal", "district", "state"] as const).map((f) => (
              <div key={f}>
                <label htmlFor={`r-${f}`} className="block text-xl font-semibold">{t(f)}</label>
                <FarmInput id={`r-${f}`} className="mt-2" value={d[f] ?? ""} onChange={(e) => update({ [f]: e.target.value })} invalid={!!error && f !== "mandal" && !d[f]?.trim()} aria-describedby={error ? "reg-error" : undefined} />
              </div>
            ))}
            <div>
              <label htmlFor="r-pincode" className="block text-xl font-semibold">{t("pincode")}</label>
              <FarmInput id="r-pincode" className="rate mt-2 tracking-wider" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={d.pincode ?? ""} onChange={(e) => update({ pincode: e.target.value.replace(/\D/g, "") })} invalid={!!error && !/^[1-9]\d{5}$/.test(d.pincode ?? "")} aria-describedby={error ? "reg-error" : undefined} />
            </div>
            <div className="border-t-2 border-ink pt-5">
              {d.lat != null && d.lng != null ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-l-4 border-leaf bg-slot px-4 py-3">
                  <p className="text-xl font-semibold text-leaf" role="status">{t("farmLocated")}</p>
                  <button type="button" onClick={() => update({ lat: undefined, lng: undefined })} className="h-12 px-2 text-lg font-semibold underline underline-offset-4">
                    {t("farmGpsRemove")}
                  </button>
                </div>
              ) : (
                <button type="button" onClick={useFarmLocation} disabled={gps === "busy"} className="flex min-h-14 w-full items-center justify-center border-2 border-ink px-4 text-xl font-bold disabled:opacity-60">
                  {gps === "busy" ? t("farmLocating") : t("farmGps")}
                </button>
              )}
              <p className="mt-2 text-lg text-ink-soft">{t("farmGpsHelp")}</p>
              {gps === "denied" || gps === "failed" ? <p className="mt-2 border-l-4 border-turmeric pl-3 text-lg">{t(gps === "denied" ? "farmGpsDenied" : "farmGpsFailed")}</p> : null}
            </div>
            {err}
          </div>
        )}

        {key === "crops" && (
          <>
            <CropPicker
              crops={crops}
              name="crops"
              legend={t("cropsQ")}
              multiple
              selected={d.crops ?? []}
              onToggle={(k) => update({ crops: d.crops?.includes(k) ? d.crops.filter((x) => x !== k) : [...(d.crops ?? []), k] })}
            />
            {err}
          </>
        )}

        {key === "bank" && (
          <div className="space-y-5">
            <div>
              <label htmlFor="r-upi" className="block text-xl font-semibold">{t("upi")}</label>
              <FarmInput id="r-upi" className="mt-2" autoCapitalize="none" placeholder="name@bank" value={d.upi ?? ""} onChange={(e) => update({ upi: e.target.value })} {...errProps} />
            </div>
            <p className="border-t-2 border-ink pt-4 text-xl font-bold">{t("orBank")}</p>
            <div>
              <label htmlFor="r-acc" className="block text-xl font-semibold">{t("account")}</label>
              <FarmInput id="r-acc" className="rate mt-2" inputMode="numeric" value={d.bankAccount ?? ""} onChange={(e) => update({ bankAccount: e.target.value.replace(/\D/g, "") })} />
            </div>
            <div>
              <label htmlFor="r-ifsc" className="block text-xl font-semibold">{t("ifsc")}</label>
              <FarmInput id="r-ifsc" className="stencil mt-2" autoCapitalize="characters" maxLength={11} value={d.ifsc ?? ""} onChange={(e) => update({ ifsc: e.target.value.toUpperCase() })} />
            </div>
            {err}
          </div>
        )}

        {key === "docs" && (
          <div className="space-y-3">
            {(["id", "land", "bank"] as const).map((k) => (
              <DocPicker
                key={k}
                id={`doc-${k}`}
                label={t(k === "id" ? "docId" : k === "land" ? "docLand" : "docBank")}
                status={uploadingDoc === k ? t("docUploading") : d.docs?.[k] ? t("docAdded") : undefined}
                done={!!d.docs?.[k] && uploadingDoc !== k}
                disabled={uploadingDoc !== null}
                addLabel={t("addPhoto")}
                replaceLabel={t("replace")}
                onPick={(file) => pickDoc(k, file)}
              />
            ))}
            {err}
          </div>
        )}

        {key === "review" && (
          <>
            <dl className="border-t-2 border-ink">
              {(
                [
                  [t("emailQ"), d.email, 0],
                  [t("langQ"), localeNames[(d.language ?? locale) as AppLocale], 2],
                  [t("nameQ"), d.name, 3],
                  [t("phoneQ"), d.phone ? `+91 ${d.phone}` : "", 4],
                  [t("placeQ"), [d.village, d.mandal, d.district, d.state, d.pincode].filter(Boolean).join(", ") + (d.lat != null ? `. ${t("farmLocated")}` : ""), 5],
                  [t("cropsQ"), (d.crops ?? []).map((k) => pick(crops.find((x) => x.key === k)!.name, locale)).join(", "), 6],
                  [t("bankQ"), d.upi || (d.bankAccount ? `A/c ••${d.bankAccount.slice(-4)}, ${d.ifsc}` : ""), 7],
                  [t("docsQ"), Object.values(d.docs ?? {}).filter(Boolean).length + " / 3", 8],
                ] as [string, string | undefined, number][]
              ).map(([q, a, s]) => (
                <div key={q} className="flex items-start justify-between gap-3 border-b-2 border-ink py-3">
                  <div className="min-w-0">
                    <dt className="text-base text-ink-soft">{q}</dt>
                    <dd className="text-xl font-semibold break-words">{a || "—"}</dd>
                  </div>
                  <button type="button" onClick={() => go(s)} className="h-12 shrink-0 px-2 font-semibold underline underline-offset-4">
                    {c("edit")}
                  </button>
                </div>
              ))}
            </dl>
            {err}
          </>
        )}
      </WizardFrame>
    </form>
  );
}

function DocPicker({
  id,
  label,
  status,
  done,
  disabled,
  addLabel,
  replaceLabel,
  onPick,
}: {
  id: string;
  label: string;
  status?: string;
  done: boolean;
  disabled: boolean;
  addLabel: string;
  replaceLabel: string;
  onPick: (file: File) => void;
}) {
  return (
    <div className={`flex items-center gap-4 border-2 p-3 ${done ? "border-leaf" : "border-ink"}`}>
      <span className={done ? "text-leaf" : "text-ink"}><IconCamera /></span>
      <div className="min-w-0 flex-1">
        <p className="text-xl font-semibold">{label}</p>
        {status ? <p role="status" className={`text-lg ${done ? "text-leaf" : ""}`}>{status}</p> : null}
      </div>
      <label htmlFor={id} className={`grid h-12 shrink-0 cursor-pointer place-items-center border-2 border-ink px-3 font-semibold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-turmeric ${disabled ? "pointer-events-none opacity-60" : ""}`}>
        {done ? replaceLabel : addLabel}
        <input
          id={id}
          type="file"
          accept="image/*,application/pdf"
          disabled={disabled}
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) onPick(f);
          }}
        />
      </label>
    </div>
  );
}
