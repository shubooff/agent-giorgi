import * as z from "zod";
import { ContactDraftSchema, UiBlockSchema } from "./block";
import { EvaluatorStatusSchema, IdSchema, SampleSchema, SlugSchema } from "./shared";

// seq is the position in the run, atMs the offset in milliseconds from run-start. Both are
// recorded, never computed at play time.
const eventBase = {
  seq: z.number().int().nonnegative(),
  atMs: z.number().int().nonnegative(),
};

export const EvalCheckSchema = z.strictObject({
  name: z.enum(["schema", "grounding", "tool-use", "completion"]),
  pass: z.boolean(),
  detail: z.string().min(1),
});

// The evaluator's three non-idle statuses are its verdict (spec 01, section 1.1.1).
export const EvalVerdictSchema = EvaluatorStatusSchema.exclude(["idle"]);

export const UsageSchema = z.strictObject({
  // Nullable because AI SDK 7 types both as `number | undefined`: a provider response that omits a
  // count must not take the whole run-finish event with it.
  inputTokens: z.number().int().nonnegative().nullable(),
  outputTokens: z.number().int().nonnegative().nullable(),
  steps: z.number().int().nonnegative(),
  finishReason: z.string().min(1),
});

export const RunStartEventSchema = z.strictObject({
  type: z.literal("run-start"),
  ...eventBase,
  runId: z.string().min(1),
  mode: z.enum(["replay", "live"]),
  prompt: z.string().min(1).max(300),
  queryId: IdSchema.nullable(),
});

export const ToolCallEventSchema = z.strictObject({
  type: z.literal("tool-call"),
  ...eventBase,
  callId: z.string().min(1),
  nodeSlug: SlugSchema,
  tool: SlugSchema,
  // The one unknown in the union (rule 13's single carve-out): the trace keeps what the model
  // actually sent, including a malformed value, and the tool's own input schema re-parses it.
  input: z.unknown(),
});

export const ToolResultEventSchema = z.strictObject({
  type: z.literal("tool-result"),
  ...eventBase,
  callId: z.string().min(1),
  nodeSlug: SlugSchema,
  summary: z.string().min(1),
  durationMs: z.number().int().nonnegative(),
  itemCount: z.number().int().nonnegative(),
  sourceIds: z.array(IdSchema),
});

export const ToolErrorEventSchema = z.strictObject({
  type: z.literal("tool-error"),
  ...eventBase,
  callId: z.string().min(1),
  nodeSlug: SlugSchema,
  message: z.string().min(1),
});

export const ApprovalRequestEventSchema = z.strictObject({
  type: z.literal("approval-request"),
  ...eventBase,
  callId: z.string().min(1),
  nodeSlug: SlugSchema,
  approvalId: z.string().min(1),
  // Optional: on the replay path the contact form starts empty, so the event carries no draft
  // rather than placeholder text. The full draft is validated when the human approves, by
  // POST /api/contact (D-018).
  draft: ContactDraftSchema.optional(),
});

export const ApprovalResponseEventSchema = z.strictObject({
  type: z.literal("approval-response"),
  ...eventBase,
  callId: z.string().min(1),
  approvalId: z.string().min(1),
  approved: z.boolean(),
});

export const SynthesisStartEventSchema = z.strictObject({
  type: z.literal("synthesis-start"),
  ...eventBase,
});

export const TextDeltaEventSchema = z.strictObject({
  type: z.literal("text-delta"),
  ...eventBase,
  text: z.string(),
});

export const BlockEventSchema = z.strictObject({
  type: z.literal("block"),
  ...eventBase,
  block: UiBlockSchema,
});

export const EvalResultEventSchema = z.strictObject({
  type: z.literal("eval-result"),
  ...eventBase,
  checks: z.array(EvalCheckSchema).length(4),
  verdict: EvalVerdictSchema,
});

export const RunFinishEventSchema = z.strictObject({
  type: z.literal("run-finish"),
  ...eventBase,
  usage: UsageSchema,
  totalMs: z.number().int().nonnegative(),
});

export const RunErrorEventSchema = z.strictObject({
  type: z.literal("run-error"),
  ...eventBase,
  message: z.string().min(1),
});

