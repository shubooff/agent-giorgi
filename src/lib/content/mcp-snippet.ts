import type { CallState } from "@/lib/run/state";
import type { AgentConfig, ToolName } from "@/lib/schema";

// The MCP tab's words that are built rather than written (spec 05 section 6, D-052).

// The path the MCP server is mounted at (spec 05 section 1).
export const MCP_PATH = "/api/mcp";

// The install command, v18's form with the endpoint interpolated: the one template (spec 05 section
// 6). W-1 ran it as printed with Claude Code 2.1.325 against a local production build: it adds the
// server, which connects and lists its tools.
export function mcpSnippet(name: string, origin: string): string {
  return `claude mcp add --transport http ${name} ${origin}${MCP_PATH}`;
}

export type McpRow = {
  readonly name: ToolName;
  readonly returns: string;
  readonly exposure: AgentConfig["tools"][number]["mcp"];
};

// One row per configured tool, in order. A tool reads `exposed` only when the server serves it —
// the registry's `mcpTools`, the list `mcpTools()` serves from (spec 05 section 6) — so the tab can
// neither list a tool the server does not serve nor hide one it does; otherwise `later` for one
// that arrives later, and `never` (`not exposed`) for the rest.
export function mcpRows(
  tools: AgentConfig["tools"],
  served: readonly ToolName[],
): readonly McpRow[] {
  return tools.map((tool) => ({
    name: tool.name,
    returns: tool.returns,
    exposure: served.includes(tool.name) ? "exposed" : tool.mcp === "later" ? "later" : "never",
  }));
}

type McpWords = AgentConfig["ui"]["mcp"];

export type McpCallView = Pick<
  CallState,
  "tool" | "input" | "status" | "summary" | "itemCount" | "sourceIds" | "durationMs" | "message"
>;

// The recorded call as the tab prints it, from the call's own fields and nothing else (spec 05
// section 6): the request as `tools/call <tool>` with the recorded input, then — once the result or
// the error has arrived — the reply as the result's summary, item count, source ids and the round
// trip the recorder measured. A trace holds no JSON-RPC envelope, so none is printed: no `jsonrpc`,
// no `id`, no result body (rule 3).
export function mcpCallText(call: McpCallView, words: McpWords): string {
  const request = `${words.request} · ${words.method} ${call.tool}\n${json(call.input)}`;
  if (call.status === "done") {
    const reply = {
      summary: call.summary,
      itemCount: call.itemCount,
      sourceIds: call.sourceIds,
      durationMs: call.durationMs,
    };
    return `${request}\n\n${words.response}\n${json(reply)}`;
  }
  if (call.status === "error") {
    const reply = { message: call.message, durationMs: call.durationMs };
    return `${request}\n\n${words.response}\n${json(reply)}`;
  }
  return request;
}

function json(value: unknown): string {
  return JSON.stringify(value, null, 2) ?? "null";
}
