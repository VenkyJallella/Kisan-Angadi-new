"use client";

import { createContext, useContext, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { fetchMe, sendOtp, signOut, useSmsLive, verifyOtp } from "@/lib/api/client";
import { useSession } from "@/lib/api/session";
import { useResource } from "@/lib/api/store";
import { useHydrated } from "@/lib/api/useHydrated";
import type { Farmer } from "@/lib/types";
import { BigButton, FarmInput, WizardFrame } from "./Wizard";
import { EmptyState, ErrorNote } from "@/components/states";
import { useErrorText } from "@/components/useErrorText";

const FarmerContext = createContext<Farmer | null>(null);

/** The signed-in member farmer. Only valid inside <FarmerGate>. */
export function useFarmer(): Farmer {
  const f = useContext(FarmerContext);
  if (!f) throw new Error("useFarmer outside FarmerGate");
  return f;
}

/** Shows its children only to a signed-in member farmer; otherwise sign-in or next steps. */
export function FarmerGate({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const session = useSession();
  const me = useResource(session ? `me:${session.phone}` : null, fetchMe);
  const t = useTranslations("farmer.signIn");
  const c = useTranslations("common");
  const errorText = useErrorText();

  if (!hydrated || (session && me.loading)) return <div className="h-[60vh]" aria-busy="true" />;
  if (!session) return <PhoneSignIn />;
  if (me.error || !me.data) {
    return (
      <div className="px-4 py-10">
        <ErrorNote>{errorText(me.error)}</ErrorNote>
        <button type="button" onClick={me.reload} className="mt-4 h-14 w-full border-2 border-ink text-xl font-bold">{c("retry")}</button>
      </div>
    );
  }
  if (me.data.role !== "farmer" || !me.data.farmer) {
    const pending = me.data.applicationStatus === "waiting" || me.data.applicationStatus === "needs_info";
    return (
      <div className="px-4 py-10">
        <EmptyState
          title={pending ? t("pendingTitle") : t("notMemberTitle")}
          body={pending ? t("pendingBody", { id: me.data.applicationId ?? "" }) : t("notMemberBody")}
          action={
            <div className="grid gap-3">
              {pending ? null : (
                <Link href="/farmer/register" className="grid h-16 place-items-center bg-turmeric text-xl font-bold text-ink">{t("register")}</Link>
              )}
              <button type="button" onClick={() => signOut()} className="h-14 text-lg font-semibold underline underline-offset-4">{t("otherNumber")}</button>
            </div>
          }
        />
      </div>
    );
  }
  return <FarmerContext value={me.data.farmer}>{children}</FarmerContext>;
}

function PhoneSignIn() {
  const t = useTranslations("farmer.signIn");
  const r = useTranslations("farmer.register");
  const smsLive = useSmsLive();
  const c = useTranslations("common");
  const errorText = useErrorText();
  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (step === 0) {
        await sendOtp(phone);
        setStep(1);
      } else {
        await verifyOtp(phone, code);
      }
    } catch (x) {
      setError(errorText(x));
    } finally {
      setBusy(false);
    }
  }

  const errProps = { invalid: !!error, "aria-describedby": error ? "signin-error" : undefined };
  return (
    <form noValidate onSubmit={submit}>
      <WizardFrame
        step={step}
        total={2}
        progressLabel={t("title")}
        question={step === 0 ? r("phoneQ") : r("otpQ", { phone })}
        help={step === 0 ? t("help") : smsLive ? r("otpSent") : <span className="border-l-4 border-ink bg-slot px-2 font-semibold">{r("otpHelp")}</span>}
        onBack={step === 1 ? () => { setStep(0); setCode(""); setError(""); } : undefined}
        backLabel={c("back")}
        action={<BigButton disabled={busy}>{busy ? c("working") : step === 0 ? r("sendCode") : r("verify")}</BigButton>}
      >
        {step === 0 ? (
          <>
            <label htmlFor="s-phone" className="sr-only">{r("phoneQ")}</label>
            <div className="flex">
              <span className="grid h-16 place-items-center border-2 border-r-0 border-ink bg-slot px-3 text-2xl">+91</span>
              <FarmInput id="s-phone" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} className="rate tracking-wider" {...errProps} />
            </div>
          </>
        ) : (
          <>
            <label htmlFor="s-otp" className="sr-only">{r("otpQ", { phone })}</label>
            <FarmInput id="s-otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="rate text-center !text-4xl tracking-[0.4em]" {...errProps} />
          </>
        )}
        {error ? <ErrorNote id="signin-error">{error}</ErrorNote> : null}
        {step === 0 ? (
          <p className="mt-6 text-farm">
            <Link href="/farmer/register" className="font-semibold underline underline-offset-4">{t("register")}</Link>
          </p>
        ) : null}
      </WizardFrame>
    </form>
  );
}
