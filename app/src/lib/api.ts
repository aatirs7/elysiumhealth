import { getClerkInstance } from "@clerk/expo";

/**
 * The transport. Every request in the app goes through apiFetch.
 *
 * Ported from elysiumvault, with its two hard won behaviours kept:
 *
 *   1. The Clerk token is fetched fresh per request rather than cached.
 *      Session tokens expire every 60 seconds, so a cached one is wrong more
 *      often than it is right.
 *   2. Cold start waits for Clerk to rehydrate. Without it, a request fired
 *      during the first frames comes back 401 and looks like a real auth
 *      failure rather than a race.
 *
 * Retries are GET only. Re-sending a slow but successful POST duplicates it,
 * and no amount of idempotency on the server makes that free to reason about.
 */

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? "https://elysiumhealth.vercel.app";

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }

  /** 5xx and network failures are worth retrying. 4xx never is. */
  get isRetryable(): boolean {
    return this.status >= 502 && this.status <= 504;
  }
}

async function authToken(): Promise<string | null> {
  const clerk = getClerkInstance();

  // Up to eight seconds, which is generous, but the alternative is a spurious
  // sign out screen on a cold launch over a slow connection.
  for (let i = 0; i < 80 && !clerk.loaded; i++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  try {
    return (await clerk.session?.getToken()) ?? null;
  } catch {
    return null;
  }
}

export type ApiFetchOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  timeoutMs?: number;
  retries?: number;
  /** Skips the auth header. Only /api/health has any business doing this. */
  anonymous?: boolean;
};

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { method = "GET", body, timeoutMs = 15000, anonymous = false } = options;
  const retries = options.retries ?? (method === "GET" ? 2 : 0);

  const token = anonymous ? null : await authToken();

  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`${BASE_URL}${path}`, {
        method,
        signal: controller.signal,
        headers: {
          ...(body ? { "Content-Type": "application/json" } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });

      if (!response.ok) {
        // The backend always returns { error } on failure, which is what makes
        // pulling a real message out of it reliable.
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new ApiError(payload?.error ?? `Request failed with ${response.status}`, response.status);
      }

      if (response.status === 204) return undefined as T;
      return (await response.json()) as T;
    } catch (error) {
      lastError = error;

      const retryable = error instanceof ApiError ? error.isRetryable : true;
      if (attempt === retries || !retryable) break;

      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    } finally {
      clearTimeout(timer);
    }
  }

  if (lastError instanceof ApiError) throw lastError;
  if (lastError instanceof Error && lastError.name === "AbortError") {
    throw new ApiError("The request timed out", 408);
  }
  throw new ApiError(lastError instanceof Error ? lastError.message : "Network request failed", 0);
}
