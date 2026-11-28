import * as z from "zod";

export const IdSchema = z.string().regex(/^[a-z][a-z0-9-]*$/);
export const SlugSchema = z.string().regex(/^[a-z][a-z0-9_]*$/);
export const UriSchema = z.string().regex(/^(agent|memory|tool|eval):\/\/[a-z][a-z0-9-]*$/);
export const NodeKindSchema = z.enum(["agent", "memory", "tool", "evaluator"]);
export const SampleSchema = z.boolean();

export const MemoryStatusSchema = z.enum(["idle", "active", "done", "error"]);
export const ToolStatusSchema = z.enum([
  "idle",
  "active",
  "done",
  "error",
  "awaiting-approval",
  "denied",
]);
export const EvaluatorStatusSchema = z.enum(["idle", "verified", "failed", "ungrounded"]);
export const AgentPhaseSchema = z.enum([
  "IDLE",
  "PLANNING",
  "ROUTING",
  "SYNTHESIZING",
  "AWAITING_APPROVAL",
  "VERIFIED",
  "FAILED",
  "ERROR",
]);

export type Id = z.infer<typeof IdSchema>;
export type Slug = z.infer<typeof SlugSchema>;
export type Uri = z.infer<typeof UriSchema>;
export type NodeKind = z.infer<typeof NodeKindSchema>;
export type MemoryStatus = z.infer<typeof MemoryStatusSchema>;
export type ToolStatus = z.infer<typeof ToolStatusSchema>;
export type EvaluatorStatus = z.infer<typeof EvaluatorStatusSchema>;
export type AgentPhase = z.infer<typeof AgentPhaseSchema>;
