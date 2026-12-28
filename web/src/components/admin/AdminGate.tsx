"use client";

import { useState } from "react";
import { ApiError, OfflineError, sendOtp, signOut, useCodesLive, ValidationError, verifyOtp } from "@/lib/api/client";
import { useSession } from "@/lib/api/session";
import { useHydrated } from "@/lib/api/useHydrated";
import { ErrorNote } from "@/components/states";
import { ActionButton } from "./ui";

/** English-only errors for the staff console. */
export function staffError(e: unknown): string {
  if (e instanceof OfflineError) return "You're offline. Nothing was saved.";
  if (e instanceof ValidationError) return e.message === "email" ? "Enter an email address like name@gmail.com." : "Check the highlighted fields.";
  if (e instanceof ApiError) {
    if (e.code === "unreachable") return "The API isn't responding. Is it running?";
    return e.message;
  }
  return "Something went wrong. Try again.";
}

/** Shows the console only to a staff session. */
export function AdminGate({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const session = useSession();
  if (!hydrated) return <div aria-busy="true" className="h-96" />;
  if (session?.role === "staff") return <>{children}</>;
  if (session) {
    return (
      <div className="max-w-lg py-10">
        <h1 className="text-3xl font-bold">Staff only</h1>
        <p className="mt-2 text-lg">{session.email ?? "This account"} is signed in, but it is not a staff account.</p>
        <ActionButton tone="primary" onClick={() => signOut()}>Sign out and use another email</ActionButton>
      </div>
    );
  }
  return <StaffSignIn />;
}

function StaffSignIn() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const codesLive = useCodesLive();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (!sent) {
        await sendOtp(email);
        setSent(true);
      } else {
        await verifyOtp(email, code);
      }
    } catch (x) {
      setError(x instanceof ApiError && x.code.startsWith("otp_") ? `${x.message}` : staffError(x));
    } finally {
      setBusy(false);
    }
  }

  const input = "h-12 w-full border-2 border-ink bg-limewash px-3 text-lg";
  return (
    <form onSubmit={submit} noValidate className="max-w-md py-10">
      <h1 className="text-3xl font-bold">Staff sign-in</h1>
      <p className="mt-2 text-lg text-ink-soft">Use the email registered as a staff account.</p>
      <label htmlFor="st-email" className="mt-6 block font-semibold">Email</label>
      <input id="st-email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} disabled={sent} onChange={(e) => setEmail(e.target.value.trim())} className={input} />
      {sent ? (
        <>
          <label htmlFor="st-code" className="mt-4 block font-semibold">Code from the email</label>
          <input id="st-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className={`${input} rate tracking-[0.3em]`} />
          <p className="mt-2 border-l-4 border-ink bg-slot px-2 font-semibold">
            {codesLive ? "We've emailed you a 6-digit code. Check spam if it isn't in the inbox." : "Mocked in development: the code is 123456."}
          </p>
        </>
      ) : null}
      {error ? <ErrorNote>{error}</ErrorNote> : null}
      <div className="mt-5 flex gap-2">
        <ActionButton tone="primary" type="submit" disabled={busy}>{busy ? "Working…" : sent ? "Sign in" : "Send code"}</ActionButton>
        {sent ? <ActionButton onClick={() => { setSent(false); setCode(""); setError(""); }}>Change email</ActionButton> : null}
      </div>
    </form>
  );
}
