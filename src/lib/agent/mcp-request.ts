import { NO_STORE_HEADERS } from "@/lib/agent/route-headers";

// What `/api/mcp` does around `mcp-handler` (spec 05 section 1, D-069). The route is public on every
// deployment and reads no secret, so what it guards is the function's memory and the client's
// cache, not a key:
//
// - **The body is capped.** `mcp-handler` 2 reads a JSON body whole (`req.clone().json()`) before
//   the SDK's own 4 MiB limit applies, so the route measures it first, as `readCappedBody` does
//   for `/api/agent`: a declared length over the cap is refused before a byte is read, and a
//   chunked body is read no further than just past it. The largest request a client of these tools sends — `initialize` with its
//   capabilities, or a call whose arguments the schemas cap at 40 characters — is well under 1 KiB.
// - **Nothing is cached.** Every answer is one JSON-RPC exchange; `no-store` keeps any cache in
//   between from holding one, and `nosniff` keeps a browser from reading it as anything else.

export const MCP_BODY_MAX_BYTES = 16 * 1024;

const COMMON = NO_STORE_HEADERS;

function withCommonHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(COMMON)) headers.set(key, value);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

// The SDK's own shape for an oversized body (a JSON-RPC error with no id), with the route's limit.
function tooLarge(): Response {
  const body = {
    jsonrpc: "2.0",
    error: {
      code: -32000,
      message: `The request body is over ${String(MCP_BODY_MAX_BYTES)} bytes.`,
    },
    id: null,
  };
  return new Response(JSON.stringify(body), {
    status: 413,
    headers: { "Content-Type": "application/json; charset=utf-8", ...COMMON },
  });
}

/**
 * Whether the body is over `max` bytes: a declared length over it is refused before a byte is read;
 * otherwise a clone is read no further than just past it. The clone tees the stream, so what is
 * read here stays buffered for the handler, and the request it gets is the one that arrived (a new
 * Request of a value is a load rule 5 cannot read). A tee's branch finishes cancelling only once
 * both have, so the clone's cancel is not awaited; the caller cancels the other branch.
 */
async function overCap(request: Request, max: number): Promise<boolean> {
  const declared = request.headers.get("content-length");
  if (declared !== null) {
    const length = Number(declared);
    if (!Number.isFinite(length) || length > max) return true;
  }
  const body = request.clone().body;
  if (body === null) return false;
  const reader = body.getReader();
  let total = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return false;
    total += value.byteLength;
    if (total > max) {
      void reader.cancel().catch(() => {});
      return true;
    }
  }
}

/** Wrap an MCP handler so it only ever sees a body under the cap, and answers uncacheably. */
export function cappedMcp(
  handler: (request: Request) => Promise<Response>,
): (request: Request) => Promise<Response> {
  return async (request) => {
    if (await overCap(request, MCP_BODY_MAX_BYTES)) {
      await request.body?.cancel().catch(() => {});
      return tooLarge();
    }
    return withCommonHeaders(await handler(request));
  };
}
