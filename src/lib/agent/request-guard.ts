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

const OWN_PAGE_ONLY = "The live endpoint answers only this site's own page.";

/**
 * Null when the request may start a live run; otherwise what to answer, before the body is read.
 *
 * `local` (D-065): a loopback `Host`, an `Origin` that is absent or the request's own, a
 * `Sec-Fetch-Site` that is absent, `same-origin` or `none`, and a JSON body; the recorder posts
 * without `Origin` from Node.
 *
 * `deployed` (D-076): there is no loopback host to ask for, so the request must come from this
 * site's page, as on `/api/contact` (D-066): an `Origin` that is present and is `https://` and the
 * request's `Host` (on Vercel the domain the visitor reached, which routes only to this project), no
 * `Sec-Fetch-Site` other than `same-origin`, and a JSON body. A page on another site cannot forge
 * `Origin`; a client that can is a non-browser client, which BotID has already refused.
 */
export function checkLiveRequest(
  request: Request,
  where: "local" | "deployed" = "local",
): RequestRefusal | null {
  return where === "local" ? checkLocal(request) : checkDeployed(request);
}

function checkLocal(request: Request): RequestRefusal | null {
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
  return checkJson(request);
}

// A host name with an optional port, and nothing a URL parser would rewrite: lower-case letters,
// digits, dots and hyphens. Vercel's `Host` is a domain of this project; anything else is refused.
const HOST_NAME = /^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?(?::[1-9][0-9]{0,4})?$/;

function checkDeployed(request: Request): RequestRefusal | null {
  const host = request.headers.get("host")?.trim().toLowerCase() ?? "";
  if (!HOST_NAME.test(host)) return { status: 403, field: "host", message: OWN_PAGE_ONLY };

  const origin = request.headers.get("origin")?.trim().toLowerCase();
  if (origin !== `https://${host}`) {
    return { status: 403, field: "origin", message: OWN_PAGE_ONLY };
  }
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site.trim().toLowerCase() !== "same-origin") {
    return { status: 403, field: "sec-fetch-site", message: OWN_PAGE_ONLY };
  }
  return checkJson(request);
}

function checkJson(request: Request): RequestRefusal | null {
  if (!isJson(request.headers.get("content-type"))) {
    return { status: 415, field: "content-type", message: "The body must be application/json." };
  }
  return null;
}

// The one header the per-IP limit reads on a deployment (spec 06 section 5, D-076). What Vercel's
// request-headers page says of it (read 2026-12-06) is only that it is "identical to the
// `x-forwarded-for` header", which `x-forwarded-for` may not stay behind a proxy on top of Vercel;
// of `x-forwarded-for` it says it is the client's public address and that Vercel overwrites it "to
// prevent IP spoofing". That Vercel also overwrites an `x-vercel-forwarded-for` the visitor sends
// is not documented, and is checked on the deployment before live prompts open (spec 06 section 8,
// Y-4; review of batch b-24, finding 3). Anything that is not exactly one address is refused, not
// guessed at: a guess would put every such request in one bucket or none.
const CLIENT_IP_HEADER = "x-vercel-forwarded-for";
const IPV4 =
  /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])$/;
const IPV6 = /^[0-9a-f:]{2,39}$/;

/**
 * The limit key's source for this request, or null when it is unknown. Locally the server is
 * loopback-only (D-065), so every request is the owner's and shares one key. On a deployment it is
 * the client's address from Vercel's header; an IPv6 address is cut to its /64, the block one
 * subscriber is usually given, so a visitor cannot step through the addresses of their own block.
 */
export function clientKey(request: Request, where: "local" | "deployed"): string | null {
  if (where === "local") return "loopback";
  const value = request.headers.get(CLIENT_IP_HEADER)?.trim().toLowerCase() ?? "";
  if (IPV4.test(value)) return value;
  if (IPV6.test(value)) return ipv6Block(value);
  return null;
}

/** The first four groups of an IPv6 address written in full, or null when it is not one. */
export function ipv6Block(address: string): string | null {
  const halves = address.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] === "" ? [] : (halves[0] ?? "").split(":");
  const tail = halves.length === 2 ? (halves[1] === "" ? [] : (halves[1] ?? "").split(":")) : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const groups = [
    ...head,
    ...Array.from({ length: halves.length === 2 ? missing : 0 }, () => "0"),
    ...tail,
  ];
  if (!groups.every((group) => /^[0-9a-f]{1,4}$/.test(group))) return null;
  return `${groups
    .slice(0, 4)
    .map((group) => group.padStart(4, "0"))
    .join(":")}::/64`;
}
