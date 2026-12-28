"use client";

/**
 * Browser-side API: sign-in, the farmer app, the staff console, checkout and forms.
 * Every write refreshes the data on screen through `invalidate()`.
 *
 * MOCKED until an SMS provider is connected: no SMS is sent and the sign-in code is 123456.
 * Payments go through Razorpay; photos and documents are uploaded to the API.
 */
import type {
  Application,
  CartLine,
  Category,
  FarmerAdmin,
  Listing,
  ListingStatus,
  ListingWithFarmer,
  Me,
  Order,
  OrderStatus,
  OrderTrack,
  Payout,
  PayoutStatus,
  Session,
  Unit,
} from "../types";
import { photoUrl, type PublicSettings } from "./format";
import { ApiError, OfflineError, ValidationError, request } from "./http";
import { getSession, setSession } from "./session";
import { invalidate, resetResources, useResource } from "./store";

export { ApiError, OfflineError, ValidationError } from "./http";


/** A request with the signed-in token. A rejected token signs the browser out. */
async function call<T>(path: string, method: "GET" | "POST" | "PATCH" = "GET", body?: unknown): Promise<T> {
  try {
    return await request<T>(path, { method, body, token: getSession()?.token });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) setSession(null);
    throw e;
  }
}

async function write<T>(path: string, method: "POST" | "PATCH", body?: unknown): Promise<T> {
  const out = await call<T>(path, method, body);
  invalidate();
  return out;
}

/** The least any order pays for delivery (₹40 unless the API says otherwise). */
export function useDeliveryMinFee(): number {
  return useResource("settings", () => request<PublicSettings>("/settings")).data?.deliveryMinFee ?? 40;
}

/** Each lot's delivery rate times its quantity, and never less than the minimum. 0 for an empty cart. */
export function deliveryFor(lines: { rate: number; qty: number }[], min: number): number {
  if (!lines.length) return 0;
  return Math.max(min, Math.round(lines.reduce((s, x) => s + x.rate * x.qty, 0)));
}

/* ---------------- Sign-in ---------------- */

