import { describe, expect, it, vi } from "vitest";
import agentConfig from "../../agent.config";
import { mcpServerVersion, mcpText, mcpTools, toolFailure } from "../../src/lib/agent/mcp-tools";
import { buildRegistry } from "../../src/lib/content/build";
import { parseContentEntries } from "../../src/lib/content/load";
import { contentModules } from "../../src/lib/content/modules";
import { registry } from "../../src/lib/content/registry";
import { currentTag } from "../../src/lib/release";
import { type AgentConfig, type ToolName, toolSchemas } from "../../src/lib/schema";

// W-1 (spec 05 sections 1 and 7): the MCP server serves exactly the registry's built, exposed tools,
// from the config and `toolSchemas`, and each returns a first line and JSON that parses with the
// tool's output schema, the sample flags in it. tests/unit/mcp-route.test.ts drives the same tools
// through the route and the SDK.

// A valid input per served tool: the featured MCP query's own for its tool, {} for the rest.
function inputFor(name: ToolName): unknown {
  const query = registry.featured.find((candidate) => candidate.mcp?.tool === name);
  return query?.mcp?.input ?? {};
}

function textOf(result: Awaited<ReturnType<ReturnType<typeof mcpTools>[number]["run"]>>): string {
  const [block] = result.content;
  if (block?.type !== "text") throw new Error("expected one text block");
  return block.text;
}

describe("which tools the MCP server serves (spec 05 section 1)", () => {
  it("serves the registry's mcpTools, in order, and nothing else", () => {
    expect(mcpTools().map((tool) => tool.name)).toEqual(registry.mcpTools);
    // At launch: the four read tools (D-029).
    expect(registry.mcpTools).toEqual(["get_about", "get_skills", "get_projects", "get_roles"]);
  });

  it("never serves draft_contact, and not get_lab while it is later", () => {
    const names = mcpTools().map((tool) => tool.name);
    expect(names).not.toContain("draft_contact");
    expect(names).not.toContain("get_lab");
  });

  it("serves nothing while features.mcp is off", () => {
    const off: AgentConfig = { ...agentConfig, features: { ...agentConfig.features, mcp: false } };
    const reg = buildRegistry(off, parseContentEntries(contentModules));
    expect(mcpTools(reg)).toEqual([]);
  });

  it("refuses to build a server that would serve draft_contact or a tool with no implementation", () => {
    expect(() => mcpTools({ ...registry, mcpTools: ["draft_contact"] })).toThrow(/never served/);
    expect(() => mcpTools({ ...registry, mcpTools: ["get_lab"] })).toThrow(
      /no read implementation/,
    );
  });

  it("takes each tool's title and description from the config and its input schema from toolSchemas", () => {
    for (const tool of mcpTools()) {
      const config = agentConfig.tools.find((entry) => entry.name === tool.name);
      expect(tool.meta.title).toBe(config?.title);
      expect(tool.meta.description).toBe(config?.description);
      expect(tool.meta.inputSchema).toBe(toolSchemas[tool.name].input);
      expect(tool.meta.annotations).toEqual({
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      });
    }
  });
});

describe("serverInfo.version (spec 05 section 1, D-035)", () => {
  it("is the build's release tag, or the page's word for none, and never a URI", () => {
    const version = mcpServerVersion();
    expect(version).toBe(currentTag() ?? agentConfig.ui.top.untagged);
    expect(version).not.toMatch(/^[a-z][a-z0-9+.-]*:/i);
  });
});

describe("what a call returns (spec 05 section 1)", () => {
  it("is a first line naming the tool and its summary, then JSON its output schema parses", async () => {
    for (const tool of mcpTools()) {
      const result = await tool.run(inputFor(tool.name));
      expect(result.isError, tool.name).toBeUndefined();
      const text = textOf(result);
      const newline = text.indexOf("\n");
      const [first, json] = [text.slice(0, newline), text.slice(newline + 1)];
      expect(first.startsWith(`${tool.name} · `), first).toBe(true);
      const parsed = toolSchemas[tool.name].output.safeParse(JSON.parse(json));
      expect(parsed.success, tool.name).toBe(true);
      // The content is still the samples (D-016): a machine client sees the flag too.
      expect(json, tool.name).toContain('"sample": true');
    }
  });

  it("answers the featured MCP query with the rows the recorded run cites", async () => {
    const query = registry.featured.find((candidate) => candidate.source === "mcp");
    const tool = mcpTools().find((candidate) => candidate.name === query?.mcp?.tool);
    if (query?.mcp === undefined || tool === undefined) throw new Error("no MCP query");
    const text = textOf(await tool.run(query.mcp.input));
    expect(text.split("\n")[0]).toBe(`${tool.name} · 1 area · 3 skills`);
  });

  it("returns a short message and no detail of the error when a tool throws", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const tool of mcpTools()) {
      // The SDK validates arguments first; a call that reaches the tool with a bad one anyway
      // throws inside the tool's own parse.
      const result = await tool.run({ unexpected: "x".repeat(500) });
      expect(result.isError).toBe(true);
      expect(textOf(result)).toBe(toolFailure(tool.name));
      expect(textOf(result)).not.toMatch(/at |unexpected|Zod|\.ts/);
    }
    // The server's log names the tool and the error's class, never its message (log.ts).
    expect(logged.mock.calls.map((call) => String(call[0]))).toEqual(
      registry.mcpTools.map((name) => `[api/mcp] ${name} failed (ZodError)`),
    );
    logged.mockRestore();
  });

  it("gives no text for an output its schema refuses", () => {
    expect(mcpText("get_skills", { skills: [], itemCount: 3 })).toBeNull();
  });
});
