import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, test } from "vitest";
import agentConfig from "../../agent.config";
import { TraceSchema, type Trace } from "@/lib/schema";
import { tracePath } from "@/lib/replay/traces";

// `traces/` is what a query chip plays (spec 02 section 9). Until A-6 records real runs these are
// hand-written from the development fixtures and carry `sample: true`, which is what makes the
// mode badge say `sample run` rather than claim a recording date.

const DIR = new URL("../../traces/", import.meta.url);

function files(): readonly string[] {
  return readdirSync(DIR)
    .filter((name) => name.endsWith(".json"))
    .toSorted();
}

function read(name: string): Trace {
  const raw: unknown = JSON.parse(readFileSync(new URL(name, DIR), "utf8"));
  const parsed = TraceSchema.safeParse(raw);
  if (!parsed.success) throw new Error(`${name} is not a valid trace: ${parsed.error.message}`);
  return parsed.data;
}

describe("traces/", () => {
  test("holds one recording per featured query, named by its id", () => {
    expect(files()).toEqual(
      agentConfig.featuredQueries.map((query) => `${query.id}.json`).toSorted(),
    );
  });

  test("every file parses as a trace and names its own query", () => {
    for (const name of files()) {
      const trace = read(name);
      expect(`${trace.queryId}.json`, name).toBe(name);
    }
  });

  test("every committed recording is a sample run, and says so", () => {
    // D-016's rule for content, applied to runs: a hand-written run carries the flag, so nothing
    // on screen claims it happened. A-6 replaces these with recordings that do not carry it.
    for (const name of files()) {
      expect(read(name).sample, name).toBe(true);
    }
  });

  test("a trace's prompt is its featured query's own", () => {
    for (const query of agentConfig.featuredQueries) {
      expect(read(`${query.id}.json`).prompt).toBe(query.prompt);
    }
  });

  test("the module path a chip loads is the file that is there", () => {
    for (const query of agentConfig.featuredQueries) {
      expect(tracePath(query.id)).toBe(`/traces/${query.id}.json`);
      expect(files()).toContain(`${query.id}.json`);
    }
  });

  test("the schema accepts a recording with no flag and rejects a non-boolean one", () => {
    const trace = read(`${agentConfig.featuredQueries[0]?.id ?? ""}.json`);
    const { sample: _sample, ...recorded } = trace;
    expect(TraceSchema.safeParse(recorded).success).toBe(true);
    expect(TraceSchema.safeParse({ ...recorded, sample: "yes" }).success).toBe(false);
  });
});
