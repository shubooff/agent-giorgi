import type { TextStreamPart, ToolSet } from "ai";
import {
  AgentEventSchema,
  FinishReasonSchema,
  TOOL_CALL_INPUT_MAX_CHARS,
  ToolNameSchema,
  toolSchemas,
  type AgentEvent,
  type AnswerCard,
  type EvalCheck,
  type FinishReason,
  type ToolName,
  type ToolOutput,
  type Verdict,
} from "@/lib/schema";
import { cardsFor } from "./cards";
import { statusOf } from "./errors";
import type { RunLedger, RunLedgerSnapshot } from "./ledger";
import { logError } from "./log";
import { resultFacts } from "./results";

// S-1's server half (spec 04 section 3): one pass over `result.stream`, mapped onto the
// `AgentEvent` union v2 (D-028). Ported from `archive/a-agent-runtime` with `tool` in place of
// `nodeSlug`, the step events, and the fixes of spec 04 section 11 that are local to the adapter:
// the emitter refuses every event after a terminal one (L3, L6), durations come from a ledger keyed
// by call id (L4), and text and tool input are capped (L2). S-2 adds the tests that prove each fix
// across every fixture stream; S-3 plugs the evaluator into `evaluate`.
//
// Only types are imported from `ai`, so nothing in this module survives into a bundle that does
// not already carry the SDK (rule 4).

// The parts the adapter reads, with only the fields it reads. A real `TextStreamPart<ToolSet>` is
// assignable to this union (tests/unit/live-adapter.test.ts asserts it at the type level), and
// every part section 3.2 ignores falls into the last arm, whose `type` comes from the SDK's own
// union, so a part that stops existing stops compiling.
type Usage = {
  readonly inputTokens: number | undefined;
  readonly outputTokens: number | undefined;
  readonly inputTokenDetails?: { readonly cacheReadTokens: number | undefined };
};

type ReadPart =
  | { readonly type: "start-step" }
  | {
      readonly type: "tool-call";
      readonly toolCallId: string;
      readonly toolName: string;
      readonly input: unknown;
    }
  | {
      readonly type: "tool-result";
      readonly toolCallId: string;
      readonly toolName: string;
      readonly output: unknown;
      readonly preliminary?: boolean | undefined;
    }
  | { readonly type: "tool-error"; readonly toolCallId: string; readonly toolName: string }
  | { readonly type: "text-delta"; readonly text: string }
  | { readonly type: "finish-step"; readonly finishReason: string; readonly usage: Usage }
  | { readonly type: "finish"; readonly finishReason: string; readonly totalUsage: Usage }
  | { readonly type: "error"; readonly error: unknown }
  | { readonly type: "abort" };

export type AdapterStreamPart =
  | ReadPart
  | { readonly type: Exclude<TextStreamPart<ToolSet>["type"], ReadPart["type"]> };

// `seq` and `atMs` are the emitter's to assign, so a caller cannot hand in an offset. The omit is
// distributive: `AgentEvent` is a union, and a plain `Omit` over it would collapse it.
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type DraftEvent = DistributiveOmit<AgentEvent, "seq" | "atMs">;

export type Emitter = {
  // The event as written, or null when it was refused because the run already ended.
  readonly emit: (event: DraftEvent) => AgentEvent | null;
  // Milliseconds since `run-start` on a monotonic clock.
  readonly atMs: () => number;
  readonly ended: () => boolean;
};

const TERMINAL = new Set<AgentEvent["type"]>(["run-finish", "run-error"]);

// Spec 04 section 3.1: one emitter per run, created in the handler (rule 18). `seq` from 0, `atMs`
// from the moment the first event (`run-start`) is emitted, every event parsed with
// `AgentEventSchema` before it is written, and nothing after a terminal event (finding L3).
export function createEmitter(options: {
  readonly write: (event: AgentEvent) => void;
  readonly now?: () => number;
  readonly log?: (note: string) => void;
}): Emitter {
  const now = options.now ?? (() => performance.now());
  const log = options.log ?? ((note: string) => logError("live-adapter", note));
  let seq = 0;
  let startedAt: number | null = null;
  let ended = false;

  const atMs = (): number => {
    if (startedAt === null) startedAt = now();
    return Math.max(0, Math.round(now() - startedAt));
  };

  return {
    emit: (draft) => {
      if (ended) {
        log(`refused a '${draft.type}' event after the run ended`);
        return null;
      }
      const event = AgentEventSchema.parse({ ...draft, seq, atMs: atMs() });
      seq += 1;
      if (TERMINAL.has(event.type)) ended = true;
      options.write(event);
      return event;
    },
    atMs,
    ended: () => ended,
  };
}

/**
 * A message safe to show a visitor. A provider's own text can carry a request id, a key prefix or
 * a fragment of the prompt, so it is logged by the caller and never streamed (spec 04 section 2).
 */
