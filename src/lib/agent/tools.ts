import { registry } from "@/lib/content/registry";
import {
  AboutFieldSchema,
  toolSchemas,
  type Proof,
  type ToolInput,
  type ToolOutput,
} from "@/lib/schema";
import { visitorWords } from "./visitor-words";

// The tools of spec 01 section 4: pure functions over the registry, with no model, no network and
// no clock. Each parses its input and its output, so a caller that skipped validation still cannot
// reach the content with a bad input, and no tool leaks an unvalidated shape (rule 1). get_lab has
// schemas and no function while its config status is 'later' (D-029).

// The registry's build already refuses a proof id that names no project, so a miss here is a broken
// invariant, not an empty result.
function proofOf(ids: readonly string[]): Proof[] {
  return ids.map((id) => {
    const project = registry.projects.find((candidate) => candidate.id === id);
    if (project === undefined) throw new Error(`proof names '${id}', which is not a project`);
    return { id: project.id, title: project.title, sample: project.sample };
  });
}

function includesIgnoringCase(haystack: string, needle: string): boolean {
  return haystack.toLowerCase().includes(needle.toLowerCase());
}

export async function getAbout(input: ToolInput<"get_about">): Promise<ToolOutput<"get_about">> {
  const { fields } = toolSchemas.get_about.input.parse(input);
  const asked = new Set(fields ?? AboutFieldSchema.options);
  const { about, config } = registry;

  // The ids are shown as resultFacts reports them, so the model can cite them (#248, D-075).
  const ofTheItem = asked.has("story") || asked.has("principles") || asked.has("now");
  return toolSchemas.get_about.output.parse({
    id: ofTheItem ? about.id : null,
    story: asked.has("story") ? about.story : null,
    principles: asked.has("principles") ? about.principles : null,
    now: asked.has("now") ? about.now : null,
    // The links are configuration, not content (spec 01 section 1.4); the about item holds only the
    // address and the availability line.
    contact: asked.has("contact")
      ? {
          id: about.contact.id,
          email: about.contact.email,
          availability: about.contact.availability,
          links: config.links,
        }
      : null,
    sample: about.sample,
    itemCount: asked.size,
  });
}

export async function getSkills(input: ToolInput<"get_skills">): Promise<ToolOutput<"get_skills">> {
  const { area } = toolSchemas.get_skills.input.parse(input);
  // An exact match, ignoring case: an unknown area is an empty answer, not an error.
  const skills = registry.skills.filter(
    (skill) => area === undefined || skill.area.toLowerCase() === area.toLowerCase(),
  );

  return toolSchemas.get_skills.output.parse({
    skills: skills.map((skill) => ({
      id: skill.id,
      area: skill.area,
      items: skill.items,
      proof: proofOf(skill.proof),
      sample: skill.sample,
    })),
    itemCount: skills.length,
  });
}

export async function getProjects(
  input: ToolInput<"get_projects">,
): Promise<ToolOutput<"get_projects">> {
  const { id, role, detail } = toolSchemas.get_projects.input.parse(input);
  const projects = registry.projects.filter(
    (project) =>
      (id === undefined || project.id === id) &&
      (role === undefined || includesIgnoringCase(project.role, role)),
  );

  return toolSchemas.get_projects.output.parse({
    projects: projects.map((project) => ({
      id: project.id,
      title: project.title,
      where: project.where,
      role: project.role,
      year: project.year,
      text: detail ? project.detail : project.summary,
      figures: project.figures,
      tags: project.tags,
      sample: project.sample,
    })),
    itemCount: projects.length,
  });
}

export async function getRoles(input: ToolInput<"get_roles">): Promise<ToolOutput<"get_roles">> {
  const { role } = toolSchemas.get_roles.input.parse(input);
  const roles = registry.roles.filter(
    (entry) => role === undefined || includesIgnoringCase(entry.title, role),
  );

  return toolSchemas.get_roles.output.parse({
    roles: roles.map((entry) => ({
      id: entry.id,
      title: entry.title,
      period: entry.period,
      scope: entry.scope,
      proof: proofOf(entry.proof),
      sample: entry.sample,
    })),
    itemCount: roles.length,
  });
}

// What the runtime, never the model, tells `draft_contact` about the run: the visitor's question,
// as the model was given it (#261, D-078).
export type DraftContext = { readonly question: string };

// Never sends (D-018, rule 5): it returns a draft and touches nothing else. The name and the
// address stay empty because the model cannot know who the visitor is, and the message is the
// visitor's own words or nothing (spec 04 section 5): a message the model passed is kept only as
// the slice of the question it quotes, and dropped otherwise (`visitorWords`, #261, D-078). The
// context is required, so no caller can draft without the question to check against. POST
// /api/contact is the one sender.
export async function draftContact(
  input: ToolInput<"draft_contact">,
  context: DraftContext,
): Promise<ToolOutput<"draft_contact">> {
  const { intent, message } = toolSchemas.draft_contact.input.parse(input);

  return toolSchemas.draft_contact.output.parse({
    draft: { intent, name: "", email: "", message: visitorWords(message, context.question) },
  });
}
