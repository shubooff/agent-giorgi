import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as z from "zod";
import agentConfig from "../../agent.config";
import { TraceSchema, type Trace } from "../../src/lib/schema";

const dir = path.resolve(import.meta.dirname, "../fixtures");

// The table of docs/specs/03-replay-and-stage.md section 7.1. It is a property of the committed
// files, so this suite is what stops the table and the files drifting apart.
const TABLE = {
  "adr-run": {
    events: 11,
    pauses: {
      1: "tool-call",
      2: "tool-result",
      3: "tool-call",
      4: "tool-result",
      6: "block",
      7: "block",
      9: "eval-result",
      10: "run-finish",
    },
    verdict: "verified",
  },
  "stack-run": {
    events: 7,
    pauses: { 1: "tool-call", 2: "tool-result", 3: "block", 5: "eval-result", 6: "run-finish" },
    verdict: "verified",
  },
  "harness-run": {
    events: 10,
    pauses: {
      1: "tool-call",
      2: "tool-result",
      3: "tool-call",
      4: "tool-result",
      6: "block",
      8: "eval-result",
      9: "run-finish",
    },
    verdict: "verified",
  },
  "contact-run": {
    events: 6,
    pauses: { 1: "tool-call", 2: "approval-request", 3: "block", 5: "run-finish" },
    verdict: "verified",
  },
  "eval-fail-run": {
    events: 8,
    pauses: { 4: "block", 6: "eval-result", 7: "run-finish" },
    verdict: "failed",
  },
  "tool-error-run": {
    events: 7,
    pauses: { 1: "tool-call", 2: "tool-error", 5: "eval-result", 6: "run-finish" },
    verdict: "failed",
  },
} as const;

const names = Object.keys(TABLE) as readonly (keyof typeof TABLE)[];

function load(name: string): Trace {
  const raw: unknown = JSON.parse(readFileSync(path.join(dir, `${name}.json`), "utf8"));
  const parsed = TraceSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`tests/fixtures/${name}.json\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}

const slugs = new Set(agentConfig.graph.nodes.map((node) => node.slug));
const clusterBySlug = new Map(
  agentConfig.graph.nodes.flatMap((node) =>
    node.cluster === undefined ? [] : [[node.slug, node.cluster] as const],
  ),
);
const toolBySlug = new Map(
  agentConfig.graph.nodes.flatMap((node) =>
    node.tool === undefined ? [] : [[node.slug, node.tool] as const],
  ),
);

describe("tests/fixtures/", () => {
  it("holds exactly the six files spec 03 section 7.1 names", () => {
    const files = readdirSync(dir)
      .filter((name) => name.endsWith(".json"))
      .map((name) => name.replace(/\.json$/, ""))
      .sort();
    expect(files).toEqual([...names].sort());
  });

  for (const name of names) {
    describe(name, () => {
      const trace = load(name);
      const expected = TABLE[name];

      it("parses as a Trace", () => {
        expect(trace.events).toHaveLength(expected.events);
      });

      it("is at the event indexes the spec 03 table promises", () => {
        for (const [index, type] of Object.entries(expected.pauses)) {
          expect(trace.events[Number(index)]?.type, `index ${index}`).toBe(type);
        }
      });

      it("ends at run-finish with no approval-response (D-018)", () => {
        expect(trace.events[trace.events.length - 1]?.type).toBe("run-finish");
        expect(trace.events.some((event) => event.type === "approval-response")).toBe(false);
      });

      it("names only nodes the config declares, and lights the right node per tool (D-002)", () => {
        for (const event of trace.events) {
          if (!("nodeSlug" in event)) continue;
          expect(slugs.has(event.nodeSlug), `${event.nodeSlug} at ${event.seq}`).toBe(true);
          if (event.type !== "tool-call") continue;
          if (event.tool === "read_memory") {
            const parsed = z.strictObject({ cluster: z.string() }).safeParse(event.input);
            expect(parsed.success).toBe(true);
            expect(clusterBySlug.get(event.nodeSlug)).toBe(
              parsed.success ? parsed.data.cluster : "",
            );
          } else {
            expect(toolBySlug.get(event.nodeSlug)).toBe(event.tool);
          }
        }
      });

      it("answers every callId and keeps itemCount equal to the source ids", () => {
        const calls = new Set<string>();
        for (const event of trace.events) {
          if (event.type === "tool-call") calls.add(event.callId);
          if (event.type === "tool-result") {
            expect(calls.has(event.callId)).toBe(true);
            expect(event.itemCount).toBe(event.sourceIds.length);
          }
          if (event.type === "tool-error" || event.type === "approval-request") {
            expect(calls.has(event.callId)).toBe(true);
          }
        }
      });

      it("reaches the verdict the spec names, with the four checks of D-019", () => {
        const result = trace.events.find((event) => event.type === "eval-result");
        expect(result).toBeDefined();
        if (result === undefined || result.type !== "eval-result") return;
        expect(result.checks.map((check) => check.name)).toEqual([
          "schema",
          "grounding",
          "tool-use",
          "completion",
        ]);
        expect(result.verdict).toBe(expected.verdict);
        const failed = result.checks.filter((check) => !check.pass);
        expect(failed.length > 0).toBe(expected.verdict !== "verified");
      });

      it("has a queryId and a prompt that match a featured query", () => {
        const query = agentConfig.featuredQueries.find((entry) => entry.id === trace.queryId);
        expect(query, trace.queryId).toBeDefined();
        const start = trace.events[0];
        expect(start?.type).toBe("run-start");
        if (start?.type === "run-start") {
          expect(start.prompt).toBe(trace.prompt);
          expect(start.queryId).toBe(trace.queryId);
          expect(start.mode).toBe("replay");
        }
      });
    });
  }

  it("gives adr-run both a memory read and the ADR retriever before the text", () => {
    const trace = load("adr-run");
    const text = trace.events.findIndex((event) => event.type === "text-delta");
    const tools = trace.events
      .filter((event) => event.type === "tool-call" && event.seq < text)
      .map((event) => (event.type === "tool-call" ? event.tool : ""));
    expect(tools).toEqual(["read_memory", "search_adrs"]);
    const read = trace.events[1];
    expect(read?.type === "tool-call" ? read.input : undefined).toEqual({
      cluster: "enterprise-ecommerce",
    });
  });

  it("leaves contact-run's approval without a draft, so the form starts empty", () => {
    const trace = load("contact-run");
    const approval = trace.events.find((event) => event.type === "approval-request");
    expect(approval?.type === "approval-request" ? approval.draft : "set").toBeUndefined();
    const block = trace.events.find((event) => event.type === "block");
    expect(
      block?.type === "block" && block.block.block === "contact-card" ? block.block.draft : "set",
    ).toBeNull();
  });

  it("keeps adr-run's missing output token count, which the trace view renders as an empty cell", () => {
    const trace = load("adr-run");
    const finish = trace.events[trace.events.length - 1];
    expect(finish?.type === "run-finish" ? finish.usage.outputTokens : 0).toBeNull();
  });
});
