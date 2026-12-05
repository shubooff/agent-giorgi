import { toolSchemas, type ToolName, type ToolOutput } from "@/lib/schema";

// What a tool's output means to the run: one line a human can read, how many items came back and
// the content ids among them. The adapter and the recorder put all three on the `tool-result`
// event, and cardsFor cites only ids from this same list, so the set the grounding check compares
// against is the set the interface lit up (rule 3, rule 14, D-019).
//
// The output arrives as `unknown`, because a tool's `execute` and an MCP response are where the
// type ends. Each reader parses it with the tool's own schema first; a value that does not parse
// gives null, which the evaluator's `schema` check reports (spec 04 section 6).

export type ResultFacts = {
  readonly summary: string;
  readonly itemCount: number;
  readonly sourceIds: readonly string[];
};

function count(n: number, one: string, many: string): string {
  return `${String(n)} ${n === 1 ? one : many}`;
}

function aboutFacts(output: ToolOutput<"get_about">): ResultFacts {
  const parts: string[] = [];
  if (output.story !== null) parts.push("story");
  if (output.principles !== null) {
    parts.push(count(output.principles.length, "principle", "principles"));
  }
  if (output.now !== null) parts.push("now");
  if (output.contact !== null) parts.push("contact");

  // The story, the principles and the now line belong to the about item; the principles and the
  // contact block also have ids of their own, which the cards cite (spec 01 section 1.4). Each is
  // read from the output itself, which shows it to the model, so every id reported here is one the
  // model saw and can cite (#248, D-075): the schema sets `id` exactly when the about item's
  // sections came back.
  const sourceIds: string[] = [];
  if (output.id !== null) sourceIds.push(output.id);
  for (const principle of output.principles ?? []) sourceIds.push(principle.id);
  if (output.contact !== null) sourceIds.push(output.contact.id);

  return { summary: parts.join(" · "), itemCount: output.itemCount, sourceIds };
}

export function resultFacts(tool: ToolName, output: unknown): ResultFacts | null {
  switch (tool) {
    case "get_about": {
      const parsed = toolSchemas.get_about.output.safeParse(output);
      return parsed.success ? aboutFacts(parsed.data) : null;
    }
    case "get_skills": {
      const parsed = toolSchemas.get_skills.output.safeParse(output);
      if (!parsed.success) return null;
      const { skills, itemCount } = parsed.data;
      const names = skills.reduce((sum, skill) => sum + skill.items.length, 0);
      return {
        summary: `${count(itemCount, "area", "areas")} · ${count(names, "skill", "skills")}`,
        itemCount,
        // A skill row names its proof projects with their titles, so they are returned content too.
        sourceIds: unique(skills.flatMap((skill) => [skill.id, ...skill.proof.map((p) => p.id)])),
      };
    }
    case "get_projects": {
      const parsed = toolSchemas.get_projects.output.safeParse(output);
      if (!parsed.success) return null;
      const { projects, itemCount } = parsed.data;
      return {
        summary: count(itemCount, "project", "projects"),
        itemCount,
        sourceIds: projects.map((project) => project.id),
      };
    }
    case "get_roles": {
      const parsed = toolSchemas.get_roles.output.safeParse(output);
      if (!parsed.success) return null;
      const { roles, itemCount } = parsed.data;
      return {
        summary: count(itemCount, "role", "roles"),
        itemCount,
        sourceIds: unique(roles.flatMap((role) => [role.id, ...role.proof.map((p) => p.id)])),
      };
    }
    case "get_lab": {
      // No function returns this while the tool is 'later' (D-029); the reader exists so that the
      // day it is built needs no change here.
      const parsed = toolSchemas.get_lab.output.safeParse(output);
      if (!parsed.success) return null;
      const { items, itemCount } = parsed.data;
      return {
        summary: count(itemCount, "lab item", "lab items"),
        itemCount,
        sourceIds: items.map((item) => item.id),
      };
    }
    case "draft_contact": {
      const parsed = toolSchemas.draft_contact.output.safeParse(output);
      if (!parsed.success) return null;
      // A draft is not content: it counts no item and cites nothing (spec 01 section 1.7). On the
      // live path it becomes an `approval-request`, never a `tool-result` (spec 04 section 3.2).
      return { summary: "draft · waits for you", itemCount: 0, sourceIds: [] };
    }
  }
}

function unique(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}
