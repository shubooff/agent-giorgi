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
import { IdSchema } from "./shared";

export const ToolNameSchema = z.enum([
  "read_memory",
  "get_stack",
  "search_adrs",
  "inspect_github",
  "contact_dispatch",
]);

const itemCount = z.number().int().nonnegative();

export const ReadMemoryInputSchema = z.strictObject({
  cluster: IdSchema,
});

export const ReadMemoryOutputSchema = z.strictObject({
  cluster: TopologyClusterSchema,
  items: z.array(TopologyItemSchema),
  itemCount,
});

export const GetStackInputSchema = z.strictObject({
  category: StackEntrySchema.shape.category.optional(),
  depth: StackEntrySchema.shape.depth.optional(),
});

export const GetStackOutputSchema = z.strictObject({
  rows: z.array(StackMatrixRowSchema),
  itemCount,
  categories: z.array(z.string()),
});

export const SearchAdrsInputSchema = z.strictObject({
  query: z.string().min(2).max(120).optional(),
  tag: z.string().optional(),
  limit: z.number().int().min(1).max(5).default(3),
});

export const SearchAdrsOutputSchema = z.strictObject({
  adrs: z.array(AdrCardRowSchema),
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
