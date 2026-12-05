// The live endpoint's request checks (security M2 of the review of batch b-19, D-065). The deployed
// guard (`isLocalDevelopment()` in `src/env.ts`) says this server may run a live call at all; these
// say this request may start one. Each probe the review sent reached the model and spent the
// owner's key: a `text/plain` body from a cross-site page (a form or a no-cors fetch needs no
// preflight), a request from another machine on the network, and a page on another origin. A live
// run therefore needs, before the body is read:
//
// - a loopback `Host` (`localhost`, `127.0.0.1` or `[::1]`, with or without a port), so a request
//   from the local network or through a rebinding name is refused even if the server listens there;
// - no `Origin` other than this request's own (`http://` or `https://` and the `Host`), and no
//   `Sec-Fetch-Site` other than `same-origin` or `none`, so another site's page cannot post here;
// - `Content-Type: application/json`, which a cross-site page cannot send without a preflight
//   this route never answers.
//
// Security M3: the body is read through `readCappedBody`, never `request.json()`, which read any body
// whole (the review's three 200 MB bodies took the dev server from 219 MB to 1.3 GB).
//
// The refusals reuse `bad-request` with the field that failed (spec 01 section 1.8): the ask box
// shows them as it shows any other bad request, and none of them is a state a visitor reaches.

import { MAX_PROMPT_CHARS } from "@/lib/schema";

export type RequestRefusal = {
  readonly status: 403 | 413 | 415;
  readonly field: "host" | "origin" | "sec-fetch-site" | "content-type" | "body";
  readonly message: string;
};

// The largest body a valid request can be: `{"prompt":"…"}` with every one of the prompt's UTF-16
// code units written as a six-byte `\uXXXX` escape, plus room for whitespace around the keys. A
// body past it cannot be a prompt `AgentRequestSchema` accepts.
export const BODY_MAX_BYTES = MAX_PROMPT_CHARS * 6 + 64;

const TOO_LARGE: RequestRefusal = {
  status: 413,
  field: "body",
  message: "The body is larger than any prompt can be.",
};

export type BodyRead =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly refusal: RequestRefusal };

/**
 * The request's body as text, read no further than `max` bytes. A `Content-Length` over the cap is
 * refused before a byte is read; a body without one (chunked) is read chunk by chunk and cancelled
 * the moment it passes the cap, so its sender cannot make the server hold more than that.
 */
export async function readCappedBody(request: Request, max = BODY_MAX_BYTES): Promise<BodyRead> {
  const declared = request.headers.get("content-length");
  if (declared !== null) {
    const length = Number(declared);
    if (!Number.isFinite(length) || length > max) {
      await request.body?.cancel().catch(() => {});
      return { ok: false, refusal: TOO_LARGE };
    }
  }
  if (request.body === null) return { ok: true, text: "" };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => {});
      return { ok: false, refusal: TOO_LARGE };
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, text: new TextDecoder().decode(bytes) };
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);
const SAME_SITE = new Set(["same-origin", "none"]);
const LOCAL_ONLY = "The live endpoint answers only a same-origin request on this machine.";

/** The `Host` header's value, lower-cased, when it names a loopback host and nothing else. */
export function loopbackHost(host: string | null): string | null {
  if (host === null) return null;
  const value = host.trim().toLowerCase();
  // An exact match, not a parse: a name in the set, then at most a port without a leading zero.
  // Anything a URL parser would rewrite (a trailing dot, a percent-encoded name, an IPv4 address in
  // another notation, credentials, a path) is simply not in the set.
  const match = /^(localhost|127\.0\.0\.1|\[::1\])(?::([1-9][0-9]{0,4}))?$/.exec(value);
  if (match === null) return null;
  const port = match[2];
  if (port !== undefined && Number(port) > 65535) return null;
  return LOOPBACK.has(match[1] ?? "") ? value : null;
}

function isJson(contentType: string | null): boolean {
  const media = contentType?.split(";")[0]?.trim().toLowerCase();
  return media === "application/json";
}

/** Null when the request may start a live run; otherwise what to answer, before the body is read. */
export function checkLiveRequest(request: Request): RequestRefusal | null {
  const host = loopbackHost(request.headers.get("host"));
  if (host === null) return { status: 403, field: "host", message: LOCAL_ONLY };

  const origin = request.headers.get("origin");
  if (origin !== null) {
    const own = new Set([`http://${host}`, `https://${host}`]);
    if (!own.has(origin.trim().toLowerCase())) {
      return { status: 403, field: "origin", message: LOCAL_ONLY };
    }
  }
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && !SAME_SITE.has(site.trim().toLowerCase())) {
    return { status: 403, field: "sec-fetch-site", message: LOCAL_ONLY };
  }

  if (!isJson(request.headers.get("content-type"))) {
    return { status: 415, field: "content-type", message: "The body must be application/json." };
  }
  return null;
}
