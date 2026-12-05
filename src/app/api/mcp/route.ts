import { createMcpHandler } from "mcp-handler";
import { cappedMcp } from "@/lib/agent/mcp-request";
import { mcpServerVersion, mcpTools } from "@/lib/agent/mcp-tools";
import { registry } from "@/lib/content/registry";

// W-1 · the remote MCP server (spec 05 section 1, D-069): `mcp-handler` 2 over stateless
// Streamable HTTP, a fresh server per request and no store, mounted at this route. It serves the
// registry's read tools and nothing else; `draft_contact` is never among them (D-029). Public on
// every deployment: a call is a few comparisons over the registry built at module load, and no
// model, network or secret is reached.
//
// `maxSubscriptions: 0` refuses `subscriptions/listen` without opening a stream, because this
// server has nothing to notify; `telemetry: false` writes no spans. `cappedMcp` caps the body and
// marks every answer `no-store` (src/lib/agent/mcp-request.ts).

export const runtime = "nodejs";
export const maxDuration = 30;

// Built once, here at module load: `mcp-handler` calls the callback below for every request (a
// fresh server each time), so a config that would serve `draft_contact` or a tool with no read
// implementation must throw now, failing `next build` and the route's first import, rather than on
// every request (D-069 item 2).
const tools = mcpTools();

const handler = cappedMcp(
  createMcpHandler(
    (server) => {
      for (const tool of tools) server.registerTool(tool.name, tool.meta, tool.run);
    },
    {
      serverInfo: { name: registry.config.mcp.name, version: mcpServerVersion() },
      maxSubscriptions: 0,
      telemetry: false,
    },
  ),
);

// The handler answers every method but POST with the SDK's own 405 (`Allow: POST`), which `cappedMcp`
// marks `no-store` and `nosniff`. A method not exported here would get Next.js's bare 405, and
// OPTIONS its automatic 204, without either header (spec 05 section 1, D-069 item 5), so every
// method goes to it; HEAD takes GET's. The server sets no CORS headers, so a preflight fails either
// way.
export {
  handler as GET,
  handler as POST,
  handler as PUT,
  handler as DELETE,
  handler as PATCH,
  handler as OPTIONS,
};
