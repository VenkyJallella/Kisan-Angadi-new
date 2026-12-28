"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ValidationError, createListing, fileUrl, uploadFile } from "@/lib/api/client";
import { shrinkImage } from "@/lib/image";
import { useHydrated } from "@/lib/api/useHydrated";
import { formatDate, pick } from "@/lib/api/format";
import type { Crop, Unit } from "@/lib/types";
import { useFarmer } from "@/components/farmer/FarmerGate";
import { useErrorText } from "@/components/useErrorText";
import { BigButton, FarmInput, WizardFrame } from "@/components/farmer/Wizard";
import { CropPicker } from "@/components/farmer/CropPicker";
import { Choice } from "@/components/form";
import { ErrorNote, SuccessPanel } from "@/components/states";
import { IconCamera } from "@/components/farmer/icons";
import { Rate } from "@/components/Rate";
import { PhotoSlot } from "@/components/PhotoSlot";
import { useQtyLabel } from "@/components/Qty";

const STEPS = ["photo", "crop", "qty", "price", "date", "preview"] as const;
const DRAFT = "ka:add:draft";

interface Draft {
  step: number;
  /** The uploaded photo, so a reopened draft keeps it. */
  photoId?: string;
  cropKey?: string;
  quantity?: number;
  unit?: Unit;
  price?: number;
  date?: string;
}

function isoDaysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

export function AddProduceWizard({ crops }: { crops: Crop[] }) {
  const hydrated = useHydrated();
  if (!hydrated) return <div className="h-[60vh]" aria-busy="true" />;
  return <Wizard crops={crops} />;
}

