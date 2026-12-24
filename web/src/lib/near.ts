"use client";

import { useSyncExternalStore } from "react";
import { request } from "./api/http";

/** Where the buyer wants distances measured from. Kept on this device only; never sent with orders. */
export interface Place {
  lat: number;
  lng: number;
  /** A town or pincode the buyer typed, or empty for "your location". */
  label: string;
}

const KEY = "ka:near:v1";
const EVENT = "ka:near";

function read(): Place | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null") as Place | null;
  } catch {
    return null;
  }
}

let cache: { raw: string | null; value: Place | null } = { raw: null, value: null };
function snapshot(): Place | null {
  const raw = localStorage.getItem(KEY);
  if (raw !== cache.raw) cache = { raw, value: read() };
  return cache.value;
}

export function setPlace(p: Place | null) {
  if (p) localStorage.setItem(KEY, JSON.stringify(p));
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}

export function usePlace(): Place | null {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVENT, cb);
      window.addEventListener("storage", cb);
      return () => {
        window.removeEventListener(EVENT, cb);
        window.removeEventListener("storage", cb);
      };
    },
    snapshot,
    () => null,
  );
}

/** Straight-line distance in km. Roads are longer; the UI says "about". */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Distance from the buyer to a farmer, or undefined if either location is unknown. */
export function farmerDistance(place: Place | null, f: { lat?: number | null; lng?: number | null }) {
  return place && f.lat != null && f.lng != null ? distanceKm(place, { lat: f.lat, lng: f.lng }) : undefined;
}

export class LocationError extends Error {}

/** Asks the browser for the device's location, rounded to about 1 km. */
export function locateDevice(): Promise<Place> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new LocationError("unsupported"));
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: Math.round(pos.coords.latitude * 100) / 100,
          lng: Math.round(pos.coords.longitude * 100) / 100,
          label: "",
        }),
      (err) => reject(new LocationError(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable")),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 },
    );
  });
}

/** Looks up a pincode, town or village in India. Null when it can't be found. */
export async function findPlace(q: string): Promise<Place | null> {
  try {
    const p = await request<{ lat: number; lng: number; label: string }>(`/places?q=${encodeURIComponent(q.trim())}`);
    return { lat: p.lat, lng: p.lng, label: q.trim() };
  } catch (e) {
    if (e instanceof Error && "status" in e && (e as { status: number }).status === 404) return null;
    throw e;
  }
}
