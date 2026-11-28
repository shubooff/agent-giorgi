import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as z from "zod";
import { registry } from "@/lib/content/registry";
import { citedIds } from "@/lib/agent/evaluator";
import { TraceSchema, type Trace } from "@/lib/schema";

// D-005's promise, in `pnpm test` so CI carries it: a change to `AgentEventSchema` that breaks a
// recorded trace fails here rather than at a visitor's first click. `pnpm check:content` validates
// the same files at release level and is the launch gate; this suite is the per-push half
// (spec 04, section 9).
//
// It also asserts what a recording is *for*: that the chips play runs recorded from the model, with
// real durations and token counts, labelled with the recording date (A-6's "done when").

const repoRoot = path.resolve(import.meta.dirname, "..", "..");
const tracesDir = path.join(repoRoot, "traces");

const files = readdirSync(tracesDir)
  .filter((name) => name.endsWith(".json"))
  .sort();

function load(name: string): Trace {
  const raw: unknown = JSON.parse(readFileSync(path.join(tracesDir, name), "utf8"));
  const parsed = TraceSchema.safeParse(raw);
  if (!parsed.success) throw new Error(`${name}: ${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

describe("traces/", () => {
  it("holds one file per recordable featured query and none for the contact chip", () => {
    const recordable = registry.featured
      .filter((query) => query.kind === "trace")
      .map((query) => `${query.id}.json`)
      .sort();
    expect(files).toEqual(recordable);
    // The contact chip's sequence is scripted in code, because the message is the visitor's
    // (D-005, D-018): it cannot be recorded and has no file here.
    expect(files).not.toContain("contact-giorgi.json");
  });

  for (const name of files) {
    describe(name, () => {
      const trace = load(name);

      it("validates against TraceSchema", () => {
        expect(TraceSchema.safeParse(trace).success).toBe(true);
      });

      it("names a featured query and the model it was recorded from", () => {
        expect(registry.featured.some((query) => query.id === trace.queryId)).toBe(true);
        expect(trace.model).toBe(registry.config.model.id);
        const query = registry.featured.find((one) => one.id === trace.queryId);
        expect(trace.prompt).toBe(query?.prompt);
      });

      it("carries a recording date, which is what the badge prints", () => {
        expect(trace.recordedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      });

      it("names a node that exists for every event that names one", () => {
        for (const event of trace.events) {
          if (!("nodeSlug" in event)) continue;
          expect(registry.nodeBySlug(event.nodeSlug)).toBeDefined();
        }
      });

      it("is a model run: it called tools, cited what they returned, and was verified", () => {
        const results = trace.events.filter((event) => event.type === "tool-result");
        expect(results.length).toBeGreaterThan(0);

        const returned = new Set(results.flatMap((event) => event.sourceIds));
        const text = trace.events
          .filter((event) => event.type === "text-delta")
          .map((event) => event.text)
          .join("");
        const cited = citedIds(text);
        expect(cited.length).toBeGreaterThan(0);
        for (const id of cited) expect(returned.has(id)).toBe(true);

        const evaluation = trace.events.find((event) => event.type === "eval-result");
        expect(evaluation?.type === "eval-result" && evaluation.verdict).toBe("verified");
      });

      it("ends with eval-result then run-finish, carrying the run's own totals", () => {
        const tail = trace.events.slice(-2).map((event) => event.type);
        expect(tail).toEqual(["eval-result", "run-finish"]);
        const last = trace.events.at(-1);
        if (last?.type !== "run-finish") throw new Error("no run-finish");
        expect(last.usage.finishReason).toBe("stop");
        expect(last.usage.steps).toBeGreaterThan(0);
        expect(last.usage.steps).toBeLessThan(registry.config.model.maxSteps);
        expect(last.usage.outputTokens).not.toBeNull();
        expect(last.totalMs).toBeGreaterThan(0);
      });

      it("carries every id a result returned on that result, so the graph can light them", () => {
        for (const event of trace.events) {
          if (event.type !== "tool-result") continue;
          for (const id of event.sourceIds) expect(registry.byId(id)).toBeDefined();
        }
      });
    });
  }
});