export function safeErrorMessage(cause: unknown): string {
  // After the SDK's retries the status is on the RetryError's `lastError` (correctness 1).
  const status = statusOf(cause);
  if (status === 429) return "The model is rate-limited right now. Try again in a moment.";
  if (typeof status === "number" && status >= 500) {
    return "The model provider is having trouble. Try again in a moment.";
  }
  if (status === 401) return "The model key is not accepted.";
  return "The live run failed before it finished.";
}

export const STREAM_ENDED_EARLY = "The model stream ended before the run finished.";
export const INPUT_REFUSED = "the input did not match the tool's schema";
// A run raises one approval (correctness 9): a second draft would replace the first on the board.
export const ONE_DRAFT = "only one draft per run: the first awaits a person";
const TEXT_MAX = 1000;

// Spec 04 section 3.5: a text part longer than an event may carry is split, never cut, and never
// inside a surrogate pair, which would render a character the model did not write.
export function splitText(text: string, max = TEXT_MAX): string[] {
  const pieces: string[] = [];
  let current = "";
  for (const char of text) {
    if (current.length + char.length > max) {
      pieces.push(current);
      current = "";
    }
    current += char;
  }
  if (current.length > 0) pieces.push(current);
  return pieces;
}

// Spec 04 section 3.5: tool input is echoed when its JSON fits the cap, and as null otherwise.
export function cappedInput(input: unknown): unknown {
  try {
    const json = JSON.stringify(input);
    return json !== undefined && json.length <= TOOL_CALL_INPUT_MAX_CHARS ? input : null;
  } catch {
    return null;
  }
}

// AI SDK 7 also reports `interrupted`; anything outside the union is `other` (spec 04 section 3.2).
export function finishReasonOf(raw: string): FinishReason {
  const parsed = FinishReasonSchema.safeParse(raw);
  return parsed.success ? parsed.data : "other";
}

function count(value: number | undefined): number | null {
  return value === undefined ? null : value;
}

// The cards for a read tool's result, from its own output schema (spec 01 section 4).
function cardsOf<K extends ToolName>(
  tool: K,
  output: unknown,
  callId: string,
): readonly AnswerCard[] {
  const parsed = toolSchemas[tool].output.safeParse(output);
  if (!parsed.success) return [];
  return cardsFor(tool, parsed.data as ToolOutput<K>, { callId });
}

// The evaluator's seam (S-3, spec 04 section 6). Absent, no `eval-result` is emitted and the run
// ends on `run-finish`, which the reducer accepts; a trace needs both, so S-6 needs S-3.
export type EvaluateInput = {
  readonly cards: readonly AnswerCard[];
  readonly text: string;
  readonly ledger: RunLedgerSnapshot;
  readonly steps: readonly {
    readonly finishReason: FinishReason;
    readonly outputTokens: number | null;
  }[];
  readonly final: FinishReason;
  // Calls shown as `tool-error` that the ledger does not hold as failed: the SDK refused their
  // input before the tool ran (correctness 6), or the adapter refused a second draft (correctness
  // 9). Only the adapter saw them as errors.
  readonly refused: number;
};
export type Evaluate = (input: EvaluateInput) => {
  readonly checks: EvalCheck[];
  readonly verdict: Verdict;
};

export type AdapterOptions = {
  readonly stream: AsyncIterable<AdapterStreamPart>;
  readonly emitter: Emitter;
  readonly ledger: RunLedger;
  readonly evaluate?: Evaluate;
  // The tools this run gave the model. A call to any other name, a tool of the union whose config
  // status is `later` included, emits nothing (spec 04 section 3.2). Absent, every tool of the union.
  readonly offered?: ReadonlySet<string>;
  // Where a provider's own error goes: the owner's log, never the stream.
  readonly log?: (cause: unknown) => void;
};

