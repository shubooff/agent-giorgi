// What the live path reads off a thrown error, without trusting anything it says: its HTTP status
// and the provider's request id. A provider error reaches the adapter as AI SDK 7's `APICallError`,
// or, once the SDK's retries gave up (a 429 or a 5xx), as a `RetryError` whose `lastError` is the
// last `APICallError` (correctness 1 of the review of batch b-19: the status is not on the
// `RetryError` itself). Read by shape, so this module imports nothing from `ai` (rule 4).

const REQUEST_ID = /^[A-Za-z0-9_-]{1,128}$/;

export function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null && key in value
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

/** The error's HTTP status, or that of the last error a retry gave up on. */
export function statusOf(cause: unknown): number | undefined {
  for (let current = cause, depth = 0; depth < 4 && current !== undefined; depth += 1) {
    const status = field(current, "statusCode");
    if (typeof status === "number" && Number.isInteger(status)) return status;
    current = field(current, "lastError");
  }
  return undefined;
}

/** The provider's request id from the response headers, when it looks like one. */
export function requestIdOf(cause: unknown): string | undefined {
  for (let current = cause, depth = 0; depth < 4 && current !== undefined; depth += 1) {
    const headers = field(current, "responseHeaders");
    for (const key of ["request-id", "x-request-id"]) {
      const id = field(headers, key);
      if (typeof id === "string" && REQUEST_ID.test(id)) return id;
    }
    current = field(current, "lastError");
  }
  return undefined;
}
