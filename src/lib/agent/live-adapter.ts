import type { TextStreamPart, ToolSet } from "ai";
import {
  AgentEventSchema,
  ContactDispatchOutputSchema,
  toolSchemas,
  ToolNameSchema,
  type AgentEvent,
  type ToolName,
  type UiBlock,
  type Usage,
} from "@/lib/schema";
import { blockFor } from "./blocks";
import { evaluate } from "./evaluator";
import { toolErrorMessage, type RunLedger } from "./ledger";
import { logError } from "./log";
import { resultFacts } from "./results";

// A-2's server half: one pass over `result.stream`, one `AgentEvent` out per mapped part (spec 04,
// section 3.1). It runs on the server, which is what makes the tool durations real, keeps `ai` out
// of the client bundle (rule 4) and lets the evaluator run before the stream closes.
//
// Only types are imported from `ai` here, so nothing in this module survives into a bundle that
// does not already need the SDK.

// The parts the adapter reads, with only the fields it reads. A real `TextStreamPart<ToolSet>` is
// assignable to this — `tests/unit/live-adapter.test.ts` asserts that at the type level — and every
// part the table of spec 04 section 3.1 ignores falls into the last arm, whose `type` is taken from
// the SDK's own union so a part that stops existing stops compiling.
//
// Why not the SDK's type directly: a `finish-step` carries a response envelope and a performance
// record the adapter never looks at, so a hand-written fixture of one would be a page of fields
// chosen to satisfy a compiler. Declaring what is consumed keeps the fixture about the mapping.
type ReadPart =
  | { readonly type: "start" }
  | { readonly type: "finish-step" }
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
      readonly input: unknown;
      readonly output: unknown;
    }
  | {
      readonly type: "tool-error";
      readonly toolCallId: string;
      readonly toolName: string;
      readonly error: unknown;
    }
  | { readonly type: "text-start" }
  | { readonly type: "text-delta"; readonly text: string }
  | {
      readonly type: "finish";
      readonly finishReason: string;
      readonly totalUsage: {
        readonly inputTokens: number | undefined;
        readonly outputTokens: number | undefined;
      };
    }
  | { readonly type: "error"; readonly error: unknown }
  | { readonly type: "abort" };

export type AdapterStreamPart =
  | ReadPart
  | { readonly type: Exclude<TextStreamPart<ToolSet>["type"], ReadPart["type"]> };

export type AdapterOptions = {
  readonly stream: AsyncIterable<AdapterStreamPart>;
  readonly write: (event: AgentEvent) => void;
  readonly ledger: RunLedger;
  readonly prompt: string;
  readonly runId: string;
  readonly limits: { readonly maxSteps: number; readonly maxOutputTokens: number };
  // registry.nodeForTool in the route; a test's own map in the unit suite (D-002).
  readonly nodeFor: (tool: string, input: unknown) => string | undefined;
  // Injected so a test can assert offsets without waiting. Monotonic: a time sync in the middle of
  // a run must not be able to move an offset backwards.
  readonly now?: () => number;
  // Where a provider's own text goes. It can carry a request id, a key prefix or a fragment of the
  // prompt, so it is logged and never streamed (spec 04, section 2).
  readonly log?: (cause: unknown) => void;
};

const CONTACT_TOOL: ToolName = "contact_dispatch";

// `seq` and `atMs` are the adapter's to assign, so a caller cannot hand in an offset. The omit is
// distributive, because `AgentEvent` is a union and a plain `Omit` over one would collapse it to
// its common fields.
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type DraftEvent = DistributiveOmit<AgentEvent, "seq" | "atMs">;

/**
 * A message safe to show a visitor. A provider's own text can carry a request id, a key prefix or a
 * fragment of the prompt, so it is logged by the caller and never streamed (spec 04, section 2).
 */
export function safeErrorMessage(cause: unknown): string {
  const status =
    typeof cause === "object" && cause !== null && "statusCode" in cause
      ? (cause as { statusCode?: unknown }).statusCode
      : undefined;
  if (status === 429) return "The model is rate-limited right now. Try again in a moment.";
  if (typeof status === "number" && status >= 500) {
    return "The model provider is having trouble. Try again in a moment.";
  }
  if (typeof status === "number" && status === 401) return "The model key is not accepted.";
  return "The live run failed before it finished.";
}

