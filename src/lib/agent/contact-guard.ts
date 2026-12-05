// S-5 · the request checks of POST /api/contact (spec 04 section 8, spec 06 section 4, D-066), the
// public endpoint's share of the hardening the security review of batch b-19 asked of `/api/agent`
// (D-065). Unlike that route, this one answers on every deployment, so it cannot ask for a loopback
// host; what it asks is that the request comes from this site's own page:
//
// - an `Origin` that is this request's own (`https://` or `http://` and its `Host`, or the
//   `X-Forwarded-Host` a proxy in front of it set). Every browser sends `Origin` on a `fetch` POST,
//   and the draft card is the only sender (rule 5), so a request without one did not come from it.
//   A page on another site cannot forge the header, and a client that can is a non-browser client,
//   which BotID has already refused on a deployment;
// - no `Sec-Fetch-Site` other than `same-origin`;
// - `Content-Type: application/json`, which a cross-site page cannot send without a preflight this
//   route never answers;
// - a body no larger than the largest one `ContactRequestSchema` can accept, read through
//   `readCappedBody`, never `request.json()` (security M3 of that review).
//
// Each refusal names the header or `body`; the route answers it as a `refused` contact response.

import { CONTACT_EMAIL_MAX, CONTACT_MESSAGE_MAX, CONTACT_NAME_MAX } from "@/lib/schema";

export type ContactRefusal = {
  readonly status: 403 | 415;
  readonly field: "origin" | "sec-fetch-site" | "content-type";
};

// Every UTF-16 code unit of the three visitor fields written as a six-byte `\uXXXX` escape, plus
// the keys, the intent and room for whitespace around them. A body past it cannot be a request
// `ContactRequestSchema` accepts, short of padding a field with whitespace it would trim.
export const CONTACT_BODY_MAX_BYTES =
  (CONTACT_NAME_MAX + CONTACT_EMAIL_MAX + CONTACT_MESSAGE_MAX) * 6 + 256;

function hostOf(value: string | null): string | null {
  const host = value?.split(",")[0]?.trim().toLowerCase();
  return host === undefined || host === "" ? null : host;
}

function isJson(contentType: string | null): boolean {
  return contentType?.split(";")[0]?.trim().toLowerCase() === "application/json";
}

// BotID's verdict as the route may trust it (correctness 1 and security M1 of the review of batch
// b-20). `botid` 1.5.14 reads Vercel's reply without checking its status and answers
// `isHuman: !reply.isBot`, so an error body without `isBot` came back as `{ isHuman: true }` with
// `isBot` undefined, which a plain `if (isBot)` let through. Only both booleans, set the right way,
// are a human; a bot is a bot; anything else is a check that could not run.
export type BotVerdict = "human" | "bot" | "unknown";

export function botVerdict(answer: unknown): BotVerdict {
  if (typeof answer !== "object" || answer === null) return "unknown";
  const isBot: unknown = Reflect.get(answer, "isBot");
  const isHuman: unknown = Reflect.get(answer, "isHuman");
  if (isBot === true) return "bot";
  return isBot === false && isHuman === true ? "human" : "unknown";
}

// How long the route waits for BotID (correctness 8 of the review of batch b-20). `botid` 1.5.14's
// fetch to Vercel has no deadline and takes no signal, so the route stops waiting instead: past
// this, the check could not run, and the answer is the 503 of spec 04 section 8. The client's own
// deadline (`CONTACT_POST_TIMEOUT_MS`) is longer than this and the provider's ten seconds together.
export const BOT_CHECK_TIMEOUT_MS = 5_000;

/** `promise`, or a rejection with an error named `TimeoutError` once `ms` have passed. */
export function withDeadline<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error(`no answer within ${String(ms)} ms`);
      error.name = "TimeoutError";
      reject(error);
    }, ms);
  });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}

/** Null when the request may be read; otherwise which check it failed, before the body is read. */
export function checkContactRequest(request: Request): ContactRefusal | null {
  const own = new Set<string>();
  for (const host of [
    hostOf(request.headers.get("host")),
    hostOf(request.headers.get("x-forwarded-host")),
  ]) {
    if (host !== null) {
      own.add(`https://${host}`);
      own.add(`http://${host}`);
    }
  }
  const origin = request.headers.get("origin")?.trim().toLowerCase();
  if (origin === undefined || !own.has(origin)) return { status: 403, field: "origin" };

  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site.trim().toLowerCase() !== "same-origin") {
    return { status: 403, field: "sec-fetch-site" };
  }

  if (!isJson(request.headers.get("content-type"))) return { status: 415, field: "content-type" };
  return null;
}
