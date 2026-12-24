import type { Category, ListingWithFarmer } from "../types";
import { approxKg, daysBetween } from "./format";

export interface ListingQuery {
  q?: string;
  category?: Category;
  /** Exact crop from the master list. */
  crop?: string;
  district?: string;
  /** Minimum available quantity, in kg equivalent. */
  minKg?: number;
  maxPrice?: number;
  /** Harvested within this many days. */
  freshDays?: number;
}

/** Same filters as GET /listings, run in the browser so the browse page filters instantly. */
export function filterListings(all: ListingWithFarmer[], query: ListingQuery = {}): ListingWithFarmer[] {
  const q = query.q?.trim().toLowerCase();
  return all
    .filter((l) => l.status === "live")
    .filter((l) => !query.category || l.category === query.category)
    .filter((l) => !query.crop || l.cropKey === query.crop)
    .filter((l) => !query.district || l.farmer.district === query.district)
    .filter((l) => !query.minKg || approxKg(l) >= query.minKg)
    .filter((l) => !query.maxPrice || l.price <= query.maxPrice)
    .filter((l) => !query.freshDays || daysBetween(l.harvestedOn) <= query.freshDays)
    .filter(
      (l) =>
        !q ||
        [l.crop.en, l.crop.kn, l.crop.hi, l.crop.te, l.variety, l.farmer.name, l.farmer.district]
          .filter(Boolean)
          .some((s) => s!.toLowerCase().includes(q)),
    );
}
