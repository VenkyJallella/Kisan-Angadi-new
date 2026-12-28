"use client";

/**
 * The signed-in session, kept in this browser (localStorage) and shared across tabs.
 * The token is a bearer token for the FastAPI backend.
 * It is mirrored in a cookie for the whole domain, because kisanangadi.in and www.kisanangadi.in are
 * separate origins with separate localStorage: without it, signing in on one looked signed out on the other.
 * Later: move it to an httpOnly cookie behind a Next.js route handler, so page scripts can't read it.
 */
import { useSyncExternalStore } from "react";
import type { Session } from "../types";

const KEY = "ka:session:v1";
const EVENT = "ka:session";

const COOKIE = "ka_session";

/** "kisanangadi.in" on the live site (covers www too); undefined on localhost and other hosts. */
function cookieDomain(): string | undefined {
  const h = location.hostname;
  return h === "kisanangadi.in" || h.endsWith(".kisanangadi.in") ? "kisanangadi.in" : undefined;
}

function readCookie(): string | null {
  const hit = document.cookie.split("; ").find((c) => c.startsWith(`${COOKIE}=`));
  if (!hit) return null;
  try {
    return decodeURIComponent(hit.slice(COOKIE.length + 1));
  } catch {
    return null;
  }
}

function writeCookie(raw: string | null, expiresAt?: string) {
  const domain = cookieDomain();
  const parts = [`${COOKIE}=${raw ? encodeURIComponent(raw) : ""}`, "path=/", "SameSite=Lax"];
  if (domain) parts.push(`domain=${domain}`);
  if (location.protocol === "https:") parts.push("Secure");
  parts.push(raw && expiresAt ? `expires=${new Date(expiresAt).toUTCString()}` : "max-age=0");
  document.cookie = parts.join("; ");
}

let cached: { raw: string | null; value: Session | null } = { raw: null, value: null };

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  const stored = localStorage.getItem(KEY);
  const shared = readCookie();
  // The cookie is shared by both addresses, so it wins; a session from before the cookie existed is copied into it.
  const raw = shared ?? stored;
  if (raw && raw !== stored) localStorage.setItem(KEY, raw);
  if (raw !== cached.raw) {
    let value: Session | null = null;
    try {
      value = raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      value = null;
    }
    if (value && new Date(value.expiresAt) < new Date()) value = null;
    if (value && !shared) writeCookie(raw, value.expiresAt);
    cached = { raw, value };
  }
  return cached.value;
}

export function setSession(s: Session | null) {
  const raw = s ? JSON.stringify(s) : null;
  if (raw) localStorage.setItem(KEY, raw);
  else localStorage.removeItem(KEY);
  writeCookie(raw, s?.expiresAt);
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