export async function runAdapter(options: AdapterOptions): Promise<void> {
  const { emitter, ledger } = options;
  const log =
    options.log ?? ((cause: unknown) => logError("live-adapter", "the live run failed", cause));
  const emit = emitter.emit;

  let step = 0;
  let aborted = false;
  let text = "";
  let refused = 0;
  let drafted = false;
  const cards: AnswerCard[] = [];
  const steps: { finishReason: FinishReason; outputTokens: number | null }[] = [];
  // The tool of each call the board was told about, so a result names the same call.
  const calls = new Map<string, ToolName>();

  const blocks = (list: readonly AnswerCard[]): void => {
    for (const card of list) {
      cards.push(card);
      emit({ type: "block", block: card });
    }
  };

  const consume = async (): Promise<void> => {
    for await (const part of options.stream) {
      if (emitter.ended()) {
        // Anything after the terminal event is logged and dropped (section 3.4); the emitter would
        // refuse it, and the reading stops here rather than for each part.
        if (part.type !== "abort")
          log(new Error(`a '${part.type}' part arrived after the run ended`));
        break;
      }
      switch (part.type) {
        case "start-step": {
          step += 1;
          emit({ type: "step-start", step });
          break;
        }

        case "tool-call": {
          const tool = ToolNameSchema.safeParse(part.toolName);
          // An unknown tool emits nothing; the SDK's own tool-error for it follows and finds no call.
          if (!tool.success) break;
          if (options.offered !== undefined && !options.offered.has(tool.data)) break;
          calls.set(part.toolCallId, tool.data);
          emit({
            type: "tool-call",
            callId: part.toolCallId,
            step: step === 0 ? null : step,
            tool: tool.data,
            input: cappedInput(part.input),
          });
          break;
        }

        case "tool-result": {
          if (part.preliminary === true) break;
          const tool = calls.get(part.toolCallId);
          if (tool === undefined) break;
          const durationMs = ledger.get(part.toolCallId)?.durationMs ?? 0;

          if (tool === "draft_contact") {
            // The result is the human's: no tool-result here; the browser emits it after
            // POST /api/contact (D-018, spec 04 section 5).
            const out = toolSchemas.draft_contact.output.safeParse(part.output);
            if (!out.success) break;
            if (drafted) {
              refused += 1;
              emit({
                type: "tool-error",
                callId: part.toolCallId,
                tool,
                message: ONE_DRAFT,
                durationMs,
              });
              break;
            }
            drafted = true;
            emit({
              type: "approval-request",
              callId: part.toolCallId,
              tool: "draft_contact",
              draft: out.data.draft,
            });
            blocks(cardsFor("draft_contact", out.data, { callId: part.toolCallId }));
            break;
          }

          const facts = resultFacts(tool, part.output);
          if (facts === null) {
            emit({
              type: "tool-error",
              callId: part.toolCallId,
              tool,
              message: "the tool's output did not match its schema",
              durationMs,
            });
            break;
          }
          emit({
            type: "tool-result",
            callId: part.toolCallId,
            tool,
            summary: facts.summary,
            durationMs,
            itemCount: facts.itemCount,
            sourceIds: [...facts.sourceIds],
          });
          blocks(cardsOf(tool, part.output, part.toolCallId));
          break;
        }

        case "tool-error": {
          const tool = calls.get(part.toolCallId);
          if (tool === undefined) break;
          const entry = ledger.get(part.toolCallId);
          if (entry === null) refused += 1;
          emit({
            type: "tool-error",
            callId: part.toolCallId,
            tool,
            message: entry !== null && !entry.ok ? entry.message : INPUT_REFUSED,
            durationMs: entry?.durationMs ?? 0,
          });
          break;
        }

        case "text-delta": {
          text += part.text;
          for (const piece of splitText(part.text)) emit({ type: "text-delta", text: piece });
          break;
        }

        case "finish-step": {
          const finishReason = finishReasonOf(part.finishReason);
          const outputTokens = count(part.usage.outputTokens);
          steps.push({ finishReason, outputTokens });
          emit({
            type: "step-finish",
            step,
            finishReason,
            usage: {
              inputTokens: count(part.usage.inputTokens),
              outputTokens,
              cachedInputTokens: count(part.usage.inputTokenDetails?.cacheReadTokens),
            },
          });
          break;
        }

        case "finish": {
          const final = finishReasonOf(part.finishReason);
          if (options.evaluate !== undefined) {
            const result = options.evaluate({
              cards,
              text,
              ledger: ledger.snapshot(),
              steps,
              final,
              refused,
            });
            emit({ type: "eval-result", checks: result.checks, verdict: result.verdict });
          }
          emit({
            type: "run-finish",
            usage: {
              inputTokens: count(part.totalUsage.inputTokens),
              outputTokens: count(part.totalUsage.outputTokens),
              steps: steps.length,
              finishReason: final,
            },
            totalMs: emitter.atMs(),
          });
          break;
        }

        case "error": {
          log(part.error);
          // A run-error never carries a runId on the live path: only the loader's failure is a run
          // of its own (D-049, #165).
          emit({ type: "run-error", message: safeErrorMessage(part.error) });
          break;
        }

        // The visitor cancelled: nothing failed, so nothing is emitted (spec 04 section 2).
        case "abort": {
          aborted = true;
          break;
        }

        default:
          break;
      }
      if (aborted) break;
    }
  };

  try {
    await consume();
  } catch (cause) {
    log(cause);
    if (!emitter.ended()) emit({ type: "run-error", message: safeErrorMessage(cause) });
    return;
  }

  // A provider that closed early: a run-finish here would carry invented totals (rule 3).
  if (!aborted && !emitter.ended()) emit({ type: "run-error", message: STREAM_ENDED_EARLY });
}
