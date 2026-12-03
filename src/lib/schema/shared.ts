import * as z from "zod";

// Spec 01 section 1.1. Content ids are kebab-case and carry their kind as a prefix, which each
// content kind's own schema checks (section 1.4).
export const IdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z][a-z0-9-]*$/);
export const QueryIdSchema = IdSchema;
export const CallIdSchema = z.string().min(1).max(64);
export const ToolNameSchema = z.enum([
  "get_about",
  "get_skills",
  "get_projects",
  "get_roles",
  "get_lab",
  "draft_contact",
]);
// The schemes shown on screen. The literals themselves live in agent.config.ts only (rule 15).
export const UriSchema = z.string().regex(/^(agent|eval):\/\/[a-z][a-z0-9-]*$/);
// D-007: a run has at most four model steps.
export const StepSchema = z.number().int().min(1).max(4);
// Null means nothing measured the count: AI SDK 7 types token counts as `number | undefined`, and
// the interface shows an empty cell for null, never a zero (rule 3).
export const TokenCountSchema = z.number().int().nonnegative().nullable();
// The six values AI SDK 7 documents; the adapter maps anything else to `other` (spec 04 §3.2).
export const FinishReasonSchema = z.enum([
  "stop",
  "length",
  "content-filter",
  "tool-calls",
  "error",
  "other",
]);
export const DraftIntentSchema = z.enum(["role", "project", "question", "other"]);
// D-016: required on every content item, so the release gate can refuse to ship a sample.
export const SampleSchema = z.boolean();
export const ContextCardIdSchema = z.enum([
  "who",
  "profile",
  "question",
  "rules",
  "tools",
  "format",
  "limits",
]);
// The input gate's four checks (D-030). Here rather than in event.ts because the config names them
// too, for the gate card's labels, and event.ts imports the config's limits.
export const GateCheckNameSchema = z.enum(["length", "injection", "on-topic", "personal-data"]);

// Spec 01 section 1.2. One list per status, and nothing else in the repository spells one (rule
// 12): spec 02 section 2 writes these values as `data-run` and `data-s`, and spec 07 draws them.
//
// Stored: the reducer sets them from events (spec 02 sections 5 and 6); no selector or component
// does. A call's status is not its tool card's: the card is derived from all of its calls.
export const RunStatusSchema = z.enum([
  "idle",
  "running",
  "awaiting-approval",
  "finished",
  "error",
]);
export const CallStatusSchema = z.enum([
  "open",
  "done",
  "error",
  "awaiting-approval",
  "sending",
  "denied",
]);
export const ApprovalStatusSchema = z.enum(["pending", "sending", "sent", "failed", "denied"]);

// Derived: spec 02 section 7's selectors compute each from run state, and from the config or the
// ask text where named; never stored and never carried by an event, except the verdict, which
// `eval-result` carries (D-028). Each is a `data-s` value.
export const RunLabelStatusSchema = z.enum(["idle", "busy", "done", "error"]);
export const GateStatusSchema = z.enum(["idle", "listen", "active", "pass", "refuse", "quiet"]);
export const ContextCardStatusSchema = z.enum(["idle", "active", "done", "quiet"]);
export const LoopStepSchema = z.enum(["plan", "call", "read", "answer"]);
export const LoopStepStatusSchema = z.enum(["idle", "active", "done"]);
export const ToolCardStatusSchema = z.enum([
  "idle",
  "quiet",
  "active",
  "done",
  "error",
  "awaiting",
  "sending",
  "denied",
  "later",
]);
export const VerdictSchema = z.enum(["verified", "failed", "ungrounded"]);

export type Id = z.infer<typeof IdSchema>;
export type QueryId = z.infer<typeof QueryIdSchema>;
export type CallId = z.infer<typeof CallIdSchema>;
export type ToolName = z.infer<typeof ToolNameSchema>;
export type Uri = z.infer<typeof UriSchema>;
export type Step = z.infer<typeof StepSchema>;
export type TokenCount = z.infer<typeof TokenCountSchema>;
export type FinishReason = z.infer<typeof FinishReasonSchema>;
export type DraftIntent = z.infer<typeof DraftIntentSchema>;
export type Sample = z.infer<typeof SampleSchema>;
export type ContextCardId = z.infer<typeof ContextCardIdSchema>;
export type RunStatus = z.infer<typeof RunStatusSchema>;
export type CallStatus = z.infer<typeof CallStatusSchema>;
export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;
export type RunLabelStatus = z.infer<typeof RunLabelStatusSchema>;
export type GateStatus = z.infer<typeof GateStatusSchema>;
export type ContextCardStatus = z.infer<typeof ContextCardStatusSchema>;
export type LoopStep = z.infer<typeof LoopStepSchema>;
export type LoopStepStatus = z.infer<typeof LoopStepStatusSchema>;
export type ToolCardStatus = z.infer<typeof ToolCardStatusSchema>;
export type Verdict = z.infer<typeof VerdictSchema>;
