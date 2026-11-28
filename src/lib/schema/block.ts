import * as z from "zod";
import { AdrSchema, AdrVariantSchema, ContentKindSchema, StackEntrySchema } from "./content";
import { IdSchema } from "./shared";

export const ContactDraftSchema = z.strictObject({
  name: z.string().min(1).max(80),
  email: z.email().max(160),
  message: z.string().min(10).max(1200),
  context: z.string().max(200).optional(),
});

// Rule 14: every block says which content ids its data came from, so the evaluator's grounding
// check is a set comparison.
const blockBase = {
  id: z.string().min(1),
  sourceIds: z.array(IdSchema).readonly(),
  sample: z.boolean(),
};

export const AdrCardRowSchema = z.strictObject({
  id: IdSchema,
  title: AdrSchema.shape.title,
  date: AdrSchema.shape.date,
  status: AdrSchema.shape.status,
  context: AdrSchema.shape.context,
  naive: AdrVariantSchema,
  enterprise: AdrVariantSchema,
  consequences: z.array(z.string()),
});

export const StackMatrixRowSchema = z.strictObject({
  id: IdSchema,
  name: StackEntrySchema.shape.name,
  category: StackEntrySchema.shape.category,
  depth: StackEntrySchema.shape.depth,
  since: StackEntrySchema.shape.since,
  note: StackEntrySchema.shape.note,
});

export const TopologyClusterSchema = z.strictObject({
  id: IdSchema,
  label: z.string().min(1),
  caption: z.string().min(1),
});

export const TopologyItemSchema = z.strictObject({
  id: IdSchema,
  kind: ContentKindSchema,
  title: z.string().min(1),
});

export const RepoSchema = z.strictObject({
  name: z.string().min(1),
  description: z.string().nullable(),
  language: z.string().nullable(),
  stars: z.number().int().nonnegative(),
  pushedAt: z.iso.date(),
  url: z.url(),
});

export const AdrCardBlockSchema = z.strictObject({
  block: z.literal("adr-card"),
  ...blockBase,
  adrs: z.array(AdrCardRowSchema).min(1),
  defaultVariant: z.enum(["naive", "enterprise"]),
});

export const StackMatrixBlockSchema = z.strictObject({
  block: z.literal("stack-matrix"),
  ...blockBase,
  rows: z.array(StackMatrixRowSchema).min(1),
  categories: z.array(z.string()).min(1),
});

export const TopologyCardBlockSchema = z.strictObject({
  block: z.literal("topology-card"),
  ...blockBase,
  cluster: TopologyClusterSchema,
  items: z.array(TopologyItemSchema).min(1),
  durationMs: z.number().int().nonnegative(),
});

export const RepoCardBlockSchema = z.strictObject({
  block: z.literal("repo-card"),
  ...blockBase,
  repos: z.array(RepoSchema).min(1),
  fetchedAt: z.iso.date(),
});

export const ContactCardBlockSchema = z.strictObject({
  block: z.literal("contact-card"),
  ...blockBase,
  state: z.enum(["form", "awaiting-approval", "sent", "denied", "failed"]),
  draft: ContactDraftSchema.nullable(),
  message: z.string().min(1).nullable(),
});

export const UiBlockSchema = z.discriminatedUnion("block", [
  AdrCardBlockSchema,
  StackMatrixBlockSchema,
  TopologyCardBlockSchema,
  RepoCardBlockSchema,
  ContactCardBlockSchema,
]);

export type ContactDraft = z.infer<typeof ContactDraftSchema>;
export type AdrCardRow = z.infer<typeof AdrCardRowSchema>;
export type StackMatrixRow = z.infer<typeof StackMatrixRowSchema>;
export type TopologyCluster = z.infer<typeof TopologyClusterSchema>;
export type TopologyItem = z.infer<typeof TopologyItemSchema>;
export type Repo = z.infer<typeof RepoSchema>;
export type AdrCardBlock = z.infer<typeof AdrCardBlockSchema>;
export type StackMatrixBlock = z.infer<typeof StackMatrixBlockSchema>;
export type TopologyCardBlock = z.infer<typeof TopologyCardBlockSchema>;
export type RepoCardBlock = z.infer<typeof RepoCardBlockSchema>;
export type ContactCardBlock = z.infer<typeof ContactCardBlockSchema>;
export type UiBlock = z.infer<typeof UiBlockSchema>;
