import * as z from "zod";
import {
  AdrCardRowSchema,
  ContactDraftSchema,
  RepoSchema,
  StackMatrixRowSchema,
  TopologyClusterSchema,
  TopologyItemSchema,
} from "./block";
import { StackEntrySchema } from "./content";
import { IdSchema, SampleSchema } from "./shared";

export const ToolNameSchema = z.enum([
  "read_memory",
  "get_stack",
  "search_adrs",
  "inspect_github",
  "contact_dispatch",
]);

const itemCount = z.number().int().nonnegative();

// A read tool's rows carry `sample` and the block's rows do not: the block builder is pure and
// computes the block's own `sample` from what it was handed, so the flag has to travel with the row
// (spec 01, section 4). The builder drops it when it writes the row into the block.
export const ReadMemoryInputSchema = z.strictObject({
  cluster: IdSchema,
});

export const ReadMemoryOutputSchema = z.strictObject({
  // null when the cluster does not exist: there is no label or caption to report, and inventing
  // one would be rule 3. itemCount is then 0 and items empty, which is the honest answer.
  cluster: TopologyClusterSchema.nullable(),
  items: z.array(TopologyItemSchema.extend({ sample: SampleSchema })),
  itemCount,
});

export const GetStackInputSchema = z.strictObject({
  category: StackEntrySchema.shape.category.optional(),
  depth: StackEntrySchema.shape.depth.optional(),
});

export const GetStackOutputSchema = z.strictObject({
  rows: z.array(StackMatrixRowSchema.extend({ sample: SampleSchema })),
  itemCount,
  categories: z.array(z.string()),
});

export const SearchAdrsInputSchema = z.strictObject({
  query: z.string().min(2).max(120).optional(),
  tag: z.string().optional(),
  limit: z.number().int().min(1).max(5).default(3),
});

export const SearchAdrsOutputSchema = z.strictObject({
  adrs: z.array(AdrCardRowSchema.extend({ sample: SampleSchema })),
  itemCount,
});

export const InspectGithubInputSchema = z.strictObject({
  repo: z
    .string()
    .regex(/^[A-Za-z0-9._-]{1,100}$/)
    .optional(),
});

export const InspectGithubOutputSchema = z.strictObject({
  repos: z.array(RepoSchema),
  fetchedAt: z.iso.date(),
  itemCount,
});

export const ContactDispatchInputSchema = ContactDraftSchema;

export const ContactDispatchOutputSchema = z.strictObject({
  draft: ContactDraftSchema,
  approvalId: z.string().min(1),
});

export const toolSchemas = {
  read_memory: { input: ReadMemoryInputSchema, output: ReadMemoryOutputSchema },
  get_stack: { input: GetStackInputSchema, output: GetStackOutputSchema },
  search_adrs: { input: SearchAdrsInputSchema, output: SearchAdrsOutputSchema },
  inspect_github: { input: InspectGithubInputSchema, output: InspectGithubOutputSchema },
  contact_dispatch: { input: ContactDispatchInputSchema, output: ContactDispatchOutputSchema },
} as const;

export type ToolName = z.infer<typeof ToolNameSchema>;
export type ToolInput<K extends ToolName> = z.infer<(typeof toolSchemas)[K]["input"]>;
export type ToolOutput<K extends ToolName> = z.infer<(typeof toolSchemas)[K]["output"]>;

export type ReadMemoryInput = z.infer<typeof ReadMemoryInputSchema>;
export type ReadMemoryOutput = z.infer<typeof ReadMemoryOutputSchema>;
export type GetStackInput = z.infer<typeof GetStackInputSchema>;
export type GetStackOutput = z.infer<typeof GetStackOutputSchema>;
export type SearchAdrsInput = z.infer<typeof SearchAdrsInputSchema>;
export type SearchAdrsOutput = z.infer<typeof SearchAdrsOutputSchema>;
export type InspectGithubInput = z.infer<typeof InspectGithubInputSchema>;
export type InspectGithubOutput = z.infer<typeof InspectGithubOutputSchema>;
export type ContactDispatchInput = z.infer<typeof ContactDispatchInputSchema>;
export type ContactDispatchOutput = z.infer<typeof ContactDispatchOutputSchema>;
