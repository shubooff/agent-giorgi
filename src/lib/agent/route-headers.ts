// The headers every answer of the POST-only routes carries (`/api/agent`, `/api/contact`,
// `/api/mcp`; spec 04 sections 2 and 8, spec 05 section 1): never cached, and never sniffed as
// another type than the one it says (security L3 of the review of batch b-19, D-066, D-069 item 5).
export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

/**
 * The answer of a POST-only route to every other method (#263). A route exports it for `GET`,
 * `HEAD`, `PUT`, `DELETE`, `PATCH` and `OPTIONS`, because a method it does not export is answered
 * by Next.js 16.4 itself (`autoImplementMethods`): a bare 405, `HEAD` as `GET`, and `OPTIONS` as a
 * 204 with `Allow`, none of them with these headers. It reads nothing of the request, so it costs
 * no environment read, no bot check and no body. It names no `Access-Control-*` header, so a
 * cross-origin preflight still fails.
 */
export function methodNotAllowed(): Response {
  return new Response(null, { status: 405, headers: { Allow: "POST", ...NO_STORE_HEADERS } });
}
