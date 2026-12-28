export type Locale = "en" | "kn" | "hi" | "te";

export type Category =
  | "grains"
  | "pulses"
  | "oilseeds"
  | "vegetables"
  | "greens"
  | "fruit"
  | "spices"
  | "nuts"
  | "flowers"
  | "pantry";
export const categories: Category[] = ["grains", "pulses", "oilseeds", "vegetables", "greens", "fruit", "spices", "nuts", "flowers", "pantry"];
export const units: Unit[] = ["kg", "quintal", "dozen", "piece", "litre"];

export type Unit = "kg" | "quintal" | "dozen" | "piece" | "litre";

/** A string in every launch language. Kannada and Hindi may be missing for farmer-entered text. */
export type Localized = { en: string; kn?: string; hi?: string; te?: string };

export interface Farmer {
  id: string;
  name: string;
  village: string;
  district: string;
  state: string;
  /** Membership verified by company staff (KYC + share certificate). */
  verified: boolean;
  /** Year they joined the company. Sample data. */
  memberSince: number;
  /** In the farmer's own words. Sample data. */
  story: Localized;
  crops: string[];
  acres: number;
  /** Seeded demo record: the UI labels it "Sample data". */
  sample: boolean;
  /** Mandal, taluk or tehsil, when known. */
  mandal?: string | null;
  /** Rough village location (about 1 km), for "farmers near you". Missing until it has been looked up. */
  lat?: number | null;
  lng?: number | null;
}

/** A member as staff see them (GET /admin/farmers). */
export interface FarmerAdmin extends Farmer {
  phone?: string | null;
  /** Signs in to the farmer app with this address. */
  email?: string | null;
  pincode?: string | null;
  language: Locale;
  /** Where the location came from: the farm's GPS, or a lookup by village, pincode or district. */
  locatedBy?: "device" | "village" | "pincode" | "district" | null;
  /** Masked payout details. */
  payTo?: string | null;
}

export type ListingStatus = "live" | "pending" | "paused" | "sold_out" | "rejected";

export interface Listing {
  id: string;
  crop: Localized;
  /** Key into the crop master list (GET /crops). */
  cropKey: string;
  variety?: string | null;
  category: Category;
  farmerId: string;
  /** Quantity currently available, in `unit`. */
  quantity: number;
  unit: Unit;
  /** Price per `unit`, in whole rupees. */
  price: number;
  minOrder: number;
  /** ISO date (yyyy-mm-dd). */
  harvestedOn: string;
  /** What the photo slot should show until a real photo exists. */
  photoHint: string;
  photos: number;
  /** Uploaded photos; the first is the cover. Empty for sample lots. */
  photoIds?: string[];
  /** Set when the photos are stock pictures, not this lot: shown as "Illustrative photo" with this credit. */
  photoCredit?: string | null;
  /** Rupees of delivery per `unit`, set by staff. Orders pay at least the minimum fee. */
  deliveryRate?: number;
  status: ListingStatus;
  natural?: boolean;
  /** Seeded demo record: the UI labels it "Sample data". */
  sample: boolean;
}

export type ListingWithFarmer = Listing & { farmer: Farmer };

export interface Crop {
  key: string;
  name: Localized;
  category: Category;
  defaultUnit: Unit;
  /** Typical harvest months, 1–12. General guide, varies by district and year. */
  harvestMonths: number[];
}

export type OrderStatus = "placed" | "accepted" | "packed" | "out_for_delivery" | "delivered" | "cancelled";
export const orderSteps: OrderStatus[] = ["placed", "accepted", "packed", "out_for_delivery", "delivered"];

export type LineState = "pending" | "accepted" | "declined";

export interface OrderLine {
  listingId: string;
  cropName: string;
  /** Crop name in every language. */
  crop: Localized;
  farmerId: string;
  farmerName: string;
  qty: number;
  unit: Unit;
  price: number;
  /** The farmer's answer for this line. */
  state: LineState;
}

export interface Order {
  id: string;
  placedAt: string; // ISO datetime
  buyerName: string;
  buyerPhone: string;
  /** Where the receipt was emailed, if the buyer gave one. */
  buyerEmail?: string | null;
  deliverTo: string;
  delivery: "doorstep" | "pickup";
  payment: "online" | "upi" | "card" | "netbanking" | "wallet" | "emi" | "cod";
  /** Razorpay: pending until paid; expired if never paid (the stock is released). */
  paymentStatus: PaymentStatus;
  paidAmount: number;
  refunded: number;
  /** Refunds Razorpay refused; staff retry them. */
  refundDue: number;
  lines: OrderLine[];
  status: OrderStatus;
  history: { status: OrderStatus; at: string }[];
  /** Rupees paid for delivery (0 once every line is declined). Kept by the company, not paid to farmers. */
  deliveryFee?: number;
  /** Lines not declined plus delivery, in rupees. */
  total: number;
  sample: boolean;
}

export type PaymentStatus = "pending" | "paid" | "partially_refunded" | "refunded" | "expired";

/** What tracking shows. The address only comes back with the buyer's phone number. */
export type OrderTrack = Pick<Order, "id" | "placedAt" | "delivery" | "status" | "paymentStatus" | "refunded" | "history" | "lines" | "deliveryFee" | "total" | "sample"> & {
  deliverTo: string | null;
};

export type PayoutStatus = "due" | "processing" | "paid";
export interface Payout {
  id: string;
  farmerId: string;
  farmerName: string;
  orderId: string;
  amount: number;
  status: PayoutStatus;
  dueOn: string;
  paidOn?: string | null;
}

export type DocStatus = "uploaded" | "missing" | "unclear";
export interface Application {
  id: string;
  name: string;
  phone: string;
  /** The email they signed in and applied with. */
  email?: string | null;
  village: string;
  mandal?: string | null;
  district: string;
  state: string;
  pincode?: string | null;
  /** The farmer shared the farm's GPS location. */
  located?: boolean;
  language: Locale;
  crops: string[];
  submittedAt: string;
  docs: { id: DocStatus; land: DocStatus; bank: DocStatus };
  /** Upload ids of the documents, viewable by staff. */
  docFiles?: { id?: string; land?: string; bank?: string };
  status: "waiting" | "approved" | "rejected" | "needs_info";
  note?: string | null;
  /** Masked payout details, e.g. "UPI ra…@okaxis". */
  payTo?: string | null;
  farmerId?: string | null;
  sample: boolean;
}

export type Role = "farmer" | "staff" | "applicant";

export interface Session {
  token: string;
  role: Role;
  /** The signed-in email. Missing on sessions saved before sign-in moved from phone to email. */
  email?: string;
  farmerId?: string | null;
  expiresAt: string;
}

export interface Me {
  email: string;
  role: Role;
  farmer: Farmer | null;
  applicationId: string | null;
  applicationStatus: Application["status"] | null;
}

export interface CartLine {
  listingId: string;
  qty: number;
}
