/**
 * The transport. Every request in the app goes through apiFetch.
 *
 * Ported from elysiumvault. Auth is a shared secret rather than a session
 * token: this is a single user app, the phone is gated behind a PIN, and an
 * identity provider was solving a problem it does not have. See
 * backend/lib/auth.ts for the tradeoff that comes with that.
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

/**
 * Resolved at bundle time, so it reaches the phone through an over the air
 * update without a rebuild. There is nothing to await and no cold start race,
 * which is the main practical win over a session token.
 */
const API_SECRET = process.env.EXPO_PUBLIC_API_SECRET ?? null;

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

  const token = anonymous ? null : API_SECRET;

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
