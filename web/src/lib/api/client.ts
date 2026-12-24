"use client";

/**
 * Browser-side API: sign-in, the farmer app, the staff console, checkout and forms.
 * Every write refreshes the data on screen through `invalidate()`.
 *
 * MOCKED by the backend in development: no SMS is sent (the code is 123456), no payment is taken,
 * and document or produce photos are not uploaded (only the file name is sent).
 */
import type {
  Application,
  CartLine,
  Category,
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
import { ApiError, OfflineError, ValidationError, request } from "./http";
import { getSession, setSession } from "./session";
import { invalidate, resetResources } from "./store";

export { ApiError, OfflineError, ValidationError } from "./http";

const PHONE_RE = /^[6-9]\d{9}$/;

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

/* ---------------- Sign-in ---------------- */

export async function sendOtp(phone: string) {
  if (!PHONE_RE.test(phone)) throw new ValidationError("phone");
  return call<{ sent: true; expiresInSeconds: number }>("/auth/otp", "POST", { phone });
}

/** Checks the code and signs this browser in. The phone decides the role. */
export async function verifyOtp(phone: string, code: string): Promise<Session> {
  const s = await call<Omit<Session, "phone">>("/auth/verify", "POST", { phone, code });
  resetResources();
  const session = { ...s, phone };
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
  phone?: string;
  verified?: boolean;
  language?: "en" | "kn" | "hi" | "te";
  name?: string;
  village?: string;
  district?: string;
  state?: string;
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
    village: d.village,
    district: d.district,
    state: d.state,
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
  photoName?: string;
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
    photoName: input.photoName ?? null,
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
  delivery: "doorstep" | "pickup";
  address: string;
  payment: "upi" | "card" | "cod";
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

/** Places an order. MOCKED: no payment is taken. Prices are checked by the server. */
export async function placeOrder(lines: CartLine[], details: CheckoutDetails): Promise<Order> {
  if (!lines.length) throw new ValidationError("empty");
  const order = await write<Order>("/orders", "POST", { ...details, lines });
  rememberOrder(order.id, details.phone);
  return order;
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
export const adminListings = () => call<ListingWithFarmer[]>("/admin/listings");
export const adminOrders = () => call<Order[]>("/admin/orders");
export const adminPayouts = () => call<Payout[]>("/admin/payouts");

export function decideApplication(id: string, status: Exclude<Application["status"], "waiting">, note?: string) {
  return write<Application>(`/admin/applications/${encodeURIComponent(id)}/decision`, "POST", { status, note: note || null });
}

export function decideListing(id: string, status: Extract<ListingStatus, "live" | "rejected">, note?: string) {
  return write<Listing>(`/admin/listings/${encodeURIComponent(id)}/decision`, "POST", { status, note: note || null });
}

export function setOrderStatus(id: string, status: OrderStatus) {
  return write<Order>(`/admin/orders/${encodeURIComponent(id)}`, "PATCH", { status });
}

export function markPayout(id: string, status: PayoutStatus) {
  return write<Payout>(`/admin/payouts/${encodeURIComponent(id)}`, "PATCH", { status });
}

/** Is this an "it's not you, it's the connection" failure? */
export function isConnectionError(e: unknown) {
  return e instanceof OfflineError || (e instanceof ApiError && e.code === "unreachable");
}
