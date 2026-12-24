"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import type { CartLine } from "@/lib/types";

const KEY = "ka:cart:v1";

function read(): CartLine[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as CartLine[];
  } catch {
    return [];
  }
}

let cache: { raw: string; lines: CartLine[] } = { raw: "", lines: [] };
function snapshot(): CartLine[] {
  const raw = localStorage.getItem(KEY) ?? "[]";
  if (raw !== cache.raw) cache = { raw, lines: read() };
  return cache.lines;
}
const serverSnapshot: CartLine[] = [];

function subscribe(cb: () => void) {
  window.addEventListener("ka:cart", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("ka:cart", cb);
    window.removeEventListener("storage", cb);
  };
}

function write(lines: CartLine[]) {
  localStorage.setItem(KEY, JSON.stringify(lines));
  window.dispatchEvent(new Event("ka:cart"));
}

interface CartApi {
  lines: CartLine[];
  count: number;
  add: (listingId: string, qty: number) => void;
  setQty: (listingId: string, qty: number) => void;
  remove: (listingId: string) => void;
  clear: () => void;
}

const CartContext = createContext<CartApi | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const lines = useSyncExternalStore(subscribe, snapshot, () => serverSnapshot);

  const add = useCallback((listingId: string, qty: number) => {
    const cur = read();
    const found = cur.find((l) => l.listingId === listingId);
    write(found ? cur.map((l) => (l.listingId === listingId ? { ...l, qty: l.qty + qty } : l)) : [...cur, { listingId, qty }]);
  }, []);
  const setQty = useCallback((listingId: string, qty: number) => {
    write(read().map((l) => (l.listingId === listingId ? { ...l, qty } : l)));
  }, []);
  const remove = useCallback((listingId: string) => write(read().filter((l) => l.listingId !== listingId)), []);
  const clear = useCallback(() => write([]), []);

  const api = useMemo(() => ({ lines, count: lines.length, add, setQty, remove, clear }), [lines, add, setQty, remove, clear]);
  return <CartContext.Provider value={api}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
