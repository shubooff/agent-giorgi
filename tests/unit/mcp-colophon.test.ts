import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import agentConfig from "../../agent.config";
import { NO_BUILD, readBuild, renderVersion } from "../../scripts/write-version.mjs";
import { parseSiteOrigin } from "../../src/env";
import { ruleNumber, stackRows } from "@/lib/content/colophon";
import { MCP_PATH, mcpCallText, mcpRows, mcpSnippet } from "@/lib/content/mcp-snippet";
import { buildFactsOf } from "@/lib/release";
import { reduceAll } from "@/lib/run/reducer";
import { mcpCall } from "@/lib/run/selectors";
import { initialState } from "@/lib/run/state";
import { AgentConfigSchema, type AgentConfig } from "@/lib/schema";
import { STACK_PACKAGES } from "@/lib/stack-packages.mjs";
import { DEFAULT_E2E_ORIGIN, e2eOrigin } from "../e2e/helpers/origin";
import { fixture } from "./helpers/runs";
import * as valid from "./helpers/schema-fixtures";

// U-12 (spec 03 sections 5.4 and 5.5, spec 05 section 6, D-052): what the MCP and Colophon tabs
// build rather than print as written — the install command, the exposure rows, the recorded call,
// the stack rows and the rules' numbers — and the build facts the version module carries.

const words = agentConfig.ui.mcp;

describe("the MCP tab", () => {
  it("builds the install command from the server name and the origin, in v18's form", () => {
    expect(mcpSnippet("agent-giorgi", "https://example.com")).toBe(
      "claude mcp add --transport http agent-giorgi https://example.com/api/mcp",
    );
    expect(MCP_PATH).toBe("/api/mcp");
  });

  it("reads the origin without demanding it, and refuses one that is not an http(s) URL", () => {
    expect(parseSiteOrigin(undefined)).toBeNull();
    expect(parseSiteOrigin("")).toBeNull();
    expect(parseSiteOrigin("https://example.com/")).toBe("https://example.com");
    expect(parseSiteOrigin("https://example.com/some/path")).toBe("https://example.com");
    expect(parseSiteOrigin("http://127.0.0.1:3100")).toBe("http://127.0.0.1:3100");
    expect(() => parseSiteOrigin("not-a-url")).toThrowError(/NEXT_PUBLIC_SITE_ORIGIN/);
    expect(() => parseSiteOrigin("ftp://example.com")).toThrowError(/NEXT_PUBLIC_SITE_ORIGIN/);
  });

  it("marks a tool exposed only when the server serves it", () => {
    const served = ["get_about", "get_skills", "get_projects", "get_roles"] as const;
    expect(mcpRows(agentConfig.tools, served).map((row) => [row.name, row.exposure])).toEqual([
      ["get_about", "exposed"],
      ["get_skills", "exposed"],
      ["get_projects", "exposed"],
      ["get_roles", "exposed"],
      ["get_lab", "later"],
      ["draft_contact", "never"],
    ]);
    // With MCP switched off the server serves nothing, and the tab claims nothing.
    expect(mcpRows(agentConfig.tools, []).filter((row) => row.exposure === "exposed")).toEqual([]);
    expect(mcpRows(agentConfig.tools, served).map((row) => row.returns)).toEqual(
      agentConfig.tools.map((tool) => tool.returns),
    );
  });

  it("prints the recorded call from the call's fields, and no JSON-RPC envelope", () => {
    const events = fixture("mcp-run").events;
    const call = events.find((event) => event.type === "tool-call");
    const result = events.find((event) => event.type === "tool-result");
    if (call?.type !== "tool-call" || result?.type !== "tool-result") throw new Error("mcp-run");

    const afterCall = mcpCall(reduceAll(initialState(), events.slice(0, 2)));
    expect(afterCall).not.toBeNull();
    if (afterCall === null) return;
    const request = mcpCallText(afterCall, words);
    expect(request).toBe(
      `${words.request} · ${words.method} get_skills\n${JSON.stringify(call.input, null, 2)}`,
    );

    const done = mcpCall(reduceAll(initialState(), events));
    if (done === null) throw new Error("no call");
    const text = mcpCallText(done, words);
    expect(text).toBe(
      `${request}\n\n${words.response}\n${JSON.stringify(
        {
          summary: result.summary,
          itemCount: result.itemCount,
          sourceIds: result.sourceIds,
          durationMs: result.durationMs,
        },
        null,
        2,
      )}`,
    );
    expect(text).not.toContain("jsonrpc");
    expect(text).not.toMatch(/"id"\s*:/);
  });

  it("finds no MCP call in a web run or before any run", () => {
    expect(mcpCall(initialState())).toBeNull();
    expect(mcpCall(reduceAll(initialState(), fixture("fit-run").events))).toBeNull();
  });
});

