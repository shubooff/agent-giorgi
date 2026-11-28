import { tool, type ToolSet } from "ai";
import { registry } from "@/lib/content/registry";
import {
  ContactDispatchInputSchema,
  ContactDispatchOutputSchema,
  GetStackInputSchema,
  ReadMemoryInputSchema,
  SearchAdrsInputSchema,
  type ContactDispatchInput,
  type ContactDispatchOutput,
  type ToolName,
} from "@/lib/schema";
import { measured, type RunLedger } from "./ledger";
import { getStack, readMemory, searchAdrs } from "./tools";

// The read tools of spec 01 section 4 wrapped in `tool()` for the live path (spec 04, section 4).
// Built per request, because the ledger is per request (rule 18).
//
// `inspect_github` is deliberately absent: A-7 (#35) writes src/lib/agent/github.ts, and a tool
// registered with no implementation would be a tool the model can call and nothing can answer.
// `config.features.githubTool` gates it when it arrives; spec 04 section 4 is amended to say so.

const CLUSTERS = registry.clusters.map((cluster) => cluster.id).join(", ");

// The one thing `contact_dispatch` returns beyond the draft. It is a fresh value per call, so two
// drafts in one run — which instruction 8 of the prompt asks the model not to produce — would still
// be two distinct approvals rather than one overwriting the other.
function approvalId(): string {
  return `approval-${crypto.randomUUID()}`;
}

export async function contactDispatch(input: ContactDispatchInput): Promise<ContactDispatchOutput> {
  // Parsed again here rather than trusted from the SDK's own parse: the output schema is what the
  // evaluator re-checks, and a draft that reaches the approval card has been through this schema
  // on the way (D-018). Nothing in this function sends, reaches the network, or knows a recipient.
  return ContactDispatchOutputSchema.parse({
    draft: ContactDispatchInputSchema.parse(input),
    approvalId: approvalId(),
  });
}

export function liveTools(ledger: RunLedger): ToolSet {
  return {
    read_memory: tool({
      description: `Read one memory cluster of Giorgi's corpus and return its items with their content ids. The valid cluster values are: ${CLUSTERS}. Use it for questions about what he has worked on in an area.`,
      inputSchema: ReadMemoryInputSchema,
      execute: measured("read_memory", readMemory, ledger),
    }),
    get_stack: tool({
      description:
        "Return Giorgi's stack rows — name, category, depth, since and a note — optionally filtered by category or depth. Use it for questions about technologies and how deep his use of each one goes.",
      inputSchema: GetStackInputSchema,
      execute: measured("get_stack", getStack, ledger),
    }),
    search_adrs: tool({
      description:
        "Search Giorgi's architecture decision records by substring over title, context and tags, or by tag, and return up to `limit` of them with the obvious option and the one that survives scale. Use it for questions about decisions and trade-offs.",
      inputSchema: SearchAdrsInputSchema,
      execute: measured("search_adrs", searchAdrs, ledger),
    }),
    contact_dispatch: tool({
      description:
        "Prepare a message to Giorgi for a human to review and approve. It does not send anything and it has no recipient to choose: a person reads the draft, edits it and approves it, and only then is a message sent. Call it at most once.",
      inputSchema: ContactDispatchInputSchema,
      execute: measured("contact_dispatch", contactDispatch, ledger),
    }),
  };
}

// Rule 15's second half: the tool names given to the AI SDK are plain identifiers. The set is the
// one `ToolNameSchema` holds, so the SDK, MCP (spec 05) and the graph's `tool://` nodes cannot
// drift apart. Exported so tests/unit/live-tools.test.ts can compare the two lists.
export const LIVE_TOOL_NAMES: readonly ToolName[] = Object.freeze([
  "read_memory",
  "get_stack",
  "search_adrs",
  "contact_dispatch",
]);
