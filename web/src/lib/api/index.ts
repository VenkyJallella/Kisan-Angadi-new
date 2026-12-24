/**
 * Server-side reads for public pages, from the FastAPI backend.
 *
 * Each read is cached ("use cache") with the `minutes` profile: pages are prerendered at build time
 * and refreshed in the background at most once a minute, so stock and new lots show up quickly
 * without every visit hitting the API. The API must be running for `next build`.
 *
 * Client components use ./client.ts instead (signed-in, uncached).
 */
import { cacheLife, cacheTag } from "next/cache";
import type { Crop, Farmer, ListingWithFarmer } from "../types";
import { ApiError, PUBLIC_API_URL, request } from "./http";
import { filterListings, type ListingQuery } from "./filter";
import type { PublicSettings } from "./format";

export * from "./format";
export type { ListingQuery } from "./filter";

/** Server-to-API address; defaults to the public one. */
const SERVER_API_URL = process.env.API_URL ?? PUBLIC_API_URL;
const get = <T>(path: string) => request<T>(path, { base: SERVER_API_URL });

async function orNull<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/** Every live listing, freshest first. */
export async function getAllListings(): Promise<ListingWithFarmer[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("listings");
  return get<ListingWithFarmer[]>("/listings");
}

/** Live listings that match a query. */
export async function getListings(query: ListingQuery = {}): Promise<ListingWithFarmer[]> {
  return filterListings(await getAllListings(), query);
}

/** A live or sold-out listing; null if it doesn't exist or isn't public. */
export async function getListing(id: string): Promise<ListingWithFarmer | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("listings", `listing:${id}`);
  return orNull(get<ListingWithFarmer>(`/listings/${encodeURIComponent(id)}`));
}

export async function getListingIds(): Promise<string[]> {
  return (await getAllListings()).map((l) => l.id);
}

export async function getFarmers(): Promise<Farmer[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("farmers");
  return get<Farmer[]>("/farmers");
}

export async function getFarmer(id: string): Promise<Farmer | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("farmers", `farmer:${id}`);
  return orNull(get<Farmer>(`/farmers/${encodeURIComponent(id)}`));
}

export async function getFarmerListings(id: string): Promise<ListingWithFarmer[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("listings", `farmer:${id}`);
  return get<ListingWithFarmer[]>(`/farmers/${encodeURIComponent(id)}/listings`);
}

export async function getDistricts(): Promise<string[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("farmers");
  return get<string[]>("/districts");
}

/** Commission and payout days, as set in the API. */
export async function getPublicSettings(): Promise<PublicSettings> {
  "use cache";
  cacheLife("minutes");
  cacheTag("settings");
  return get<PublicSettings>("/settings");
}

/** The crop master list. Reference data: changes rarely. */
export async function getCrops(): Promise<Crop[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("crops");
  return get<Crop[]>("/crops");
}