export async function runAdapter(options: AdapterOptions): Promise<void> {
  const { write, ledger, nodeFor } = options;
  const now = options.now ?? (() => performance.now());

  let seq = 0;
  let startedAt: number | null = null;
  let steps = 0;
  let blockCount = 0;
  let text = "";
  let synthesisEmitted = false;
  // The two halves of section 3.3's rule: whether the step now open has produced a tool result,
  // and whether a step that has already *closed* produced one. The second is the latch
  // `synthesis-start` reads, because the rule is "the first `text-start` that follows a
  // `finish-step` which contained at least one tool result".
  let stepHasToolResult = false;
  let aClosedStepHadToolResult = false;
  let finished = false;
  const blocks: UiBlock[] = [];
  // The call id each tool name's open calls were given, so a `tool-result` can name the same call
  // the `tool-call` event named (the reducer keys calls by `callId`, spec 02 section 4.1).
  const pendingCalls = new Map<string, { readonly tool: ToolName; readonly nodeSlug: string }>();

  function atMs(): number {
    if (startedAt === null) startedAt = now();
    return Math.max(0, Math.round(now() - startedAt));
  }

  function emit(event: DraftEvent): void {
    const parsed = AgentEventSchema.parse({ ...event, seq, atMs: atMs() });
    seq += 1;
    write(parsed);
  }

  function emitSynthesisStart(): void {
    if (synthesisEmitted) return;
    synthesisEmitted = true;
    emit({ type: "synthesis-start" });
  }

  function toolNameOf(raw: string): ToolName | null {
    const parsed = ToolNameSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  }

  const consume = async (): Promise<void> => {
    for await (const part of options.stream) {
      switch (part.type) {
        case "start": {
          emit({
            type: "run-start",
            runId: options.runId,
            mode: "live",
            prompt: options.prompt,
            queryId: null,
          });
          break;
        }

        case "finish-step": {
          steps += 1;
          if (stepHasToolResult) aClosedStepHadToolResult = true;
          stepHasToolResult = false;
          break;
        }

        case "tool-call": {
          const tool = toolNameOf(part.toolName);
          const nodeSlug = tool === null ? undefined : nodeFor(tool, part.input);
          // An unknown tool or an input that maps to no node emits nothing and the run continues: a
          // `tool-call` with no node would be a call the graph cannot show (spec 04, section 3.1).
          if (tool === null || nodeSlug === undefined) break;
          pendingCalls.set(part.toolCallId, { tool, nodeSlug });
          emit({
            type: "tool-call",
            callId: part.toolCallId,
            nodeSlug,
            tool,
            input: part.input,
          });
          break;
        }

        case "tool-result": {
          const call = pendingCalls.get(part.toolCallId);
          if (call === undefined) break;
          stepHasToolResult = true;
          const entry = ledger.take(call.tool);
          const durationMs = entry?.durationMs ?? 0;

          if (call.tool === CONTACT_TOOL) {
            // The result is the human's, so no `tool-result` is emitted here: the tool returned a
            // validated draft, the approval is raised with it, and the client emits the result after
            // POST /api/contact (D-018).
            const draft = ContactDispatchOutputSchema.safeParse(part.output);
            if (!draft.success) break;
            emit({
              type: "approval-request",
              callId: part.toolCallId,
              nodeSlug: call.nodeSlug,
              approvalId: draft.data.approvalId,
              draft: draft.data.draft,
            });
            const card = blockFor.contact_dispatch?.(draft.data, draft.data.draft, {
              id: `b-${String(blockCount)}`,
              durationMs,
            });
            if (card !== undefined) {
              blockCount += 1;
              blocks.push(card);
              emit({ type: "block", block: card });
            }
            break;
          }

          const facts = resultFacts(call.tool, part.output);
          if (facts === null) break;
          emit({
            type: "tool-result",
            callId: part.toolCallId,
            nodeSlug: call.nodeSlug,
            summary: facts.summary,
            durationMs,
            itemCount: facts.itemCount,
            sourceIds: [...facts.sourceIds],
          });

          const built = buildBlock(call.tool, part.output, part.input, {
            id: `b-${String(blockCount)}`,
            durationMs,
          });
          if (built !== undefined) {
            blockCount += 1;
            blocks.push(built);
            emit({ type: "block", block: built });
          }
          break;
        }

        case "tool-error": {
          const call = pendingCalls.get(part.toolCallId);
          if (call === undefined) break;
          // Claimed even when the entry turns out to be a success, so the next result of this tool
          // still lines up with the next call. The message is the wrapper's record of what the
          // tool threw; the part's own error is the fallback for a failure the wrapper never saw —
          // an input the SDK refused before `execute` ran.
          const entry = ledger.take(call.tool);
          emit({
            type: "tool-error",
            callId: part.toolCallId,
            nodeSlug: call.nodeSlug,
            message: entry?.ok === false ? entry.message : toolErrorMessage(part.error),
          });
          break;
        }

        case "text-start": {
          // Decided from the stream as it arrives: the first text that follows a step which held a
          // tool result is the synthesis (spec 04, section 3.3). Text before the first tool result is
          // the model thinking out loud and starts nothing.
          if (aClosedStepHadToolResult) emitSynthesisStart();
          break;
        }

        case "text-delta": {
          text += part.text;
          emit({ type: "text-delta", text: part.text });
          break;
        }

        case "finish": {
          // A run that called no tool and wrote no text after one still gets exactly one
          // `synthesis-start`, so the graph is never left mid-sequence (spec 04, section 3.3).
          emitSynthesisStart();
          const usage: Usage = {
            inputTokens: part.totalUsage.inputTokens ?? null,
            outputTokens: part.totalUsage.outputTokens ?? null,
            steps,
            finishReason: part.finishReason,
          };
          const evaluation = evaluate({
            blocks,
            text,
            ledger: ledger.snapshot(),
            usage,
            limits: options.limits,
          });
          emit({
            type: "eval-result",
            checks: [...evaluation.checks],
            verdict: evaluation.verdict,
          });
          emit({ type: "run-finish", usage, totalMs: atMs() });
          finished = true;
          break;
        }

        case "error": {
          emit({ type: "run-error", message: safeErrorMessage(part.error) });
          finished = true;
          break;
        }

        // The visitor cancelled; nothing failed, so nothing is emitted (spec 04, section 2).
        case "abort": {
          finished = true;
          break;
        }

        default:
          break;
      }
    }
  };

  try {
    await consume();
  } catch (cause) {
    (options.log ?? ((value: unknown) => logError("live-adapter", "the run failed", value)))(cause);
    if (!finished) {
      finished = true;
      emit({ type: "run-error", message: safeErrorMessage(cause) });
    }
  }

  if (!finished) {
    // A provider that closed early, or a stream cut mid-run. A `run-finish` here would carry
    // invented totals, which rule 3 forbids.
    emit({ type: "run-error", message: "The model stream ended before the run finished." });
  }
}

