import type { Listing, Localized, Unit } from "../types";
import { PUBLIC_API_URL } from "./http";

/** Business terms set in the API (KA_COMMISSION_PERCENT, KA_PAYOUT_DAYS), shown on the site. */
export interface PublicSettings {
  commissionPercent: number;
  payoutDays: number;
  paymentHoldMinutes: number;
  /** The least any order pays for delivery, in rupees. */
  deliveryMinFee?: number;
  /** Sign-in codes are emailed; otherwise the development code (123456) works. */
  codesLive?: boolean;
}

/** Fills {commission} and {payoutDays} in text taken with t.raw() (lists of steps, FAQs, policies). */
export function withTerms<T>(value: T, s: PublicSettings): T {
  const json = JSON.stringify(value)
    .replaceAll("{commission}", String(s.commissionPercent))
    .replaceAll("{payoutDays}", String(s.payoutDays));
  return JSON.parse(json) as T;
}

/** Where an uploaded photo is served (photos are public). */
export const photoUrl = (id: string) => `${PUBLIC_API_URL}/files/${id}`;

/** A listing's photos as URLs; empty when the farmer added none. */
export const listingPhotos = (l: Pick<Listing, "photoIds">) => (l.photoIds ?? []).map(photoUrl);

/** Reference "today" for sample data, so prerendered pages stay stable. */
export const SAMPLE_TODAY = "2026-12-24";

export function approxKg(l: Pick<Listing, "quantity" | "unit">): number {
  const perUnit: Record<Unit, number> = { kg: 1, quintal: 100, dozen: 1.5, piece: 0.5, litre: 1 };
  return l.quantity * perUnit[l.unit];
}

export function formatNumber(n: number, locale = "en"): string {
  return new Intl.NumberFormat(locale === "en" ? "en-IN" : `${locale}-IN`).format(n);
}

export function formatRupees(n: number, locale = "en"): string {
  return formatNumber(n, locale);
}

export function pick(text: Localized, locale: string): string {
  return (text as Record<string, string | undefined>)[locale] ?? text.en;
}

export function daysBetween(fromIso: string, toIso = SAMPLE_TODAY): number {
  const ms = new Date(toIso).getTime() - new Date(fromIso.slice(0, 10)).getTime();
  return Math.round(ms / 86_400_000);
}

export function formatDate(iso: string, locale = "en", opts?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale === "en" ? "en-IN" : `${locale}-IN`, {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
    ...opts,
  }).format(new Date(iso));
}

export function todayLabel(locale = "en"): string {
  return new Intl.DateTimeFormat(locale === "en" ? "en-IN" : `${locale}-IN`, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Kolkata",
  }).format(new Date());
}

export function lineTotal(qty: number, price: number) {
  return qty * price;
}

/** Crop name of an order line in the reader's language. */
export function lineCropName(line: { crop?: Localized; cropName: string }, locale: string) {
  return line.crop ? pick(line.crop, locale) : line.cropName;
}
