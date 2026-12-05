import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { registry } from "../../src/lib/content/registry";
import { traceProblems } from "../../src/lib/content/traces";
import { contactQuery } from "../../src/lib/replay/contact-query";
import { TraceSchema, type AgentEvent, type Trace } from "../../src/lib/schema";
import { mcpTrace, webEvents, webTrace } from "./helpers/schema-fixtures";

// Every file in traces/ must parse and must still match the content (spec 01 section 1.6, D-005).
// This is how a contract or content change that breaks a recorded run fails CI's `test` job.
// S-6 recorded the featured queries (#120); the checks are also run below on the schema suite's
// valid traces, to show they report what they are for.

const DIR = new URL("../../traces/", import.meta.url);

function files(): readonly string[] {
  if (!existsSync(DIR)) return [];
  return readdirSync(DIR)
    .filter((name) => name.endsWith(".json"))
    .toSorted();
}

describe("traces/", () => {
  for (const name of files()) {
    it(`${name} parses, is named after its query and is current with the registry`, () => {
      const parsed = TraceSchema.safeParse(JSON.parse(readFileSync(new URL(name, DIR), "utf8")));
      expect(parsed.success, parsed.error?.message).toBe(true);
      if (!parsed.success) return;
      expect(`${parsed.data.queryId}.json`).toBe(name);
      expect(traceProblems(parsed.data, registry)).toEqual([]);
    });
  }

  it("holds recordings only: no hand-written sample (spec 01 section 1.6, D-005)", () => {
    for (const name of files()) {
      const raw: unknown = JSON.parse(readFileSync(new URL(name, DIR), "utf8"));
      expect(TraceSchema.parse(raw).sample, name).toBeUndefined();
    }
  });

  it("holds only files for featured queries", () => {
    const featured = registry.featured.map((query) => `${query.id}.json`);
    for (const name of files()) expect(featured, name).toContain(name);
  });

  it("holds a file for every featured query but contact's, and none for contact", () => {
    // A chip added without a recording would play `no recorded run yet` on production (D-031):
    // this is where a pull request catches it (spec 03 section 9.1). The contact query plays its
    // scripted sequence and is never recorded (spec 04 section 9, D-074 item 3).
    const contactId = contactQuery(registry.config).id;
    const present = files();
    for (const query of registry.featured) {
      if (query.id === contactId) continue;
      expect(
        present,
        `traces/${query.id}.json: record it with \`pnpm trace:record ${query.id}\``,
      ).toContain(`${query.id}.json`);
    }
    expect(present).not.toContain(`${contactId}.json`);
  });
});

describe("the registry-aware trace checks", () => {
  function withEvents(events: AgentEvent[]): Trace {
    return webTrace(events);
  }

  it("pass the schema suite's web and MCP traces, which cite the sample content", () => {
    expect(traceProblems(webTrace(), registry)).toEqual([]);
    expect(traceProblems(mcpTrace(), registry)).toEqual([]);
  });

  it("report a query that is not featured", () => {
    expect(traceProblems({ ...webTrace(), queryId: "no-such-query" }, registry)).toEqual([
      "queryId 'no-such-query' is not a featured query",
    ]);
  });

  it("report a prompt or a source the featured query no longer has", () => {
    const fit = webTrace();
    expect(traceProblems({ ...fit, prompt: "Is he still a fit?" }, registry)).toEqual([
      `prompt differs from the featured query's ('${fit.prompt}')`,
    ]);
    const [start, ...rest] = fit.events;
    if (start?.type !== "run-start") throw new Error("the web trace starts with run-start");
    expect(
      traceProblems({ ...fit, events: [{ ...start, source: "mcp" }, ...rest] }, registry),
    ).toEqual(["source 'mcp' is not the featured query's ('web')"]);
  });

  it("report a source id the content no longer holds, in a result and in a card", () => {
    const events = webEvents().map((event): AgentEvent => {
      if (event.type === "tool-result") return { ...event, sourceIds: ["role-gone"] };
      if (event.type === "block") {
        return { ...event, block: { ...event.block, sourceIds: ["role-gone"] } };
      }
      return event;
    });
    expect(traceProblems(withEvents(events), registry)).toEqual([
      "event 5 (tool-result): sourceIds names 'role-gone', which is not in the content",
      "event 6 (block): sourceIds names 'role-gone', which is not in the content",
    ]);
  });

  it("report a tool that is configured but not built", () => {
    const events = webEvents().map((event): AgentEvent => {
      if (event.type === "tool-call" || event.type === "tool-result") {
        return { ...event, tool: "get_lab" };
      }
      return event;
    });
    expect(traceProblems(withEvents(events), registry)).toEqual([
      "event 4 (tool-call): tool 'get_lab' is not a configured, built tool",
      "event 5 (tool-result): tool 'get_lab' is not a configured, built tool",
    ]);
  });
});
