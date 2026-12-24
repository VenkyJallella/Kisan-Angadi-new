"use client";

/**
 * The signed-in phone's session, kept in this browser (localStorage) and shared across tabs.
 * The token is a bearer token for the FastAPI backend.
 * Later: move it to an httpOnly cookie behind a Next.js route handler, so page scripts can't read it.
 */
import { useSyncExternalStore } from "react";
import type { Session } from "../types";

const KEY = "ka:session:v1";
const EVENT = "ka:session";

let cached: { raw: string | null; value: Session | null } = { raw: null, value: null };

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(KEY);
  if (raw !== cached.raw) {
    let value: Session | null = null;
    try {
      value = raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      value = null;
    }
    if (value && new Date(value.expiresAt) < new Date()) value = null;
    cached = { raw, value };
  }
  return cached.value;
}

export function setSession(s: Session | null) {
  if (s) localStorage.setItem(KEY, JSON.stringify(s));
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** The current session, or null. Always null during server rendering. */
export function useSession(): Session | null {
  return useSyncExternalStore(subscribe, getSession, () => null);
}
