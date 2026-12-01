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

// Spec 01 section 1.2. Derived by spec 02's selectors from run state; never stored and never
// carried by an event, except the verdict, which `eval-result` carries (D-028).
export const RunStatusSchema = z.enum(["idle", "working", "done", "awaiting-approval", "error"]);
export const GateStatusSchema = z.enum(["idle", "checking", "pass", "refuse"]);
export const ContextCardStatusSchema = z.enum(["idle", "active", "done"]);
export const LoopStepSchema = z.enum(["plan", "call", "read", "answer"]);
export const LoopStepStatusSchema = z.enum(["idle", "active", "done"]);
export const ToolCardStatusSchema = z.enum([
  "idle",
  "busy",
  "done",
  "error",
  "awaiting-approval",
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
export type GateStatus = z.infer<typeof GateStatusSchema>;
export type ContextCardStatus = z.infer<typeof ContextCardStatusSchema>;
export type LoopStep = z.infer<typeof LoopStepSchema>;
export type LoopStepStatus = z.infer<typeof LoopStepStatusSchema>;
export type ToolCardStatus = z.infer<typeof ToolCardStatusSchema>;
export type Verdict = z.infer<typeof VerdictSchema>;
