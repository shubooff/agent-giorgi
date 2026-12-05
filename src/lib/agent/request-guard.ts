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
// The refusals reuse `bad-request` with the field that failed (spec 01 section 1.8): the ask box
// shows them as it shows any other bad request, and none of them is a state a visitor reaches.

export type RequestRefusal = {
  readonly status: 403 | 415;
  readonly field: "host" | "origin" | "sec-fetch-site" | "content-type";
  readonly message: string;
};

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);
const SAME_SITE = new Set(["same-origin", "none"]);
const LOCAL_ONLY = "The live endpoint answers only a same-origin request on this machine.";

/** The `Host` header's value, lower-cased, when it names a loopback host and nothing else. */
export function loopbackHost(host: string | null): string | null {
  if (host === null) return null;
  const value = host.trim().toLowerCase();
  if (value.length === 0 || /[\s/@\\?#]/.test(value)) return null;
  let parsed: URL;
  try {
    parsed = new URL(`http://${value}`);
  } catch {
    return null;
  }
  // The round trip refuses anything the URL parser would have rewritten (a trailing dot, a
  // percent-encoded name, an IPv4 address in another notation).
  if (parsed.host !== value || !LOOPBACK.has(parsed.hostname)) return null;
  return value;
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
