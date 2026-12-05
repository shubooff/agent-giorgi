import * as z from "zod";
import { ProofSchema } from "./card";
import { AgentLinkSchema } from "./config";
import {
  AboutSchema,
  ContactBlockSchema,
  LabSchema,
  ProjectIdSchema,
  ProjectSchema,
  RoleSchema,
  SkillSchema,
} from "./content";
import { ContactDraftSchema } from "./request";
import { DraftIntentSchema, SampleSchema } from "./shared";
import type { ToolName } from "./shared";

const ItemCountSchema = z.number().int().nonnegative();

function countsWhatItReturns(itemCount: number, returned: number, ctx: z.RefinementCtx): void {
  if (itemCount !== returned) {
    ctx.addIssue({
      code: "custom",
      path: ["itemCount"],
      message: `itemCount is ${itemCount} but ${returned} came back`,
    });
  }
}

export const AboutFieldSchema = z.enum(["story", "principles", "now", "contact"]);

// No `fields`: all four sections.
export const GetAboutInputSchema = z.strictObject({
  fields: z.array(AboutFieldSchema).min(1).max(4).optional(),
});

// A section is null when it was not asked for. The about item is one item, so its one `sample`
// flag covers every section.
//
// The output shows every id resultFacts reports for it, so the model can cite what the grounding
// check counts (#248, D-075): `id` is the about item's when the story, the principles or the now
// line came back, and null otherwise; the contact block carries its own `contact`; each principle
// carries its own id already.
export const GetAboutOutputSchema = z
  .strictObject({
    id: AboutSchema.shape.id.nullable(),
    story: AboutSchema.shape.story.nullable(),
    principles: AboutSchema.shape.principles.nullable(),
    now: AboutSchema.shape.now.nullable(),
    contact: z
      .strictObject({
        id: ContactBlockSchema.shape.id,
        email: ContactBlockSchema.shape.email,
        availability: ContactBlockSchema.shape.availability,
        links: z.array(AgentLinkSchema),
      })
      .nullable(),
    sample: SampleSchema,
    itemCount: ItemCountSchema.max(4),
  })
  .superRefine((output, ctx) => {
    const sections = [output.story, output.principles, output.now, output.contact];
    countsWhatItReturns(
      output.itemCount,
      sections.filter((section) => section !== null).length,
      ctx,
    );
    const ofTheItem = output.story !== null || output.principles !== null || output.now !== null;
    if ((output.id !== null) !== ofTheItem) {
      ctx.addIssue({
        code: "custom",
        path: ["id"],
        message: "id is about only when the story, the principles or the now line came back",
      });
    }
  });

// A case-insensitive exact match on the area. There is no filter by role: matching skills to a
// role the content never mentions is what the prototype's skillMatch invented (rule 3).
export const GetSkillsInputSchema = z.strictObject({
  area: z.string().min(1).max(40).optional(),
});

export const SkillRowSchema = z.strictObject({
  id: SkillSchema.shape.id,
  area: SkillSchema.shape.area,
  items: SkillSchema.shape.items,
  proof: z.array(ProofSchema).max(4),
  sample: SampleSchema,
});

export const GetSkillsOutputSchema = z
  .strictObject({
    skills: z.array(SkillRowSchema),
    itemCount: ItemCountSchema,
  })
  .superRefine((output, ctx) => {
    countsWhatItReturns(output.itemCount, output.skills.length, ctx);
  });

export const GetProjectsInputSchema = z.strictObject({
  id: ProjectIdSchema.optional(),
  // A case-insensitive substring of the project's role.
  role: z.string().min(2).max(40).optional(),
  detail: z.boolean().default(false),
});

export const ProjectRowSchema = z.strictObject({
  id: ProjectSchema.shape.id,
  title: ProjectSchema.shape.title,
  where: ProjectSchema.shape.where,
  role: ProjectSchema.shape.role,
  year: ProjectSchema.shape.year,
  // The detail when the call asked for it, otherwise the summary.
  text: ProjectSchema.shape.detail,
  figures: ProjectSchema.shape.figures,
  tags: ProjectSchema.shape.tags,
  sample: SampleSchema,
});

