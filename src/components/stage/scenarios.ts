import { blockFor } from "@/lib/agent/blocks";
import { readMemory, searchAdrs } from "@/lib/agent/tools";
import type { AgentEvent } from "@/lib/schema";

// Run states for `/e2e/states`, built on the server from the real registry, the real read tools and
// the real block builders, so a state on the sheet is a state the application can actually reach.
//
// **Why these exist.** The stage's behaviour — opening, focus, `Esc`, the approval — is reachable
// only by playing a run, and `/?fixture=…&pause=…` cannot play one yet: `FIXTURE_MODULES` is empty
// because importing `tests/fixtures/` from app code ships it (spec 03 §7.1, an open question on
// R-1). Until that route works, the sheet is where a browser test reaches a run state, which is
// what spec 03 §7.2 already calls the second test-only route for.
//
// The `adr` list mirrors `tests/fixtures/adr-run.json` event for event, including its offsets and
// its `outputTokens: null`, so the assertions move to the fixture route unchanged when it works. It
// cannot import that file (rule 19), which is the one reason the numbers appear twice.
//
// This module is imported only by `src/app/e2e/states/page.tsx`, a Server Component behind the
// `e2e` flag, and its output reaches the browser as that page's props. Nothing here is in a client
// chunk.

export type ScenarioName = "adr" | "contact";

const AGENT_PROMPT =
  "How does Giorgi decide between the obvious option and the one that survives scale?";
const CONTACT_PROMPT = "I would like to talk to Giorgi about a role.";

const NARRATIVE =
  "Giorgi records each architecture decision with both options side by side, so the trade-off " +
  "stays visible after the choice is made [adr-001]. The obvious option is cheap to build and " +
  "pays for itself in stale data nobody can account for; the one he kept tags every read with " +
  "the entities it touched and lets the writer drive invalidation [adr-002].";

async function adrRun(): Promise<readonly AgentEvent[]> {
  const memory = await readMemory({ cluster: "enterprise-ecommerce" });
  const adrs = await searchAdrs({ limit: 2 });

  const topology = blockFor.read_memory?.(
    memory,
    { cluster: "enterprise-ecommerce" },
    { id: "block-topology-1", durationMs: 71 },
  );
  const adrCard = blockFor.search_adrs?.(adrs, { limit: 2 }, { id: "block-adr-1", durationMs: 97 });
  if (topology === undefined || adrCard === undefined) {
    throw new Error("/e2e/states: the sample corpus produced no topology or ADR block");
  }

  return [
    {
      type: "run-start",
      seq: 0,
      atMs: 0,
      runId: "states-adr",
      mode: "replay",
      prompt: AGENT_PROMPT,
      queryId: "adr-tradeoffs",
    },
    {
      type: "tool-call",
      seq: 1,
      atMs: 318,
      callId: "call_memory_1",
      nodeSlug: "memory_enterprise_ecommerce",
      tool: "read_memory",
      input: { cluster: "enterprise-ecommerce" },
    },
    {
      type: "tool-result",
      seq: 2,
      atMs: 392,
      callId: "call_memory_1",
      nodeSlug: "memory_enterprise_ecommerce",
      summary: `${memory.itemCount} items`,
      durationMs: 71,
      itemCount: memory.itemCount,
      sourceIds: memory.items.map((item) => item.id),
    },
    {
      type: "tool-call",
      seq: 3,
      atMs: 806,
      callId: "call_adr_1",
      nodeSlug: "tool_adr_retriever",
      tool: "search_adrs",
      input: { limit: 2 },
    },
    {
      type: "tool-result",
      seq: 4,
      atMs: 903,
      callId: "call_adr_1",
      nodeSlug: "tool_adr_retriever",
      summary: `${adrs.itemCount} records`,
      durationMs: 97,
      itemCount: adrs.itemCount,
      sourceIds: adrs.adrs.map((adr) => adr.id),
    },
    { type: "synthesis-start", seq: 5, atMs: 1574 },
    { type: "block", seq: 6, atMs: 1580, block: topology },
    { type: "block", seq: 7, atMs: 1586, block: adrCard },
    { type: "text-delta", seq: 8, atMs: 1802, text: NARRATIVE },
    {
      type: "eval-result",
      seq: 9,
      atMs: 2135,
      verdict: "verified",
      checks: [
        { name: "schema", pass: true, detail: "two blocks parsed against UiBlockSchema" },
        { name: "grounding", pass: true, detail: "every cited id was returned by a tool" },
        { name: "tool-use", pass: true, detail: "read_memory and search_adrs both ran" },
        { name: "completion", pass: true, detail: "finishReason stop, output token count missing" },
      ],
    },
    {
      type: "run-finish",
      seq: 10,
      atMs: 2182,
      totalMs: 2182,
      usage: { inputTokens: 2411, outputTokens: null, steps: 3, finishReason: "stop" },
    },
  ];
}

// The scripted contact sequence of spec 03 §5, with no draft on the `approval-request` and
// `draft: null` on the card, because no model ran and the form starts empty. `run-finish` carries
// zeros, which is true.
function contactRun(): readonly AgentEvent[] {
  return [
    {
      type: "run-start",
      seq: 0,
      atMs: 0,
      runId: "states-contact",
      mode: "replay",
      prompt: CONTACT_PROMPT,
      queryId: "contact-giorgi",
    },
    {
      type: "tool-call",
      seq: 1,
      atMs: 240,
      callId: "call_contact_1",
      nodeSlug: "tool_contact_dispatch",
      tool: "contact_dispatch",
      input: {},
    },
    {
      type: "approval-request",
      seq: 2,
      atMs: 268,
      callId: "call_contact_1",
      nodeSlug: "tool_contact_dispatch",
      approvalId: "approval-states-1",
    },
    {
      type: "block",
      seq: 3,
      atMs: 300,
      block: {
        block: "contact-card",
        id: "block-contact-1",
        sourceIds: [],
        sample: false,
        state: "form",
        draft: null,
        message: null,
      },
    },
    {
      type: "eval-result",
      seq: 4,
      atMs: 420,
      verdict: "verified",
      checks: [
        { name: "schema", pass: true, detail: "the contact card parsed against UiBlockSchema" },
        { name: "grounding", pass: true, detail: "no content was cited, so nothing to ground" },
        { name: "tool-use", pass: true, detail: "contact_dispatch ran and returned a draft" },
        { name: "completion", pass: true, detail: "finishReason stop, no model ran" },
      ],
    },
    {
      type: "run-finish",
      seq: 5,
      atMs: 460,
      totalMs: 460,
      usage: { inputTokens: 0, outputTokens: 0, steps: 1, finishReason: "stop" },
    },
  ];
}

export async function stageScenarios(): Promise<
  Readonly<Record<ScenarioName, readonly AgentEvent[]>>
> {
  return { adr: await adrRun(), contact: contactRun() };
}
