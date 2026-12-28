"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { fetchMe, sendOtp, signOut, useCodesLive, verifyOtp } from "@/lib/api/client";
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
  const me = useResource(session ? `me:${session.email ?? session.token.slice(0, 8)}` : null, fetchMe);
  const t = useTranslations("farmer.signIn");
  const c = useTranslations("common");
  const errorText = useErrorText();
  const path = usePathname();

  if (!hydrated || (session && me.loading)) return <div className="h-[60vh]" aria-busy="true" />;
  // The app's front door offers both ways in; deeper links go straight to sign-in and then open.
  if (!session) return path === "/farmer" ? <FarmerStart /> : <EmailSignIn />;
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

/** First screen of the farmer app when signed out: sign in, or register. */
function FarmerStart() {
  const t = useTranslations("farmer.signIn");
  const n = useTranslations("farmer.nav");
  return (
    <div className="mx-auto w-full max-w-xl px-4 pt-8 pb-10 sm:px-0">
      <h1 className="text-2xl leading-tight font-bold [font-stretch:105%] sm:text-3xl">{t("startTitle")}</h1>
      <div className="mt-6 divide-y divide-rule border border-rule bg-white">
        <section aria-labelledby="start-signin" className="p-4 sm:p-6">
          <h2 id="start-signin" className="text-xl font-bold">{t("haveAccount")}</h2>
          <p className="mt-1 text-farm text-ink-soft">{t("help")}</p>
          <Link href="/farmer/sign-in" className="mt-4 grid min-h-14 place-items-center bg-turmeric px-4 py-2 text-center text-xl font-bold text-ink">{t("signIn")}</Link>
        </section>
        <section aria-labelledby="start-register" className="p-4 sm:p-6">
          <h2 id="start-register" className="text-xl font-bold">{t("newHere")}</h2>
          <p className="mt-1 text-farm text-ink-soft">{t("newHereBody")}</p>
          <Link href="/farmer/register" className="mt-4 grid min-h-14 place-items-center border-2 border-ink px-4 py-2 text-center text-xl font-bold hover:bg-ink hover:text-limewash">{t("register")}</Link>
        </section>
      </div>
      <Link href="/" className="mt-6 inline-flex min-h-12 items-center text-farm font-semibold text-ink-soft underline underline-offset-4">{n("shop")}</Link>
    </div>
  );
}

/** /farmer/sign-in: the email sign-in, then on to the farmer home. */
export function FarmerSignIn() {
  const hydrated = useHydrated();
  const session = useSession();
  const router = useRouter();
  useEffect(() => {
    if (hydrated && session) router.replace("/farmer");
  }, [hydrated, session, router]);
  if (!hydrated || session) return <div className="h-[60vh]" aria-busy="true" />;
  return <EmailSignIn />;
}

function EmailSignIn() {
  const t = useTranslations("farmer.signIn");
  const n = useTranslations("farmer.nav");
  const r = useTranslations("farmer.register");
  const codesLive = useCodesLive();
  const c = useTranslations("common");
  const errorText = useErrorText();
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (step === 0) {
        await sendOtp(email);
        setStep(1);
      } else {
        await verifyOtp(email, code);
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
        question={step === 0 ? r("emailQ") : r("otpQ", { email })}
        help={step === 0 ? t("help") : codesLive ? r("otpSent") : <span className="border-l-4 border-ink bg-slot px-2 font-semibold">{r("otpHelp")}</span>}
        onBack={step === 1 ? () => { setStep(0); setCode(""); setError(""); } : undefined}
        backLabel={c("back")}
        action={<BigButton disabled={busy}>{busy ? c("working") : step === 0 ? r("sendCode") : r("verify")}</BigButton>}
      >
        {step === 0 ? (
          <>
            <label htmlFor="s-email" className="sr-only">{r("emailQ")}</label>
            <FarmInput id="s-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="name@gmail.com" value={email} onChange={(e) => setEmail(e.target.value.trim())} {...errProps} />
          </>
        ) : (
          <>
            <label htmlFor="s-otp" className="sr-only">{r("otpQ", { email })}</label>
            <FarmInput id="s-otp" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="rate text-center !text-4xl tracking-[0.4em]" {...errProps} />
          </>
        )}
        {error ? <ErrorNote id="signin-error">{error}</ErrorNote> : null}
        {step === 0 ? (
          <p className="mt-6 flex flex-col items-start gap-1 text-farm">
            <Link href="/farmer/register" className="inline-flex min-h-12 items-center font-semibold underline underline-offset-4">{t("register")}</Link>
            <Link href="/" className="inline-flex min-h-12 items-center font-semibold text-ink-soft underline underline-offset-4">{n("shop")}</Link>
          </p>
        ) : null}
      </WizardFrame>
    </form>
  );
}