export const GetProjectsOutputSchema = z
  .strictObject({
    projects: z.array(ProjectRowSchema),
    itemCount: ItemCountSchema,
  })
  .superRefine((output, ctx) => {
    countsWhatItReturns(output.itemCount, output.projects.length, ctx);
  });

// A case-insensitive substring of the role's title.
export const GetRolesInputSchema = z.strictObject({
  role: z.string().min(2).max(40).optional(),
});

export const RoleRowSchema = z.strictObject({
  id: RoleSchema.shape.id,
  title: RoleSchema.shape.title,
  period: RoleSchema.shape.period,
  scope: RoleSchema.shape.scope,
  proof: z.array(ProofSchema).max(4),
  sample: SampleSchema,
});

export const GetRolesOutputSchema = z
  .strictObject({
    roles: z.array(RoleRowSchema),
    itemCount: ItemCountSchema,
  })
  .superRefine((output, ctx) => {
    countsWhatItReturns(output.itemCount, output.roles.length, ctx);
  });

// Declared, with no implementation while the tool is 'later' (D-029).
export const GetLabInputSchema = z.strictObject({});

export const LabRowSchema = z.strictObject({
  id: LabSchema.shape.id,
  title: LabSchema.shape.title,
  summary: LabSchema.shape.summary,
  status: LabSchema.shape.status,
  href: LabSchema.shape.href,
  sample: SampleSchema,
});

export const GetLabOutputSchema = z
  .strictObject({
    items: z.array(LabRowSchema),
    itemCount: ItemCountSchema,
  })
  .superRefine((output, ctx) => {
    countsWhatItReturns(output.itemCount, output.items.length, ctx);
  });

// No name or address field: the model cannot know the visitor's identity (spec 04 §5).
export const DraftContactInputSchema = z.strictObject({
  intent: DraftIntentSchema,
  message: z.string().min(1).max(1200).optional(),
});

// Never sends (D-018): POST /api/contact is the one sender.
export const DraftContactOutputSchema = z.strictObject({
  draft: ContactDraftSchema,
});

export const toolSchemas = {
  get_about: { input: GetAboutInputSchema, output: GetAboutOutputSchema },
  get_skills: { input: GetSkillsInputSchema, output: GetSkillsOutputSchema },
  get_projects: { input: GetProjectsInputSchema, output: GetProjectsOutputSchema },
  get_roles: { input: GetRolesInputSchema, output: GetRolesOutputSchema },
  get_lab: { input: GetLabInputSchema, output: GetLabOutputSchema },
  draft_contact: { input: DraftContactInputSchema, output: DraftContactOutputSchema },
} as const satisfies Record<ToolName, { input: z.ZodType; output: z.ZodType }>;

export type ToolInput<K extends ToolName> = z.infer<(typeof toolSchemas)[K]["input"]>;
export type ToolOutput<K extends ToolName> = z.infer<(typeof toolSchemas)[K]["output"]>;

export type AboutField = z.infer<typeof AboutFieldSchema>;
export type GetAboutInput = z.infer<typeof GetAboutInputSchema>;
export type GetAboutOutput = z.infer<typeof GetAboutOutputSchema>;
export type GetSkillsInput = z.infer<typeof GetSkillsInputSchema>;
export type SkillRow = z.infer<typeof SkillRowSchema>;
export type GetSkillsOutput = z.infer<typeof GetSkillsOutputSchema>;
export type GetProjectsInput = z.infer<typeof GetProjectsInputSchema>;
export type ProjectRow = z.infer<typeof ProjectRowSchema>;
export type GetProjectsOutput = z.infer<typeof GetProjectsOutputSchema>;
export type GetRolesInput = z.infer<typeof GetRolesInputSchema>;
export type RoleRow = z.infer<typeof RoleRowSchema>;
export type GetRolesOutput = z.infer<typeof GetRolesOutputSchema>;
export type GetLabInput = z.infer<typeof GetLabInputSchema>;
export type LabRow = z.infer<typeof LabRowSchema>;
export type GetLabOutput = z.infer<typeof GetLabOutputSchema>;
export type DraftContactInput = z.infer<typeof DraftContactInputSchema>;
export type DraftContactOutput = z.infer<typeof DraftContactOutputSchema>;
