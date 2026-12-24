"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Field, PHONE_RE, Select, TextArea, TextInput, describedBy } from "@/components/form";
import { ErrorNote, SuccessPanel } from "@/components/states";
import { submitBulkEnquiry } from "@/lib/api/client";
import { useErrorText } from "@/components/useErrorText";

type Values = Record<"business" | "contact" | "phone" | "type" | "crop" | "quantity" | "unit" | "frequency" | "town" | "notes", string>;
const initial: Values = { business: "", contact: "", phone: "", type: "retail", crop: "", quantity: "", unit: "quintal", frequency: "once", town: "", notes: "" };

export function BulkForm() {
  const t = useTranslations("bulk");
  const c = useTranslations("common");
  const [v, setV] = useState<Values>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({});
  const [state, setState] = useState<"idle" | "sending" | "sent" | "offline">("idle");
  const [failure, setFailure] = useState("");
  const errorText = useErrorText();
  const [ref, setRef] = useState("");

  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setV((p) => ({ ...p, [k]: e.target.value }));

  function validate() {
    const e: typeof errors = {};
    for (const k of ["business", "contact", "crop", "town"] as const) if (!v[k].trim()) e[k] = t("required");
    if (!PHONE_RE.test(v.phone)) e.phone = t("phoneInvalid");
    if (!(Number(v.quantity) > 0)) e.quantity = t("qtyInvalid");
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) document.getElementById(`bq-${first}`)?.focus();
    return !first;
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!validate()) return;
    setFailure("");
    setState("sending");
    try {
      const res = await submitBulkEnquiry(v);
      setRef(res.ref);
      setState("sent");
    } catch (err) {
      setFailure(errorText(err));
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div className="mt-6 bg-limewash p-5 text-ink">
        <SuccessPanel title={t("sent", { ref, phone: v.phone })}>
          <button type="button" className="h-14 border-2 border-ink px-5 text-lg font-bold" onClick={() => { setV(initial); setState("idle"); }}>
            {t("another")}
          </button>
        </SuccessPanel>
      </div>
    );
  }

  const field = (k: keyof Values, label: string, input: React.ReactNode, className = "", hint?: string) => (
    <Field id={`bq-${k}`} label={label} hint={hint} error={errors[k]} className={className} dark>
      {input}
    </Field>
  );
  const ib = (k: keyof Values, hint = false) => ({
    id: `bq-${k}`,
    value: v[k],
    onChange: set(k),
    invalid: !!errors[k],
    "aria-describedby": describedBy(`bq-${k}`, { hint, error: !!errors[k] }),
  });

  return (
    <form noValidate onSubmit={submit} className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 sm:grid-cols-2">
      {field("business", t("business"), <TextInput {...ib("business")} autoComplete="organization" />)}
      {field("type", t("type"), (
        <Select {...ib("type")}>
          {(["retail", "hotel", "wholesale", "processor", "other"] as const).map((k) => (
            <option key={k} value={k}>{t(`types.${k}`)}</option>
          ))}
        </Select>
      ))}
      {field("contact", t("contact"), <TextInput {...ib("contact")} autoComplete="name" />)}
      {field("phone", t("phone"), <TextInput {...ib("phone")} type="tel" inputMode="numeric" maxLength={10} autoComplete="tel-national" />)}
      {field("crop", t("crop"), <TextInput {...ib("crop", true)} />, "sm:col-span-2", t("cropHint"))}
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
        {field("quantity", t("quantity"), <TextInput {...ib("quantity")} type="number" inputMode="decimal" min={0} className="rate !text-2xl" />)}
        {field("unit", t("quantityUnit"), (
          <Select {...ib("unit")}>
            {(["kg", "quintal"] as const).map((u) => <option key={u} value={u}>{c(`unitName.${u}`)}</option>)}
            <option value="tonne">{t("tonne")}</option>
          </Select>
        ))}
      </div>
      {field("frequency", t("frequency"), (
        <Select {...ib("frequency")}>
          {(["once", "weekly", "monthly"] as const).map((k) => <option key={k} value={k}>{t(`frequencies.${k}`)}</option>)}
        </Select>
      ))}
      {field("town", t("town"), <TextInput {...ib("town")} autoComplete="address-level2" />, "sm:col-span-2")}
      <Field id="bq-notes" label={t("notes")} className="sm:col-span-2" dark>
        <TextArea id="bq-notes" value={v.notes} onChange={set("notes")} />
      </Field>
      <div className="sm:col-span-2">
        {failure ? <div className="mb-3 bg-limewash px-2 pb-2"><ErrorNote>{failure}</ErrorNote></div> : null}
        <button type="submit" disabled={state === "sending"} className="h-14 w-full bg-turmeric px-6 text-lg font-bold text-ink disabled:opacity-70 sm:w-auto">
          {state === "sending" ? t("sending") : t("submit")}
        </button>
      </div>
    </form>
  );
}