export const AgentEventSchema = z.discriminatedUnion("type", [
  RunStartEventSchema,
  ToolCallEventSchema,
  ToolResultEventSchema,
  ToolErrorEventSchema,
  ApprovalRequestEventSchema,
  ApprovalResponseEventSchema,
  SynthesisStartEventSchema,
  TextDeltaEventSchema,
  BlockEventSchema,
  EvalResultEventSchema,
  RunFinishEventSchema,
  RunErrorEventSchema,
]);

const CALL_ID_EVENTS = new Set([
  "tool-result",
  "tool-error",
  "approval-request",
  "approval-response",
]);

export const TraceSchema = z
  .strictObject({
    queryId: IdSchema,
    recordedAt: z.iso.date(),
    model: z.string().min(1),
    prompt: z.string().min(1).max(300),
    // A trace written by hand rather than recorded from a live run (D-016's rule for content,
    // applied to runs). The mode badge then says `REPLAY · sample run` instead of
    // `REPLAY · recorded <date>`, because a date on a hand-written run would claim it happened.
    // `trace:record` (A-6) writes recordings, which carry `sample: false` or nothing at all.
    sample: SampleSchema.optional(),
    events: z.array(AgentEventSchema).min(2),
  })
  .superRefine((trace, ctx) => {
    const { events } = trace;
    const first = events[0];
    const last = events[events.length - 1];

    if (first !== undefined && first.type !== "run-start") {
      ctx.addIssue({
        code: "custom",
        path: ["events", 0, "type"],
        message: `the first event must be 'run-start', found '${first.type}'`,
      });
    }
    if (last !== undefined && last.type !== "run-finish" && last.type !== "run-error") {
      ctx.addIssue({
        code: "custom",
        path: ["events", events.length - 1, "type"],
        message: `the last event must be 'run-finish' or 'run-error', found '${last.type}'`,
      });
    }

    const openCallIds = new Set<string>();
    let previousAtMs = 0;

    events.forEach((event, index) => {
      if (event.seq !== index) {
        ctx.addIssue({
          code: "custom",
          path: ["events", index, "seq"],
          message: `seq must be ${index}, found ${event.seq}`,
        });
      }
      if (event.atMs < previousAtMs) {
        ctx.addIssue({
          code: "custom",
          path: ["events", index, "atMs"],
          message: `atMs must not decrease: ${event.atMs} follows ${previousAtMs}`,
        });
      }
      previousAtMs = event.atMs;

      if (event.type === "tool-call") {
        openCallIds.add(event.callId);
      } else if (CALL_ID_EVENTS.has(event.type) && "callId" in event) {
        if (!openCallIds.has(event.callId)) {
          ctx.addIssue({
            code: "custom",
            path: ["events", index, "callId"],
            message: `callId '${event.callId}' has no earlier tool-call`,
          });
        }
      }
    });
  });

export type EvalCheck = z.infer<typeof EvalCheckSchema>;
export type EvalVerdict = z.infer<typeof EvalVerdictSchema>;
export type Usage = z.infer<typeof UsageSchema>;
export type RunStartEvent = z.infer<typeof RunStartEventSchema>;
export type ToolCallEvent = z.infer<typeof ToolCallEventSchema>;
export type ToolResultEvent = z.infer<typeof ToolResultEventSchema>;
export type ToolErrorEvent = z.infer<typeof ToolErrorEventSchema>;
export type ApprovalRequestEvent = z.infer<typeof ApprovalRequestEventSchema>;
export type ApprovalResponseEvent = z.infer<typeof ApprovalResponseEventSchema>;
export type SynthesisStartEvent = z.infer<typeof SynthesisStartEventSchema>;
export type TextDeltaEvent = z.infer<typeof TextDeltaEventSchema>;
export type BlockEvent = z.infer<typeof BlockEventSchema>;
export type EvalResultEvent = z.infer<typeof EvalResultEventSchema>;
export type RunFinishEvent = z.infer<typeof RunFinishEventSchema>;
export type RunErrorEvent = z.infer<typeof RunErrorEventSchema>;
export type AgentEvent = z.infer<typeof AgentEventSchema>;
export type Trace = z.infer<typeof TraceSchema>;
