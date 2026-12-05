import type {
  CallToolResult,
  StandardSchemaWithJSON,
  ToolAnnotations,
} from "@modelcontextprotocol/server";
import { registry as defaultRegistry, type Registry } from "@/lib/content/registry";
import { currentTag } from "@/lib/release";
import { toolSchemas, type ToolName } from "@/lib/schema";
import { logError } from "./log";
import { resultFacts } from "./results";
import { getAbout, getProjects, getRoles, getSkills } from "./tools";

// W-1 · the MCP server's tools (spec 05 section 1). One entry per name in the registry's
// `mcpTools` — a built tool whose config says `exposed`, and none while `features.mcp` is off — with
// its title and description from the config and its input schema from `toolSchemas`, the same
// sources as the live model's tools (spec 04 section 4), so the two surfaces cannot drift.
//
// Only the read tools have an implementation here. `draft_contact` is not in the table at all: the
// config schema already refuses `mcp` other than `never` for it (D-029), and should a config ever
// say otherwise, `mcpTools()` throws at module load rather than serve a tool that prepares a
// message. A machine client cannot even draft one (D-018, rule 5).

export type McpToolMeta = {
  readonly title: string;
  readonly description: string;
  readonly inputSchema: StandardSchemaWithJSON;
  readonly annotations: ToolAnnotations;
};

export type McpTool = {
  readonly name: ToolName;
  readonly meta: McpToolMeta;
  readonly run: (input: unknown) => Promise<CallToolResult>;
};

type ReadTool = (input: unknown) => Promise<unknown>;

// Each parses its input with the tool's own schema before the call. The SDK has already validated
// the arguments against the same schema, so this is the second check rule 1 asks of a boundary,
// and the one that gives the tool function its type.
const READ_TOOLS: Readonly<Partial<Record<ToolName, ReadTool>>> = {
  get_about: (input) => getAbout(toolSchemas.get_about.input.parse(input)),
  get_skills: (input) => getSkills(toolSchemas.get_skills.input.parse(input)),
  get_projects: (input) => getProjects(toolSchemas.get_projects.input.parse(input)),
  get_roles: (input) => getRoles(toolSchemas.get_roles.input.parse(input)),
};

// Every tool reads content in memory and nothing else: it changes nothing, gives the same answer
// for the same input, and reaches no world outside the registry.
const READ_ONLY: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

// What a client reads when a tool throws: the tool's name and nothing the error says, so no
// message, path or stack leaves the server (spec 05 section 1).
export function toolFailure(name: ToolName): string {
  return `${name} failed on the server. Nothing about the error is returned.`;
}

/**
 * The text a call returns: a first line naming the tool and `resultFacts`' summary, then the typed
 * output as formatted JSON, each row's `sample` flag in it (D-016). Null when the output does not
 * parse with the tool's output schema, which `resultFacts` reads first.
 */
export function mcpText(name: ToolName, output: unknown): string | null {
  const facts = resultFacts(name, output);
  if (facts === null) return null;
  return `${name} · ${facts.summary}\n${JSON.stringify(output, null, 2)}`;
}

function entry(name: ToolName, reg: Registry, read: ReadTool): McpTool {
  const config = reg.tools.find((tool) => tool.name === name);
  if (config === undefined) throw new Error(`no config entry for MCP tool '${name}'`);
  return {
    name,
    meta: {
      title: config.title,
      description: config.description,
      inputSchema: toolSchemas[name].input,
      annotations: READ_ONLY,
    },
    run: async (input) => {
      try {
        const text = mcpText(name, await read(input));
        if (text === null) throw new Error("the output does not parse with its schema");
        return { content: [{ type: "text", text }] };
      } catch (cause) {
        logError("api/mcp", `${name} failed`, cause);
        return { content: [{ type: "text", text: toolFailure(name) }], isError: true };
      }
    },
  };
}

/** The tools the MCP server serves, in the registry's order. */
export function mcpTools(reg: Registry = defaultRegistry): readonly McpTool[] {
  return reg.mcpTools.map((name) => {
    if (name === "draft_contact") {
      throw new Error("draft_contact is never served over MCP (D-029)");
    }
    const read = READ_TOOLS[name];
    if (read === undefined) throw new Error(`MCP tool '${name}' has no read implementation`);
    return entry(name, reg, read);
  });
}

/**
 * `serverInfo.version`: the release tag the build was made from, or the page's own word for none
 * (`untagged`), so a client sees the version the top bar shows (D-035). A version string, never a
 * URI.
 */
export function mcpServerVersion(reg: Registry = defaultRegistry): string {
  return currentTag() ?? reg.config.ui.top.untagged;
}