describe("the Colophon tab", () => {
  const stack = agentConfig.ui.colophon.stack;

  it("prints each installed package's major and drops a package that is not installed", () => {
    const majors = { next: 16, ai: null, "mcp-handler": null, zod: 4, zustand: 5 } as const;
    expect(stackRows(stack, majors)).toEqual([
      { label: "framework", text: "Next.js 16 on Vercel" },
      { label: "validation", text: "Zod 4 on every boundary" },
      { label: "state", text: "Zustand 5, changed only by events" },
      { label: "motion", text: "CSS and Web Animations · reduced motion honoured" },
    ]);
    const all = { next: 16, ai: 7, "mcp-handler": 2, zod: 4, zustand: 5 } as const;
    expect(stackRows(stack, all).map((row) => row.label)).toEqual(stack.map((row) => row.label));
    expect(stackRows(stack, all)[1]).toEqual({
      label: "agent",
      text: "AI SDK 7 · Claude · tool use",
    });
    // D-027: there is no graph row.
    expect(stack.some((row) => /graph/i.test(`${row.label} ${row.text}`))).toBe(false);
  });

  it("numbers each house rule as spec 00 section 4 does, and states only rules it has", () => {
    expect(ruleNumber(3)).toBe("03");
    expect(ruleNumber(12)).toBe("12");
    const spec = readFileSync(
      path.join(import.meta.dirname, "..", "..", "docs/specs/00-conventions.md"),
      "utf8",
    );
    const table = spec.slice(spec.indexOf("### 4.2 The table"), spec.indexOf("### 4.3"));
    const numbers = new Set([...table.matchAll(/^\| (\d+) \|/gm)].map((match) => Number(match[1])));
    for (const rule of agentConfig.ui.colophon.rules) expect(numbers.has(rule.rule)).toBe(true);
  });
});

describe("the Colophon's config refinements", () => {
  function withColophon(colophon: Partial<AgentConfig["ui"]["colophon"]>): unknown {
    return {
      ...valid.config,
      ui: { ...valid.config.ui, colophon: { ...valid.config.ui.colophon, ...colophon } },
    };
  }

  it("accepts the fixture's config", () => {
    expect(AgentConfigSchema.safeParse(valid.config).success).toBe(true);
  });

  it("refuses a package named twice, a {major} without a package and a package without one", () => {
    const twice = withColophon({
      stack: [
        { label: "a", package: "next", text: "Next.js {major}" },
        { label: "b", package: "next", text: "Next {major}" },
      ],
    });
    expect(AgentConfigSchema.safeParse(twice).success).toBe(false);
    const slotless = withColophon({ stack: [{ label: "a", package: "zod", text: "Zod" }] });
    expect(AgentConfigSchema.safeParse(slotless).success).toBe(false);
    const orphan = withColophon({ stack: [{ label: "a", package: null, text: "v{major}" }] });
    expect(AgentConfigSchema.safeParse(orphan).success).toBe(false);
  });

  it("refuses two stack rows with one label, which keys the row on the page", () => {
    const twice = withColophon({
      stack: [
        { label: "motion", package: null, text: "CSS" },
        { label: "motion", package: null, text: "Web Animations" },
      ],
    });
    const result = AgentConfigSchema.safeParse(twice);
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toContain(
      "stack row 'motion' is listed twice",
    );
  });

  it("refuses a rule number given twice, and a package the build does not know", () => {
    const twice = withColophon({
      rules: [
        { rule: 3, text: "One." },
        { rule: 3, text: "Two." },
      ],
    });
    expect(AgentConfigSchema.safeParse(twice).success).toBe(false);
    const unknown = {
      ...valid.config.ui.colophon,
      stack: [{ label: "a", package: "react", text: "{major}" }],
    };
    expect(
      AgentConfigSchema.safeParse({
        ...valid.config,
        ui: { ...valid.config.ui, colophon: unknown },
      }).success,
    ).toBe(false);
  });
});

