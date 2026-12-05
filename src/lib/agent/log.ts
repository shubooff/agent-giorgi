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
// to what `describeError` reads off it (with `./errors`): the error's name, its HTTP status and the provider's request
// id, each checked against a narrow pattern, and never its message.

import { field, requestIdOf, statusOf } from "./errors";

const NAME = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/;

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
