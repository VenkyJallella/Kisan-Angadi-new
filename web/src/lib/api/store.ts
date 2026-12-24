"use client";

/**
 * A small client-side cache for API reads. Every component asking for the same key shares one
 * request and one result. After any write, `invalidate()` refetches what is on screen.
 */
import { useCallback, useEffect, useSyncExternalStore } from "react";

interface Entry {
  data?: unknown;
  error?: unknown;
  loading: boolean;
}

const entries = new Map<string, Entry>();
const loaders = new Map<string, () => Promise<unknown>>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function run(key: string) {
  const load = loaders.get(key);
  if (!load) return;
  const prev = entries.get(key);
  entries.set(key, { data: prev?.data, loading: true });
  emit();
  try {
    entries.set(key, { data: await load(), loading: false });
  } catch (error) {
    entries.set(key, { data: prev?.data, error, loading: false });
  }
  emit();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export interface Resource<T> {
  data: T | undefined;
  error: unknown;
  /** True until the first result (or error) arrives. */
  loading: boolean;
  reload: () => void;
}

/** Fetches `load()` under `key`. Pass a null key to wait (for example, until signed in). */
export function useResource<T>(key: string | null, load: () => Promise<T>): Resource<T> {
  const entry = useSyncExternalStore(
    subscribe,
    () => (key ? entries.get(key) : undefined),
    () => undefined,
  );
  useEffect(() => {
    if (!key) return;
    loaders.set(key, load);
    if (!entries.has(key)) void run(key);
    // `load` is identified by `key`; a new closure for the same key must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const reload = useCallback(() => {
    if (key) void run(key);
  }, [key]);
  return {
    data: entry?.data as T | undefined,
    error: entry?.error,
    loading: !!key && (!entry || (entry.loading && entry.data === undefined)),
    reload,
  };
}

/** Refetch every loaded resource (or those whose key starts with `prefix`). Call after a write. */
export function invalidate(prefix = "") {
  for (const key of entries.keys()) if (key.startsWith(prefix)) void run(key);
}

/** Forget everything, e.g. on sign-out, so one person's data never shows for the next. */
export function resetResources() {
  entries.clear();
  loaders.clear();
  emit();
}