function Wizard({ crops }: { crops: Crop[] }) {
  const farmer = useFarmer();
  const errorText = useErrorText();
  const t = useTranslations("farmer.add");
  const c = useTranslations("common");
  const locale = useLocale();
  const qty = useQtyLabel();
  const [d, setD] = useState<Draft>(() => {
    try {
      return JSON.parse(localStorage.getItem(DRAFT) ?? "") as Draft;
    } catch {
      return { step: 0 };
    }
  });
  const [photoUrl, setPhotoUrl] = useState<string>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);

  const step = Math.min(d.step, STEPS.length - 1);
  const key = STEPS[step];
  const crop = crops.find((x) => x.key === d.cropKey);
  const unit: Unit = d.unit ?? crop?.defaultUnit ?? "kg";

  function update(patch: Partial<Draft>) {
    const next = { ...d, ...patch };
    setD(next);
    localStorage.setItem(DRAFT, JSON.stringify(next));
  }
  const go = (n: number) => {
    setError("");
    update({ step: n });
  };

  async function next(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (key === "crop" && !d.cropKey) return setError(t("cropInvalid"));
    if (key === "qty" && !(Number(d.quantity) > 0)) return setError(t("qtyInvalid"));
    if (key === "price" && !(Number(d.price) > 0)) return setError(t("priceInvalid"));
    if (key !== "preview") return go(step + 1);
    try {
      setBusy(true);
      await createListing({
        cropKey: crop!.key,
        quantity: Number(d.quantity),
        unit,
        price: Number(d.price),
        harvestedOn: d.date ?? isoDaysAgo(0),
        photoIds: d.photoId ? [d.photoId] : [],
      });
      localStorage.removeItem(DRAFT);
      setDone(true);
    } catch (x) {
      setError(x instanceof ValidationError ? (x.message === "price" ? t("priceInvalid") : t("qtyInvalid")) : errorText(x));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="px-4 py-10">
        <SuccessPanel title={t("doneTitle")} body={t("doneBody")}>
          <button type="button" onClick={() => { setDone(false); setPhotoUrl(undefined); update({ step: 0, photoId: undefined, cropKey: undefined, quantity: undefined, price: undefined, unit: undefined, date: undefined }); }} className="h-16 w-full bg-turmeric text-xl font-bold text-ink">
            {t("addAnother")}
          </button>
          <Link href="/farmer/produce" className="grid h-16 w-full place-items-center border-2 border-ink text-xl font-bold">
            {t("seeProduce")}
          </Link>
        </SuccessPanel>
      </div>
    );
  }

  const unitName = c(`unitName.${unit}`);
  const questions = {
    photo: t("photoQ"),
    crop: t("cropQ"),
    qty: t("qtyQ"),
    price: t("priceQ", { unit: unitName }),
    date: t("dateQ"),
    preview: t("previewQ"),
  };
  const help = {
    photo: (
      <>
        {t("photoHelp")}
      </>
    ),
    price: t("priceHelp"),
  } as Partial<Record<(typeof STEPS)[number], React.ReactNode>>;
  const err = error ? <ErrorNote id="add-error">{error}</ErrorNote> : null;
  const today = isoDaysAgo(0);
  const yesterday = isoDaysAgo(1);
  const dateChoice = !d.date || d.date === today ? "today" : d.date === yesterday ? "yesterday" : "other";

  return (
    <form noValidate onSubmit={next}>
      <WizardFrame
        step={step}
        total={STEPS.length}
        progressLabel={t("progress", { step: step + 1, total: STEPS.length })}
        question={questions[key]}
        help={help[key]}
        onBack={step > 0 ? () => go(step - 1) : undefined}
        backLabel={c("back")}
        action={
          <BigButton disabled={busy || uploading}>
            {key === "preview" ? (busy ? t("publishing") : t("publish")) : uploading ? t("uploading") : key === "photo" && !d.photoId ? t("skipPhoto") : c("continue")}
          </BigButton>
        }
      >
        {key === "photo" && (
          <label htmlFor="add-photo" className="block cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-turmeric">
            {photoUrl || d.photoId ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoUrl ?? fileUrl(d.photoId!)} alt={t("photoAlt")} className={`aspect-[4/3] w-full border-b-[12px] border-ink object-cover ${uploading ? "opacity-60" : ""}`} />
            ) : (
              <span className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 border-2 border-dashed border-enamel bg-slot text-xl font-bold text-enamel hover:bg-rule">
                <IconCamera />
                {t("photoQ")}
              </span>
            )}
            {d.photoId && !uploading ? <span className="mt-2 block text-lg font-semibold underline">{t("photoChange")}</span> : null}
            <input
              id="add-photo"
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setError("");
                setPhotoUrl(URL.createObjectURL(f));
                setUploading(true);
                try {
                  update({ photoId: await uploadFile(await shrinkImage(f), "photo") });
                } catch (x) {
                  setPhotoUrl(undefined);
                  update({ photoId: undefined });
                  setError(errorText(x));
                } finally {
                  setUploading(false);
                }
              }}
            />
          </label>
        )}
        {key === "photo" ? err : null}

        {key === "crop" && (
          <>
            <CropPicker crops={crops} name="crop" legend={t("cropQ")} multiple={false} selected={d.cropKey ? [d.cropKey] : []} onToggle={(k) => update({ cropKey: k, unit: undefined })} />
            {err}
          </>
        )}

        {key === "qty" && (
          <div className="space-y-5">
            <label htmlFor="add-qty" className="sr-only">{t("qtyQ")}</label>
            <FarmInput id="add-qty" type="number" inputMode="decimal" min={0} value={d.quantity ?? ""} onChange={(e) => update({ quantity: Number(e.target.value) || undefined })} className="rate !h-20 !text-5xl" invalid={!!error} aria-describedby={error ? "add-error" : undefined} />
            {err}
            <fieldset>
              <legend className="mb-2 text-xl font-semibold">{t("unit")}</legend>
              <div className="grid grid-cols-2 gap-2">
                {(["kg", "quintal", "dozen", "piece"] as Unit[]).map((u) => (
                  <Choice key={u} name="unit" value={u} checked={unit === u} onChange={() => update({ unit: u })}>
                    <span className="text-xl font-bold">{c(`unitName.${u}`)}</span>
                  </Choice>
                ))}
              </div>
            </fieldset>
          </div>
        )}

        {key === "price" && (
          <>
            <label htmlFor="add-price" className="sr-only">{questions.price}</label>
            <div className="flex items-stretch">
              <span className="rate grid h-20 place-items-center border-2 border-r-0 border-ink bg-slot px-4 text-5xl">₹</span>
              <FarmInput id="add-price" type="number" inputMode="numeric" min={0} value={d.price ?? ""} onChange={(e) => update({ price: Number(e.target.value) || undefined })} className="rate !h-20 !text-5xl" invalid={!!error} aria-describedby={error ? "add-error" : undefined} />
            </div>
            <p className="mt-2 text-xl font-semibold">{c(`per.${unit}`)}</p>
            {err}
          </>
        )}

        {key === "date" && (
          <div className="space-y-2">
            <Choice name="date" value="today" checked={dateChoice === "today"} onChange={() => update({ date: today })}>
              <span className="text-xl font-bold">{t("today")}</span>
            </Choice>
            <Choice name="date" value="yesterday" checked={dateChoice === "yesterday"} onChange={() => update({ date: yesterday })}>
              <span className="text-xl font-bold">{t("yesterday")}</span>
            </Choice>
            <Choice name="date" value="other" checked={dateChoice === "other"} onChange={() => update({ date: isoDaysAgo(2) })}>
              <span className="text-xl font-bold">{t("otherDay")}</span>
            </Choice>
            {dateChoice === "other" ? (
              <div className="pt-3">
                <label htmlFor="add-date" className="sr-only">{t("dateQ")}</label>
                <FarmInput id="add-date" type="date" max={today} value={d.date} onChange={(e) => update({ date: e.target.value })} />
              </div>
            ) : null}
          </div>
        )}

        {key === "preview" && crop && (
          <div>
            <div className="border-2 border-ink">
              {photoUrl || d.photoId ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoUrl ?? fileUrl(d.photoId!)} alt="" className="aspect-[4/3] w-full border-b-[12px] border-ink object-cover" />
              ) : (
                <PhotoSlot hint={`${crop.name.en.toLowerCase()} as harvested`} className="aspect-[4/3] border-b-[12px] border-ink" />
              )}
              <div className="border-l-2 border-ink p-4">
                <p className="text-2xl font-bold">{pick(crop.name, locale)}</p>
                <p className="text-farm text-ink-soft">{c("from", { qty: qty(Number(d.quantity), unit), place: farmer.district })}</p>
                <Rate price={Number(d.price)} unit={unit} size="lg" className="mt-1" />
                <p className="mt-1 text-farm">{c("harvested", { date: formatDate(d.date ?? today, locale) })}</p>
              </div>
            </div>
            {err}
          </div>
        )}
      </WizardFrame>
    </form>
  );
}
