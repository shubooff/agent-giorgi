import "server-only";
import { createEvaluate } from "@/lib/agent/evaluator";
import { gate } from "@/lib/agent/gate";
import { createRunLedger } from "@/lib/agent/ledger";
import { createEmitter } from "@/lib/agent/live-adapter";
import { draftContact } from "@/lib/agent/tools";
import {
  type AgentConfig,
  type AgentEvent,
  type FeaturedQuery,
  type Trace,
  TraceSchema,
} from "@/lib/schema";

// #174 · The scripted contact run of spec 03 section 8.1, built in code, because the message is the
// visitor's and cannot be recorded (D-005). Nothing in it is typed for show: the gate and the
// evaluator are the functions the live endpoint runs (spec 04, D-030, D-019), the draft is what the
// `draft_contact` tool returns for the call's input, and `seq` and `atMs` are assigned by the live
// path's own emitter as each event is written, so `atMs` is this script's real time: near zero.
//
// Server only. The gate reads the registry's topic words and the config's phrases, and the tool
// reads the registry, so a client module that imported this would ship the content and the config.
// `page.tsx` runs it when `/` prerenders and hands the trace to `RunPlayer` as a prop (spec 03
// section 1). Rule 4 is not what stops it: neither the gate nor the evaluator reaches `ai`.

// The call's input: the one field the tool requires. No model chose it; `question` is the intent a
// visitor who asks how to reach him has, and the message is left for the visitor to write.
const DRAFT_INPUT = { intent: "question" } as const;
const CALL_ID = "c1";

export type ContactSequenceOptions = {
  // The monotonic clock `atMs` is measured on (the emitter's default is `performance.now`).
  readonly now?: () => number;
  // The day the sequence ran, for the envelope's `recordedAt`.
  readonly today?: () => Date;
};

/** The contact chip's query: the featured query the `draft_contact` tool names in the config. */
export function contactQuery(config: AgentConfig): FeaturedQuery {
  const id = config.tools.find((tool) => tool.name === "draft_contact")?.query ?? null;
  const query = config.featuredQueries.find((candidate) => candidate.id === id);
  if (query === undefined) throw new Error("the config names no featured query for draft_contact");
  return query;
}

export async function contactSequence(
  config: AgentConfig,
  options: ContactSequenceOptions = {},
): Promise<Trace> {
  const query = contactQuery(config);
  const events: AgentEvent[] = [];
  const emitter = createEmitter({
    write: (event) => events.push(event),
    ...(options.now === undefined ? {} : { now: options.now }),
    // A refused event would mean this script is broken: fail the build rather than ship it.
    log: (note) => {
      throw new Error(`contact sequence: ${note}`);
    },
  });
  const { maxPromptChars, maxSteps, maxOutputTokens } = config.model;

  // 0 · `run-start`: the contact chip's prompt and query id.
  emitter.emit({
    type: "run-start",
    runId: `${query.id}-1`,
    mode: "replay",
    source: "web",
    prompt: query.prompt,
    queryId: query.id,
  });

  // 1 · `gate-result`: the gate itself, over that prompt. A refusal ends the run as the live
  // endpoint ends it (spec 04 section 7.5), so a config whose prompt the gate refuses shows that.
  const screened = gate(query.prompt, { maxPromptChars });
  emitter.emit({ type: "gate-result", verdict: screened.verdict, checks: screened.checks });
  if (screened.verdict === "refuse") {
    emitter.emit({
      type: "run-finish",
      usage: { inputTokens: null, outputTokens: null, steps: 0, finishReason: null },
      totalMs: emitter.atMs(),
    });
    return envelope(config, query, events, options);
  }

  // 2 · `context-ready`: the prompt's length, as the endpoint counts it, and the model's tools.
  emitter.emit({
    type: "context-ready",
    promptChars: query.prompt.trim().length,
    toolCount: config.tools.filter((tool) => tool.status === "built").length,
  });

  // 3 to 5 · one step, one call, and the draft the tool returns for it.
  emitter.emit({ type: "step-start", step: 1 });
  emitter.emit({
    type: "tool-call",
    callId: CALL_ID,
    step: 1,
    tool: "draft_contact",
    input: DRAFT_INPUT,
  });
  const ledger = createRunLedger();
  const started = emitter.atMs();
  const output = await draftContact(DRAFT_INPUT);
  ledger.record(CALL_ID, "draft_contact", DRAFT_INPUT, output, emitter.atMs() - started);
  emitter.emit({
    type: "approval-request",
    callId: CALL_ID,
    tool: "draft_contact",
    draft: output.draft,
  });

  // 6 · `step-finish`: no model ran, so no usage field is a number.
  emitter.emit({
    type: "step-finish",
    step: 1,
    finishReason: "stop",
    usage: { inputTokens: null, outputTokens: null, cachedInputTokens: null },
  });

  // 7 · `eval-result`: the evaluator itself, over what events 0 to 6 did, with the config's limits.
  const verdict = createEvaluate({ maxSteps, maxOutputTokens })({
    cards: [],
    text: "",
    ledger: ledger.snapshot(),
    steps: [{ finishReason: "stop", outputTokens: null }],
    final: "stop",
    refused: 0,
  });
  emitter.emit({ type: "eval-result", checks: verdict.checks, verdict: verdict.verdict });

  // 8 · `run-finish`.
  emitter.emit({
    type: "run-finish",
    usage: { inputTokens: null, outputTokens: null, steps: 1, finishReason: "stop" },
    totalMs: emitter.atMs(),
  });
  return envelope(config, query, events, options);
}

// The trace envelope: a web run carries the config's model id (spec 01 section 1.6), though no
// model ran in it; the badge reads `REPLAY · scripted` from the player, not from this envelope.
function envelope(
  config: AgentConfig,
  query: FeaturedQuery,
  events: readonly AgentEvent[],
  options: ContactSequenceOptions,
): Trace {
  const today = options.today?.() ?? new Date();
  return TraceSchema.parse({
    queryId: query.id,
    recordedAt: today.toISOString().slice(0, 10),
    model: config.model.id,
    prompt: query.prompt,
    events,
  });
}
