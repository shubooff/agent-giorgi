import * as z from "zod";
import { IdSchema, SampleSchema } from "./shared";

export const ContentKindSchema = z.enum(["adr", "case-study", "stack"]);

export const AdrVariantSchema = z.strictObject({
  label: z.string().min(1),
  summary: z.string().min(1).max(400),
  bullets: z.array(z.string().min(1)).min(1).max(6),
  cost: z.string().min(1),
  // The variant's own handler, for the `code-compare` block. Optional, because a decision whose
  // difference is not in code has none and the block is then not produced (spec 11 §7).
  code: z.string().min(1).max(2000).optional(),
});

// The `sequence-diagram` block's data, carried by the ADR itself so the diagram cannot be drawn
// from anything the corpus does not hold (spec 11 §7). `from` and `to` are indexes into `lanes`.
export const AdrSequenceBaseSchema = z.strictObject({
  title: z.string().min(1),
  lanes: z.array(z.string().min(1)).min(2).max(6),
  steps: z
    .array(
      z.strictObject({
        from: z.number().int().nonnegative(),
        to: z.number().int().nonnegative(),
        label: z.string().min(1).max(60),
      }),
    )
    .min(1)
    .max(12),
});

export const AdrSequenceSchema = AdrSequenceBaseSchema.superRefine((value, context) => {
  value.steps.forEach((step, index) => {
    for (const end of ["from", "to"] as const) {
      if (step[end] >= value.lanes.length) {
        context.addIssue({
          code: "custom",
          path: ["steps", index, end],
          message: `lane ${step[end]} does not exist; there are ${value.lanes.length}`,
        });
      }
    }
    if (step.from === step.to) {
      context.addIssue({
        code: "custom",
        path: ["steps", index],
        message: "a step goes from one lane to another, never to itself",
      });
    }
  });
});

export const AdrSchema = z.strictObject({
  kind: z.literal("adr"),
  id: IdSchema,
  title: z.string().min(1),
  date: z.iso.date(),
  status: z.enum(["accepted", "superseded", "proposed"]),
  supersedes: z.array(IdSchema).default([]),
  context: z.string().min(1),
  naive: AdrVariantSchema,
  enterprise: AdrVariantSchema,
  consequences: z.array(z.string().min(1)).min(1),
  clusterIds: z.array(IdSchema).min(1),
  tags: z.array(z.string().min(1)).default([]),
  // The two version 2 blocks' data (spec 11 §7). Both optional: a decision without them produces
  // neither block, which is the same rule an empty tool result already follows.
  sequence: AdrSequenceSchema.optional(),
  codeLanguage: z.string().min(1).max(24).optional(),
  sample: SampleSchema,
});

export const CaseStudySchema = z.strictObject({
  kind: z.literal("case-study"),
  id: IdSchema,
  title: z.string().min(1),
  period: z.strictObject({ from: z.iso.date(), to: z.iso.date().nullable() }),
  role: z.string().min(1),
  client: z.string().min(1).nullable(),
  problem: z.string().min(1),
  approach: z.array(z.string().min(1)).min(1),
  outcome: z
    .array(
      z.strictObject({
        label: z.string().min(1),
        value: z.string().min(1),
      }),
    )
    .default([]),
  stackIds: z.array(IdSchema).default([]),
  clusterIds: z.array(IdSchema).min(1),
  sample: SampleSchema,
});

export const StackEntrySchema = z.strictObject({
  kind: z.literal("stack"),
  id: IdSchema,
  name: z.string().min(1),
  category: z.enum(["framework", "platform", "commerce", "data", "ai", "tooling", "language"]),
  depth: z.enum(["production", "working", "familiar"]),
  since: z.string().regex(/^\d{4}$/),
  note: z.string().min(1).max(200),
  clusterIds: z.array(IdSchema).min(1),
  sample: SampleSchema,
});

export const ContentItemSchema = z.discriminatedUnion("kind", [
  AdrSchema,
  CaseStudySchema,
  StackEntrySchema,
]);

export type ContentKind = z.infer<typeof ContentKindSchema>;
export type AdrVariant = z.infer<typeof AdrVariantSchema>;
export type AdrSequence = z.infer<typeof AdrSequenceSchema>;
export type Adr = z.infer<typeof AdrSchema>;
export type CaseStudy = z.infer<typeof CaseStudySchema>;
export type StackEntry = z.infer<typeof StackEntrySchema>;
export type ContentItem = z.infer<typeof ContentItemSchema>;
