"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Field, PHONE_RE, Select, TextArea, TextInput, describedBy } from "@/components/form";
import { ErrorNote, SuccessPanel } from "@/components/states";
import { submitContact } from "@/lib/api/client";
import { useErrorText } from "@/components/useErrorText";

export function ContactForm() {
  const t = useTranslations("help");
  const b = useTranslations("bulk");
  const c = useTranslations("common");
  const [v, setV] = useState({ name: "", phone: "", topic: "order", message: "" });
  const [err, setErr] = useState<Record<string, string>>({});
  const [state, setState] = useState<"idle" | "sending" | "sent" | "offline">("idle");
  const [failure, setFailure] = useState("");
  const errorText = useErrorText();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!v.name.trim()) errs.name = b("required");
    if (!PHONE_RE.test(v.phone)) errs.phone = b("phoneInvalid");
    if (!v.message.trim()) errs.message = b("required");
    setErr(errs);
    const first = Object.keys(errs)[0];
    if (first) return document.getElementById(`cf-${first}`)?.focus();
    setFailure("");
    setState("sending");
    try {
      await submitContact(v);
      setState("sent");
    } catch (x) {
      setFailure(errorText(x));
      setState("idle");
    }
  }

  if (state === "sent") return <div className="mt-6"><SuccessPanel title={t("sent")} /></div>;

  return (
    <form noValidate onSubmit={submit} className="mt-6 space-y-5">
      <Field id="cf-name" label={t("name")} error={err.name}>
        <TextInput id="cf-name" autoComplete="name" value={v.name} invalid={!!err.name} aria-describedby={describedBy("cf-name", { error: !!err.name })} onChange={(e) => setV({ ...v, name: e.target.value })} />
      </Field>
      <Field id="cf-phone" label={t("phone")} error={err.phone}>
        <TextInput id="cf-phone" type="tel" inputMode="numeric" maxLength={10} autoComplete="tel-national" value={v.phone} invalid={!!err.phone} aria-describedby={describedBy("cf-phone", { error: !!err.phone })} onChange={(e) => setV({ ...v, phone: e.target.value })} />
      </Field>
      <Field id="cf-topic" label={t("topic")}>
        <Select id="cf-topic" value={v.topic} onChange={(e) => setV({ ...v, topic: e.target.value })}>
          {(["order", "selling", "bulk", "other"] as const).map((k) => <option key={k} value={k}>{t(`topics.${k}`)}</option>)}
        </Select>
      </Field>
      <Field id="cf-message" label={t("message")} error={err.message}>
        <TextArea id="cf-message" value={v.message} aria-invalid={!!err.message || undefined} aria-describedby={describedBy("cf-message", { error: !!err.message })} onChange={(e) => setV({ ...v, message: e.target.value })} />
      </Field>
      {failure ? <ErrorNote>{failure}</ErrorNote> : null}
      <button type="submit" disabled={state === "sending"} className="h-14 bg-turmeric px-6 text-lg font-bold text-ink disabled:opacity-70">
        {state === "sending" ? c("working") : t("send")}
      </button>
    </form>
  );
}
