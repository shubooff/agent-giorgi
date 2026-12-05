// Server-side logging, in one file, so what may and may not be logged is reviewable in one place
// rather than at every call site. `.oxlintrc.json` turns `no-console` off for this path alone.
// Ported from `archive/a-agent-runtime`.
//
// **What must never be logged** (ARCHITECTURE section 13, spec 04 sections 7.5 and 8): a contact
// message's body, a visitor's e-mail address, a prompt, or a provider's response text. `note` is
// written by this project.
//
// **An error object is never logged** (security L2 and correctness 2 of the review of batch b-19).
// A provider's `APICallError` carries `requestBodyValues` (the system prompt and the visitor's
// question), `responseBody` and every response header, and its message can quote the request; the
// prompt was hidden only by the depth `console.error` happens to inspect to. So `cause` is reduced
// to what `describeError` reads off it: the error's name, its HTTP status and the provider's request
// id, each checked against a narrow pattern, and never its message.

const NAME = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/;
const REQUEST_ID = /^[A-Za-z0-9_-]{1,128}$/;

function field(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null && key in value
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

// The status of a provider error, or of the last error a retry gave up on (AI SDK 7's `RetryError`
// keeps it as `lastError`).
export function statusOf(cause: unknown): number | undefined {
  for (let current = cause, depth = 0; depth < 4 && current !== undefined; depth += 1) {
    const status = field(current, "statusCode");
    if (typeof status === "number" && Number.isInteger(status)) return status;
    current = field(current, "lastError");
  }
  return undefined;
}

function requestIdOf(cause: unknown): string | undefined {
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

/** What may be logged of an error: its name, status and request id, and nothing it says. */
export function describeError(cause: unknown): string {
  const raw = field(cause, "name");
  const name = typeof raw === "string" && NAME.test(raw) ? raw : typeof cause;
  const parts = [name];
  const status = statusOf(cause);
  if (status !== undefined) parts.push(`status ${String(status)}`);
  const id = requestIdOf(cause);
  if (id !== undefined) parts.push(`request ${id}`);
  const last = field(cause, "lastError");
  const lastName = field(last, "name");
  if (typeof lastName === "string" && NAME.test(lastName)) parts.push(`last ${lastName}`);
  return parts.join(" · ");
}

export function logInfo(scope: string, note: string): void {
  console.log(`[${scope}] ${note}`);
}

export function logError(scope: string, note: string, cause?: unknown): void {
  if (cause === undefined) console.error(`[${scope}] ${note}`);
  else console.error(`[${scope}] ${note} (${describeError(cause)})`);
}