describe("the build facts (D-052)", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  function tree(installed: Readonly<Record<string, string>>, route: boolean): string {
    const root = mkdtempSync(path.join(tmpdir(), "u12-build-"));
    dirs.push(root);
    for (const [name, version] of Object.entries(installed)) {
      mkdirSync(path.join(root, "node_modules", name), { recursive: true });
      writeFileSync(
        path.join(root, "node_modules", name, "package.json"),
        JSON.stringify({ version }),
      );
    }
    if (route) {
      mkdirSync(path.join(root, "src/app/api/mcp"), { recursive: true });
      writeFileSync(path.join(root, "src/app/api/mcp/route.ts"), "");
    }
    return root;
  }

  it("reads each package's installed major, null for one not installed, and the MCP route", () => {
    const build = readBuild(tree({ next: "16.4.6", zod: "4.1.0", ai: "not-semver" }, true));
    expect(build).toEqual({
      stack: { next: 16, ai: null, "mcp-handler": null, zod: 4, zustand: null },
      mcpRoute: true,
    });
    expect(readBuild(tree({}, false))).toEqual({ ...NO_BUILD, stack: { ...NO_BUILD.stack } });
  });

  it("writes them into the version module, which the page parses back", () => {
    const build = {
      stack: { next: 16, ai: 7, "mcp-handler": null, zod: 4, zustand: 5 },
      mcpRoute: true,
    };
    const text = renderVersion(null, build);
    expect(text).toContain("  next: 16,\n");
    expect(text).toContain('  "mcp-handler": null,\n');
    expect(text).toContain("export const mcpRoute: boolean = true;");
    expect(buildFactsOf(build.stack, build.mcpRoute)).toEqual(build);
    expect(STACK_PACKAGES).toEqual(["next", "ai", "mcp-handler", "zod", "zustand"]);
  });

  it("refuses a stale module: a missing package, an extra one, or a fraction", () => {
    const stack = { next: 16, ai: null, "mcp-handler": null, zod: 4, zustand: 5 };
    const { zustand: _, ...missing } = stack;
    expect(() => buildFactsOf(missing, false)).toThrow();
    expect(() => buildFactsOf({ ...stack, react: 19 }, false)).toThrow();
    expect(() => buildFactsOf({ ...stack, next: 16.4 }, false)).toThrow();
    expect(() => buildFactsOf(stack, "yes")).toThrow();
  });
});

describe("the origin the MCP e2e spec expects", () => {
  // `test:e2e` builds with `${NEXT_PUBLIC_SITE_ORIGIN:-default}`: an empty value is the default.
  it("is the build's default when the variable is unset or empty, as the script's `:-` reads it", () => {
    expect(e2eOrigin(undefined)).toBe(DEFAULT_E2E_ORIGIN);
    expect(e2eOrigin("")).toBe(DEFAULT_E2E_ORIGIN);
  });

  it("is the variable when it names one", () => {
    expect(e2eOrigin("http://127.0.0.1:3381")).toBe("http://127.0.0.1:3381");
  });
});