/** Whether sign-in codes are emailed, so screens only mention the development code when it applies. */
export function useCodesLive(): boolean | undefined {
  return useResource("settings", () => request<PublicSettings>("/settings")).data?.codesLive;
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const cleanEmail = (email: string) => email.trim().toLowerCase();

/** Emails a 6-digit sign-in code. */
export async function sendOtp(email: string) {
  const e = cleanEmail(email);
  if (!EMAIL_RE.test(e)) throw new ValidationError("email");
  return call<{ sent: true; expiresInSeconds: number }>("/auth/otp", "POST", { email: e });
}

/** Checks the code and signs this browser in. The email decides the role. */
export async function verifyOtp(email: string, code: string): Promise<Session> {
  const e = cleanEmail(email);
  const s = await call<Omit<Session, "email">>("/auth/verify", "POST", { email: e, code });
  resetResources();
  const session = { ...s, email: e };
  setSession(session);
  return session;
}

export async function signOut() {
  try {
    if (getSession()) await call("/auth/logout", "POST");
  } catch {
    // Signing out locally is what matters; the server session expires on its own.
  } finally {
    setSession(null);
    resetResources();
  }
}

export const fetchMe = () => call<Me>("/auth/me");

/* ---------------- Farmer registration ---------------- */

/** The registration wizard's answers, kept on this phone until sent. */
export interface RegistrationDraft {
  step: number;
  /** Signs in with this address; the code is emailed. */
  email?: string;
  /** For staff and buyers to call. */
  phone?: string;
  verified?: boolean;
  language?: "en" | "kn" | "hi" | "te";
  name?: string;
  village?: string;
  mandal?: string;
  district?: string;
  state?: string;
  pincode?: string;
  /** The farm's GPS, if the farmer shared it (rounded to about 1 km by the server). */
  lat?: number;
  lng?: number;
  crops?: string[];
  upi?: string;
  bankAccount?: string;
  ifsc?: string;
  docs?: { id?: string; land?: string; bank?: string };
  submitted?: boolean;
  applicationId?: string;
}

const REG_KEY = "ka:register:draft";
export function loadRegistration(): RegistrationDraft {
  if (typeof window === "undefined") return { step: 0 };
  try {
    return (JSON.parse(localStorage.getItem(REG_KEY) ?? "") as RegistrationDraft) ?? { step: 0 };
  } catch {
    return { step: 0 };
  }
}
export function saveRegistration(d: RegistrationDraft) {
  localStorage.setItem(REG_KEY, JSON.stringify(d));
}
export function clearRegistration() {
  localStorage.removeItem(REG_KEY);
}

/** Sends the application for staff verification, for the phone that signed in. */
export async function submitRegistration(d: RegistrationDraft) {
  const app = await write<Application>("/applications", "POST", {
    name: d.name,
    phone: d.phone,
    village: d.village,
    mandal: d.mandal?.trim() || null,
    district: d.district,
    state: d.state,
    pincode: d.pincode,
    lat: d.lat ?? null,
    lng: d.lng ?? null,
    language: d.language ?? "en",
    crops: d.crops ?? [],
    upi: d.upi?.trim() || null,
    bankAccount: d.upi?.trim() ? null : d.bankAccount || null,
    ifsc: d.upi?.trim() ? null : d.ifsc || null,
    docs: d.docs ?? {},
  });
  saveRegistration({ ...d, submitted: true, applicationId: app.id });
  return { applicationId: app.id };
}

/* ---------------- Uploads ---------------- */

/** Uploads one photo (public) or document (staff only) for the signed-in phone. Returns its id. */
export async function uploadFile(file: File, kind: "photo" | "doc"): Promise<string> {
  const form = new FormData();
  form.append("kind", kind);
  form.append("file", file);
  return (await call<{ id: string }>("/uploads", "POST", form)).id;
}

/** Where an uploaded photo is served. Documents need a signed-in request: use fetchPrivateFile. */
export const fileUrl = photoUrl;

/** A private document as an object URL, for staff. Revoke it when done. */
export async function fetchPrivateFile(id: string): Promise<{ url: string; type: string }> {
  const res = await fetch(fileUrl(id), { headers: { "X-Session-Token": getSession()?.token ?? "" } });
  if (!res.ok) throw new ApiError(res.status, "file", `File ${id}: ${res.status}`);
  const blob = await res.blob();
  return { url: URL.createObjectURL(blob), type: blob.type };
}

/* ---------------- Farmer app ---------------- */

export const farmerListings = () => call<ListingWithFarmer[]>("/farmer/listings");
export const farmerOrders = () => call<Order[]>("/farmer/orders");
export const farmerPayouts = () => call<Payout[]>("/farmer/payouts");

export interface NewListingInput {
  cropKey: string;
  category?: Category;
  quantity: number;
  unit: Unit;
  price: number;
  harvestedOn: string;
  photoIds?: string[];
}

export async function createListing(input: NewListingInput): Promise<Listing> {
  if (!(input.quantity > 0)) throw new ValidationError("quantity");
  if (!(input.price > 0)) throw new ValidationError("price");
  return write<Listing>("/farmer/listings", "POST", {
    cropKey: input.cropKey,
    quantity: input.quantity,
    unit: input.unit,
    price: Math.round(input.price),
    harvestedOn: input.harvestedOn,
    photoIds: input.photoIds ?? [],
  });
}

export function updateListing(id: string, patch: Partial<Pick<Listing, "price" | "quantity">> & { status?: "live" | "paused" | "sold_out" }) {
  return write<Listing>(`/farmer/listings/${encodeURIComponent(id)}`, "PATCH", patch);
}

/** The farmer accepts or declines their part of an order. */
export function answerOrder(id: string, accept: boolean) {
  return write<Order>(`/farmer/orders/${encodeURIComponent(id)}/${accept ? "accept" : "decline"}`, "POST");
}

/* ---------------- Buyers ---------------- */

export interface CheckoutDetails {
  name: string;
  phone: string;
  delivery: "doorstep";
  address: string;
  /** Optional: the receipt is emailed here once paid. */
  email?: string;
}

/** What Razorpay Checkout needs for an order. */
export interface CheckoutStart {
  order: Order;
  keyId: string;
  razorpayOrderId: string;
  amount: number; // paise
  currency: string;
}

export interface PaymentProof {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

const RECENT_KEY = "ka:recent-orders";
/** Orders placed in this browser, with the buyer's phone, so tracking can show the address. */
function rememberOrder(id: string, phone: string) {
  try {
    const all = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "{}") as Record<string, string>;
    all[id] = phone;
    localStorage.setItem(RECENT_KEY, JSON.stringify(all));
  } catch {
    // Tracking still works without the address.
  }
}
function rememberedPhone(id: string): string | undefined {
  try {
    return (JSON.parse(localStorage.getItem(RECENT_KEY) ?? "{}") as Record<string, string>)[id];
  } catch {
    return undefined;
  }
}

/** Places an order and opens a Razorpay order for it. Prices are checked by the server; the stock is
 * held for 30 minutes while the buyer pays. */
export async function placeOrder(lines: CartLine[], details: CheckoutDetails): Promise<CheckoutStart> {
  if (!lines.length) throw new ValidationError("empty");
  const email = details.email?.trim().toLowerCase() || undefined;
  const start = await write<CheckoutStart>("/orders", "POST", { ...details, email, lines });
  rememberOrder(start.order.id, details.phone);
  return start;
}

/** Hands the server Razorpay's proof of payment; it verifies the signature and the amount. */
export function confirmPayment(orderId: string, proof: PaymentProof) {
  return write<Order>(`/orders/${encodeURIComponent(orderId)}/payment`, "POST", proof);
}

/** Tracking by order number. Null if there is no such order. */
export async function trackOrder(id: string): Promise<OrderTrack | null> {
  const clean = id.trim().toUpperCase();
  const phone = rememberedPhone(clean);
  try {
    return await call<OrderTrack>(`/orders/${encodeURIComponent(clean)}${phone ? `?phone=${phone}` : ""}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/** Live listings straight from the API, for the cart and checkout (fresher than the page). */
export const liveListings = () => call<ListingWithFarmer[]>("/listings");

/* ---------------- Forms ---------------- */

export function submitBulkEnquiry(data: Record<string, string>) {
  return call<{ ref: string }>("/enquiries/bulk", "POST", data);
}

export function submitContact(data: Record<string, string>) {
  return call<{ ref: string }>("/messages", "POST", data);
}

/* ---------------- Company staff ---------------- */

export const adminApplications = () => call<Application[]>("/admin/applications");
export const adminFarmers = () => call<FarmerAdmin[]>("/admin/farmers");
export const adminListings = () => call<ListingWithFarmer[]>("/admin/listings");
export const adminOrders = () => call<Order[]>("/admin/orders");
export const adminPayouts = () => call<Payout[]>("/admin/payouts");

export function decideApplication(id: string, status: Exclude<Application["status"], "waiting">, note?: string) {
  return write<Application>(`/admin/applications/${encodeURIComponent(id)}/decision`, "POST", { status, note: note || null });
}

export function decideListing(id: string, status: Extract<ListingStatus, "live" | "rejected">, note?: string) {
  return write<Listing>(`/admin/listings/${encodeURIComponent(id)}/decision`, "POST", { status, note: note || null });
}

export interface FarmerInput {
  name: string;
  phone?: string | null;
  email?: string | null;
  village: string;
  mandal?: string | null;
  district: string;
  state: string;
  pincode?: string | null;
  lat?: number | null;
  lng?: number | null;
  language?: "en" | "kn" | "hi" | "te";
  crops?: string[];
  acres?: number;
  story?: string;
  verified?: boolean;
}

/** Adds a member directly (staff), for farmers who register in person. */
export function addFarmer(input: FarmerInput) {
  return write<FarmerAdmin>("/admin/farmers", "POST", input);
}

/** Changes only the fields given. A changed place is looked up again unless lat/lng are given. */
export function editFarmer(id: string, patch: Partial<FarmerInput>) {
  return write<FarmerAdmin>(`/admin/farmers/${encodeURIComponent(id)}`, "PATCH", patch);
}

export interface StaffListingInput {
  farmerId: string;
  cropKey: string;
  variety?: string | null;
  quantity: number;
  unit: Unit;
  price: number;
  minOrder: number;
  harvestedOn: string;
  natural?: boolean;
  photoIds: string[];
  photoCredit?: string | null;
  /** Rupees of delivery per unit; orders pay at least the minimum fee. */
  deliveryRate?: number;
}

/** A lot added by staff for a farmer. Price and quantity may be 0 for a draft. */
export function addStaffListing(input: StaffListingInput) {
  return write<Listing>("/admin/listings", "POST", input);
}

export function editStaffListing(
  id: string,
  patch: Partial<Omit<StaffListingInput, "farmerId" | "cropKey">> & { status?: "live" | "paused" | "sold_out" },
) {
  return write<Listing>(`/admin/listings/${encodeURIComponent(id)}`, "PATCH", patch);
}

export function setOrderStatus(id: string, status: OrderStatus) {
  return write<Order>(`/admin/orders/${encodeURIComponent(id)}`, "PATCH", { status });
}

export function retryRefund(id: string) {
  return write<Order>(`/admin/orders/${encodeURIComponent(id)}/refund`, "POST");
}

export function markPayout(id: string, status: PayoutStatus) {
  return write<Payout>(`/admin/payouts/${encodeURIComponent(id)}`, "PATCH", { status });
}

/** Is this an "it's not you, it's the connection" failure? */
export function isConnectionError(e: unknown) {
  return e instanceof OfflineError || (e instanceof ApiError && e.code === "unreachable");
}