// `blockFor` is a map of builders keyed by tool name, each typed against its own tool's output, so
// the call needs the key and the value to be narrowed together. The switch is what does that; a
// lookup through a union key is not assignable in either direction.
function buildBlock(
  tool: ToolName,
  output: unknown,
  input: unknown,
  context: { readonly id: string; readonly durationMs: number },
): UiBlock | undefined {
  switch (tool) {
    case "read_memory": {
      const out = toolSchemas.read_memory.output.safeParse(output);
      const inp = toolSchemas.read_memory.input.safeParse(input);
      if (!out.success || !inp.success) return undefined;
      return blockFor.read_memory?.(out.data, inp.data, context);
    }
    case "get_stack": {
      const out = toolSchemas.get_stack.output.safeParse(output);
      const inp = toolSchemas.get_stack.input.safeParse(input);
      if (!out.success || !inp.success) return undefined;
      return blockFor.get_stack?.(out.data, inp.data, context);
    }
    case "search_adrs": {
      const out = toolSchemas.search_adrs.output.safeParse(output);
      const inp = toolSchemas.search_adrs.input.safeParse(input);
      if (!out.success || !inp.success) return undefined;
      return blockFor.search_adrs?.(out.data, inp.data, context);
    }
    case "inspect_github": {
      const out = toolSchemas.inspect_github.output.safeParse(output);
      const inp = toolSchemas.inspect_github.input.safeParse(input);
      if (!out.success || !inp.success) return undefined;
      return blockFor.inspect_github?.(out.data, inp.data, context);
    }
    case "contact_dispatch":
      // Built in the `tool-result` branch above, where the approval is raised with the same draft.
      return undefined;
  }
}
