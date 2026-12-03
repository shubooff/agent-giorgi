import * as z from "zod";
import { AgentLinkSchema } from "./config";
import {
  AboutSchema,
  ContactBlockSchema,
  LabSchema,
  PrincipleSchema,
  ProjectIdSchema,
  ProjectSchema,
  RoleSchema,
  SkillSchema,
} from "./content";
import { ContactDraftSchema } from "./request";
import { CallIdSchema, IdSchema } from "./shared";

// `<callId>-<n>`: a call id of up to 64 characters, a hyphen and the card's index.
export const CardIdSchema = z.string().min(1).max(72);

// A project a skill or role cites, with the title the tool returned for it and the project's own
// sample flag: the card shows that title, so a sample project makes the card a sample (D-016).
export const ProofSchema = z.strictObject({
  id: ProjectIdSchema,
  title: ProjectSchema.shape.title,
  sample: ProjectSchema.shape.sample,
});

// Rule 14: a card records the content ids it shows, so the evaluator's grounding check is a set
// comparison (D-003, D-004). A content card always shows at least its own item.
const cardBase = {
  id: CardIdSchema,
  sourceIds: z.array(IdSchema).min(1).max(50).readonly(),
  sample: z.boolean(),
};

// Spec 01 section 4: a card that shows a sample is a sample, so a skill or role card citing a sample
// project carries `sample: true` even when its own row is not one.
function flagsSampleProof(
  card: { readonly sample: boolean; readonly proof: readonly { readonly sample: boolean }[] },
  ctx: z.RefinementCtx,
): void {
  if (!card.sample && card.proof.some((proof) => proof.sample)) {
    ctx.addIssue({
      code: "custom",
      path: ["sample"],
      message: "the card cites a sample project, so it is a sample",
    });
  }
}

function citesEverythingItNames(
  named: readonly string[],
  sourceIds: readonly string[],
  ctx: z.RefinementCtx,
): void {
  for (const id of named) {
    if (!sourceIds.includes(id)) {
      ctx.addIssue({
        code: "custom",
        path: ["sourceIds"],
        message: `the card names '${id}' but does not cite it in sourceIds`,
      });
    }
  }
}

export const StoryCardSchema = z.strictObject({
  card: z.literal("story"),
  ...cardBase,
  story: AboutSchema.shape.story,
});

export const PrinciplesCardSchema = z
  .strictObject({
    card: z.literal("principles"),
    ...cardBase,
    principles: z.array(PrincipleSchema).min(1).max(5),
  })
  .superRefine((card, ctx) => {
    citesEverythingItNames(
      card.principles.map((principle) => principle.id),
      card.sourceIds,
      ctx,
    );
  });

export const NowCardSchema = z.strictObject({
  card: z.literal("now"),
  ...cardBase,
  now: AboutSchema.shape.now,
});

export const ContactCardSchema = z.strictObject({
  card: z.literal("contact"),
  ...cardBase,
  email: ContactBlockSchema.shape.email,
  availability: ContactBlockSchema.shape.availability,
  links: z.array(AgentLinkSchema),
});

export const SkillCardSchema = z
  .strictObject({
    card: z.literal("skill"),
    ...cardBase,
    area: SkillSchema.shape.area,
    items: SkillSchema.shape.items,
    proof: z.array(ProofSchema).max(4),
  })
  .superRefine((card, ctx) => {
    citesEverythingItNames(
      card.proof.map((proof) => proof.id),
      card.sourceIds,
      ctx,
    );
    flagsSampleProof(card, ctx);
  });

export const ProjectCardSchema = z.strictObject({
  card: z.literal("project"),
  ...cardBase,
  title: ProjectSchema.shape.title,
  where: ProjectSchema.shape.where,
  role: ProjectSchema.shape.role,
  year: ProjectSchema.shape.year,
  // The detail when the call asked for it, otherwise the summary.
  text: ProjectSchema.shape.detail,
  figures: ProjectSchema.shape.figures,
  tags: ProjectSchema.shape.tags,
});

export const RoleCardSchema = z
  .strictObject({
    card: z.literal("role"),
    ...cardBase,
    title: RoleSchema.shape.title,
    period: RoleSchema.shape.period,
    scope: RoleSchema.shape.scope,
    proof: z.array(ProofSchema).max(4),
  })
  .superRefine((card, ctx) => {
    citesEverythingItNames(
      card.proof.map((proof) => proof.id),
      card.sourceIds,
      ctx,
    );
    flagsSampleProof(card, ctx);
  });

export const LabCardSchema = z.strictObject({
  card: z.literal("lab"),
  ...cardBase,
  title: LabSchema.shape.title,
  summary: LabSchema.shape.summary,
  status: LabSchema.shape.status,
  href: LabSchema.shape.href,
});

// A visitor's draft is not a content item: it cites nothing and is never a sample. Whether it is
// awaiting a human, sent, denied or failed is derived from the events, never stored here (rule 2).
export const DraftCardSchema = z.strictObject({
  card: z.literal("draft"),
  id: CardIdSchema,
  sourceIds: z.array(IdSchema).length(0).readonly(),
  sample: z.literal(false),
  callId: CallIdSchema,
  draft: ContactDraftSchema,
});

export const AnswerCardSchema = z.discriminatedUnion("card", [
  StoryCardSchema,
  PrinciplesCardSchema,
  NowCardSchema,
  ContactCardSchema,
  SkillCardSchema,
  ProjectCardSchema,
  RoleCardSchema,
  LabCardSchema,
  DraftCardSchema,
]);

export type CardId = z.infer<typeof CardIdSchema>;
export type Proof = z.infer<typeof ProofSchema>;
export type StoryCard = z.infer<typeof StoryCardSchema>;
export type PrinciplesCard = z.infer<typeof PrinciplesCardSchema>;
export type NowCard = z.infer<typeof NowCardSchema>;
export type ContactCard = z.infer<typeof ContactCardSchema>;
export type SkillCard = z.infer<typeof SkillCardSchema>;
export type ProjectCard = z.infer<typeof ProjectCardSchema>;
export type RoleCard = z.infer<typeof RoleCardSchema>;
export type LabCard = z.infer<typeof LabCardSchema>;
export type DraftCard = z.infer<typeof DraftCardSchema>;
export type AnswerCard = z.infer<typeof AnswerCardSchema>;
