/**
 * One fetch wrapper for the FastAPI backend, used on the server and in the browser.
 * Errors come back as ApiError with the backend's `code`, so the UI can show a translated message.
 */

/** Browser-visible base URL, e.g. http://localhost:8000/v1. The server may use API_URL to reach it internally. */
export const PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/v1";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/** The device has no connection. Anything the user sent was not saved. */
export class OfflineError extends Error {
  constructor() {
    super("offline");
  }
}

/** Input rejected before it was sent. `message` names the field. */
export class ValidationError extends Error {}

interface Options {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  token?: string | null;
  base?: string;
  /** Passed to fetch on the server, e.g. { next: { tags } }. */
  init?: RequestInit;
}

export async function request<T>(path: string, { method = "GET", body, token, base = PUBLIC_API_URL, init }: Options = {}): Promise<T> {
  if (typeof navigator !== "undefined" && typeof window !== "undefined" && !navigator.onLine) throw new OfflineError();
  let res: Response;
  try {
    res = await fetch(base + path, {
      ...init,
      method,
      headers: {
        ...(body !== undefined && !(body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
        ...(token ? { "X-Session-Token": token } : {}),
      },
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    if (typeof navigator !== "undefined" && typeof window !== "undefined" && !navigator.onLine) throw new OfflineError();
    throw new ApiError(0, "unreachable", `Can't reach the API at ${base}`);
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (data?.error?.code) throw new ApiError(res.status, data.error.code, data.error.message);
    if (res.status === 422) {
      const first = Array.isArray(data?.detail) ? data.detail[0] : null;
      const field = first?.loc?.at(-1);
      throw new ApiError(422, "invalid", field ? `${field}: ${first.msg}` : "Invalid input");
    }
    throw new ApiError(res.status, "http_error", `${res.status} ${res.statusText}`);
  }
  return data as T;
}
