import type {
  AgentEvent,
  ContactDraft,
  EvalCheck,
  EvalVerdict,
  UiBlock,
  Usage,
} from "@/lib/schema";
import { AgentEventSchema } from "@/lib/schema";

// Event builders for the unit suites. Every one parses through AgentEventSchema before it is
// returned, so a test can never assert a transition for an event shape the contract rejects.
// `seq` is handed out by the sequence builder, because the reducer never reads it for ordering and
// a hand-numbered list drifts.

export const AGENT = "agent";
export const EVAL = "eval_engineering_standards";
export const MEMORY = "memory_ai_harnesses";
export const TOOL = "tool_adr_retriever";
export const CONTACT_NODE = "tool_contact_dispatch";
export const CONTACT_EDGE = "agent_tool_contact_dispatch";
export const TOOL_EDGE = "agent_tool_adr_retriever";
export const MEMORY_EDGE = "agent_memory_ai_harnesses";

export const PASSING_CHECKS: readonly EvalCheck[] = [
  { name: "schema", pass: true, detail: "every block parsed" },
  { name: "grounding", pass: true, detail: "every id cited was returned" },
  { name: "tool-use", pass: true, detail: "one search, one read" },
  { name: "completion", pass: true, detail: "the question was answered" },
];

export const FAILING_CHECKS: readonly EvalCheck[] = [
  { name: "schema", pass: true, detail: "every block parsed" },
  { name: "grounding", pass: false, detail: "cited adr-999, which no tool returned" },
  { name: "tool-use", pass: true, detail: "one search" },
  { name: "completion", pass: true, detail: "the question was answered" },
];

export const ZERO_USAGE: Usage = {
  inputTokens: 0,
  outputTokens: 0,
  steps: 1,
  finishReason: "stop",
};

export const SOME_USAGE: Usage = {
  inputTokens: 900,
  outputTokens: 240,
  steps: 2,
  finishReason: "stop",
};

export const DRAFT: ContactDraft = {
  name: "Dana Reed",
  email: "dana@example.com",
  message: "We are hiring a solutions architect and your harness work is the reason I am writing.",
  context: "Contact Giorgi",
};

const TOPOLOGY_BLOCK: UiBlock = {
  block: "topology-card",
  id: "b-topology",
  sourceIds: ["ai-harnesses"],
  sample: true,
  cluster: {
    id: "ai-harnesses",
    label: "ai-harnesses",
    caption: "Typed tools, evaluation, approval gates",
  },
  items: [{ id: "adr-001", kind: "adr", title: "Approval before any write" }],
  durationMs: 31,
};

type Pending = (seq: number, atMs: number) => AgentEvent;

function parse(event: unknown): AgentEvent {
  return AgentEventSchema.parse(event);
}

export function runStart(
  options: { runId?: string; mode?: "replay" | "live"; prompt?: string; queryId?: string } = {},
): Pending {
  return (seq, atMs) =>
    parse({
      type: "run-start",
      seq,
      atMs,
      runId: options.runId ?? "run-1",
      mode: options.mode ?? "replay",
      prompt: options.prompt ?? "What has Giorgi built with AI agents?",
      queryId: options.queryId ?? "agent-harness",
    });
}

export function toolCall(
  callId: string,
  nodeSlug: string,
  tool: string,
  input: unknown = { query: "harness" },
): Pending {
  return (seq, atMs) => parse({ type: "tool-call", seq, atMs, callId, nodeSlug, tool, input });
}

export function toolResult(
  callId: string,
  nodeSlug: string,
  options: {
    summary?: string;
    durationMs?: number;
    itemCount?: number;
    sourceIds?: readonly string[];
  } = {},
): Pending {
  return (seq, atMs) =>
    parse({
      type: "tool-result",
      seq,
      atMs,
      callId,
      nodeSlug,
      summary: options.summary ?? "2 matches",
      durationMs: options.durationMs ?? 42,
      itemCount: options.itemCount ?? 2,
      sourceIds: options.sourceIds ?? [],
    });
}

export function toolError(callId: string, nodeSlug: string, message = "upstream 502"): Pending {
  return (seq, atMs) => parse({ type: "tool-error", seq, atMs, callId, nodeSlug, message });
}

export function approvalRequest(callId: string, approvalId: string, draft?: ContactDraft): Pending {
  return (seq, atMs) =>
    parse({
      type: "approval-request",
      seq,
      atMs,
      callId,
      nodeSlug: CONTACT_NODE,
      approvalId,
      ...(draft === undefined ? {} : { draft }),
    });
}

export function approvalResponse(callId: string, approvalId: string, approved: boolean): Pending {
  return (seq, atMs) =>
    parse({ type: "approval-response", seq, atMs, callId, approvalId, approved });
}

export function synthesisStart(): Pending {
  return (seq, atMs) => parse({ type: "synthesis-start", seq, atMs });
}

export function textDelta(text = "Giorgi builds "): Pending {
  return (seq, atMs) => parse({ type: "text-delta", seq, atMs, text });
}

export function block(value: UiBlock = TOPOLOGY_BLOCK): Pending {
  return (seq, atMs) => parse({ type: "block", seq, atMs, block: value });
}

export function contactBlock(
  state: "form" | "awaiting-approval" | "sent" | "failed" | "denied",
  draft: ContactDraft | null = null,
  message: string | null = null,
): Pending {
  return (seq, atMs) =>
    parse({
      type: "block",
      seq,
      atMs,
      block: {
        block: "contact-card",
        id: "b-contact",
        sourceIds: [],
        sample: false,
        state,
        draft,
        message,
      },
    });
}

export function evalResult(
  verdict: EvalVerdict = "verified",
  checks: readonly EvalCheck[] = PASSING_CHECKS,
): Pending {
  return (seq, atMs) => parse({ type: "eval-result", seq, atMs, checks, verdict });
}

export function runFinish(usage: Usage = SOME_USAGE, totalMs = 1800): Pending {
  return (seq, atMs) => parse({ type: "run-finish", seq, atMs, usage, totalMs });
}

export function runError(message = "the model stream ended early"): Pending {
  return (seq, atMs) => parse({ type: "run-error", seq, atMs, message });
}

// Numbers the events from zero and spaces them, so each builder's `seq` matches its index the way
// TraceSchema requires and a gap can be asked for where the pacing is what is under test.
export function sequence(
  pending: readonly Pending[],
  options: { gaps?: readonly number[]; step?: number } = {},
): readonly AgentEvent[] {
  const step = options.step ?? 100;
  let atMs = 0;
  return pending.map((build, index) => {
    if (index > 0) atMs += options.gaps?.[index - 1] ?? step;
    return build(index, atMs);
  });
}
