import { tool, type ToolSet } from "ai";
import { registry } from "@/lib/content/registry";
import { toolSchemas, type ToolInput, type ToolName } from "@/lib/schema";
import { measured, type RunLedger } from "./ledger";
import {
  draftContact,
  getAbout,
  getProjects,
  getRoles,
  getSkills,
  type DraftContext,
} from "./tools";

// Spec 04 section 4: the tools of spec 01 section 4 wrapped in `tool()` for the live path. Built
// per request, because the ledger is (rule 18). Only `registry.modelTools` are included: a tool
// whose config status is `later` (`get_lab` at launch) is left out, so the model cannot call a tool
// that does not exist (D-029). Each description is the config's, the same text MCP serves.
//
// `draft_contact` only drafts: its function returns `{ draft }` with the visitor fields empty and
// never reaches the network or a recipient (D-018, rule 5). POST /api/contact is the one sender.
// The route passes the visitor's question here, the same text the model was given, and only
// `draft_contact` reads it: a message the model passes is kept only as the visitor's own words from
// that question (#261, D-078). The question is not in the tool's input schema, so the model cannot
// choose what its message is checked against.

function describe(name: ToolName): string {
  const entry = registry.tools.find((candidate) => candidate.name === name);
  if (entry === undefined) throw new Error(`no config entry for tool '${name}'`);
  return entry.description;
}

export function liveTools(ledger: RunLedger, context: DraftContext): ToolSet {
  const all = {
    get_about: tool({
      description: describe("get_about"),
      inputSchema: toolSchemas.get_about.input,
      execute: measured("get_about", getAbout, ledger),
    }),
    get_skills: tool({
      description: describe("get_skills"),
      inputSchema: toolSchemas.get_skills.input,
      execute: measured("get_skills", getSkills, ledger),
    }),
    get_projects: tool({
      description: describe("get_projects"),
      inputSchema: toolSchemas.get_projects.input,
      execute: measured("get_projects", getProjects, ledger),
    }),
    get_roles: tool({
      description: describe("get_roles"),
      inputSchema: toolSchemas.get_roles.input,
      execute: measured("get_roles", getRoles, ledger),
    }),
    draft_contact: tool({
      description: describe("draft_contact"),
      inputSchema: toolSchemas.draft_contact.input,
      execute: measured(
        "draft_contact",
        (input: ToolInput<"draft_contact">) => draftContact(input, context),
        ledger,
      ),
    }),
  } satisfies Partial<Record<ToolName, ToolSet[string]>>;

  const tools: ToolSet = {};
  for (const name of registry.modelTools) {
    if (name in all) tools[name] = all[name as keyof typeof all];
  }
  return tools;
}
