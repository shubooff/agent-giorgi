import * as z from "zod";
import { IdSchema, SampleSchema } from "./shared";

export const ContentKindSchema = z.enum(["adr", "case-study", "stack"]);

export const AdrVariantSchema = z.strictObject({
  label: z.string().min(1),
  summary: z.string().min(1).max(400),
  bullets: z.array(z.string().min(1)).min(1).max(6),
  cost: z.string().min(1),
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
export type Adr = z.infer<typeof AdrSchema>;
export type CaseStudy = z.infer<typeof CaseStudySchema>;
export type StackEntry = z.infer<typeof StackEntrySchema>;
export type ContentItem = z.infer<typeof ContentItemSchema>;
