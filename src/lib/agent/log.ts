/* eslint-disable no-console -- the one file that writes to the server log; see below. */

// Server-side logging, in one file, so what may and may not be logged is reviewable in one place
// rather than at every call site. `.oxlintrc.json` turns `no-console` off for this path alone.
//
// **What must never be logged** (architecture section 13, spec 04 section 8): a contact message's
// body, a visitor's e-mail address, a prompt, or a provider's response text in a line a visitor
// could see. `note` is written by this project; `cause` goes to `console.error` and is for the
// owner's own log, never to a response.

export function logInfo(scope: string, note: string): void {
  console.log(`[${scope}] ${note}`);
}

export function logError(scope: string, note: string, cause?: unknown): void {
  if (cause === undefined) console.error(`[${scope}] ${note}`);
  else console.error(`[${scope}] ${note}`, cause);
}
