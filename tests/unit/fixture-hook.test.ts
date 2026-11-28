import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import agentConfig from "../../agent.config";
import { createGraphStore } from "@/lib/graph/store";
import type { AgentEvent, Trace } from "@/lib/schema";
import { TraceSchema } from "@/lib/schema";
import {
  evalResult,
  MEMORY,
  runFinish,
  runStart,
  sequence,
  synthesisStart,
  toolCall,
  toolResult,
} from "./helpers/events";

// `NEXT_PUBLIC_E2E` is read once, at module load, by src/env.ts (spec 03 section 7.2), so the hook
// is imported after the flag has been set rather than stubbed afterwards. That also makes the off
// case testable, which is rule 19's own claim: with the flag unset the hook does nothing at all.
async function loadHook(flag: "1" | "off"): Promise<typeof import("@/lib/replay/fixture-hook")> {
  vi.resetModules();
  if (flag === "1") vi.stubEnv("NEXT_PUBLIC_E2E", "1");
  else vi.unstubAllEnvs();
  return import("@/lib/replay/fixture-hook");
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

const FIXTURE: Trace = TraceSchema.parse({
  queryId: "agent-harness",
  recordedAt: "2026-11-28",
  model: "claude-haiku-5-5",
  prompt: "What has Giorgi built with AI agents?",
  events: sequence([
    runStart(),
    toolCall("c1", MEMORY, "read_memory"),
    toolResult("c1", MEMORY, { sourceIds: ["ai-harnesses"] }),
    synthesisStart(),
    evalResult(),
    runFinish(),
  ]),
});

function source(available: string): () => Promise<unknown> {
  return async () => {
    if (available !== "adr-run") throw new Error("ENOENT: no such file");
    return JSON.parse(JSON.stringify(FIXTURE));
  };
}

const present = (): (() => Promise<unknown>) => source("adr-run");

function collector(): { apply: (event: AgentEvent) => void; seen: AgentEvent[] } {
  const seen: AgentEvent[] = [];
  return { apply: (event) => void seen.push(event), seen };
}

describe("the hook without the flag", () => {
  it("reads no request and starts no run (rule 19)", async () => {
    const { fixtureRequest, startFixtureRun } = await loadHook("off");
    const { apply, seen } = collector();
    expect(fixtureRequest("?fixture=adr-run&pause=last")).toBeNull();
    expect(
      await startFixtureRun({ apply, search: "?fixture=adr-run&pause=last", source: present() }),
    ).toBeNull();
    expect(seen).toHaveLength(0);
  });
});

describe("the fixture request", () => {
  it("reads the fixture name and the pause value from the query string", async () => {
    const { fixtureRequest } = await loadHook("1");
    expect(fixtureRequest("?fixture=adr-run&pause=3")).toEqual({ name: "adr-run", pause: "3" });
    expect(fixtureRequest("?fixture=adr-run")).toEqual({ name: "adr-run", pause: null });
    expect(fixtureRequest("?fixture=adr-run&pause=last")).toEqual({
      name: "adr-run",
      pause: "last",
    });
  });

  it("is nothing at all without a fixture parameter", async () => {
    const { fixtureRequest } = await loadHook("1");
    expect(fixtureRequest("")).toBeNull();
    expect(fixtureRequest("?pause=3")).toBeNull();
    expect(fixtureRequest("?fixture=")).toBeNull();
  });
});

describe("starting a fixture run", () => {
  it("does nothing when the URL asks for no fixture", async () => {
    const { startFixtureRun } = await loadHook("1");
    const { apply, seen } = collector();
    expect(await startFixtureRun({ apply, search: "", source: present() })).toBeNull();
    expect(seen).toHaveLength(0);
  });

  it("plays the named fixture to the end and reaches the finished state", async () => {
    const { startFixtureRun } = await loadHook("1");
    const api = createGraphStore(agentConfig);
    const run = await startFixtureRun({
      apply: api.getState().apply,
      search: "?fixture=adr-run&pause=last",
      source: present(),
    });
    expect(run).toEqual({ ok: true, name: "adr-run", outcome: "finished" });
    expect(api.getState().run.phase).toBe("VERIFIED");
    expect(api.getState().run.items["ai-harnesses"]).toBe(true);
  });

  it("stops after the event at the pause index", async () => {
    const { startFixtureRun } = await loadHook("1");
    const api = createGraphStore(agentConfig);
    const run = await startFixtureRun({
      apply: api.getState().apply,
      search: "?fixture=adr-run&pause=1",
      source: present(),
    });
    expect(run).toEqual({ ok: true, name: "adr-run", outcome: "paused" });
    expect(api.getState().run.phase).toBe("ROUTING");
    expect(api.getState().run.nodes[MEMORY]?.status).toBe("active");
    expect(api.getState().run.events).toHaveLength(2);
  });

  it("an unknown fixture is a run-error through the normal path, never another fixture", async () => {
    const { startFixtureRun } = await loadHook("1");
    const api = createGraphStore(agentConfig);
    const run = await startFixtureRun({
      apply: api.getState().apply,
      search: "?fixture=nope&pause=last",
      source: source("adr-run-only"),
    });
    expect(run?.ok).toBe(false);
    const { run: state } = api.getState();
    expect(state.phase).toBe("ERROR");
    expect(state.errorMessage).toContain("nope");
    expect(state.runId).toBeNull();
    expect(Object.values(state.nodes).every((node) => node.status === "idle")).toBe(true);
  });

  it("an out-of-range pause is a run-error and plays nothing", async () => {
    const { startFixtureRun } = await loadHook("1");
    const api = createGraphStore(agentConfig);
    const run = await startFixtureRun({
      apply: api.getState().apply,
      search: "?fixture=adr-run&pause=99",
      source: present(),
    });
    expect(run?.ok).toBe(false);
    expect(api.getState().run.phase).toBe("ERROR");
    expect(api.getState().run.errorMessage).toContain("out of range");
  });

  it("a pause that is neither a number nor 'last' is a run-error", async () => {
    const { startFixtureRun } = await loadHook("1");
    const api = createGraphStore(agentConfig);
    await startFixtureRun({
      apply: api.getState().apply,
      search: "?fixture=adr-run&pause=halfway",
      source: present(),
    });
    expect(api.getState().run.errorMessage).toContain("halfway");
  });

  it("refuses a fixture name that is not a plain name", async () => {
    const { fixtureSource } = await loadHook("1");
    await expect(fixtureSource("../../secrets")).rejects.toThrow("is not a fixture name");
    await expect(fixtureSource("adr run")).rejects.toThrow("is not a fixture name");
  });

  it("asks the fixture route for one fixture by name, and never imports the folder", async () => {
    const { fixtureSource, FIXTURE_ROUTE } = await loadHook("1");
    const calls: string[] = [];
    const original = globalThis.fetch;
    globalThis.fetch = ((input: string) => {
      calls.push(input);
      return Promise.resolve(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    }) as typeof fetch;
    try {
      await expect(fixtureSource("adr-run")).resolves.toEqual({ ok: true });
      expect(calls).toEqual([`${FIXTURE_ROUTE}/adr-run`]);
    } finally {
      globalThis.fetch = original;
    }
  });

  it("surfaces the route's own status when a fixture is not there", async () => {
    const { fixtureSource } = await loadHook("1");
    const original = globalThis.fetch;
    globalThis.fetch = (() =>
      Promise.resolve(
        new Response(null, { status: 404, statusText: "Not Found" }),
      )) as typeof fetch;
    try {
      await expect(fixtureSource("missing-run")).rejects.toThrow("404");
    } finally {
      globalThis.fetch = original;
    }
  });

  it("its own source resolves nothing, and that reaches the store as a run-error", async () => {
    const { startFixtureRun } = await loadHook("1");
    const api = createGraphStore(agentConfig);
    const run = await startFixtureRun({
      apply: api.getState().apply,
      search: "?fixture=adr-run&pause=last",
    });
    expect(run?.ok).toBe(false);
    expect(api.getState().run.phase).toBe("ERROR");
    expect(api.getState().run.errorMessage).toContain("could not be loaded");
  });

  // The committed fixtures, through the hook's own plumbing with the file read injected: this is
  // what the end-to-end route will do once it reads them on the server (see the pull request's open
  // question). The reducer's side of the same files is tests/unit/fixture-replay.test.ts.
  it("plays a committed fixture to the end, and to a paused index, when a source supplies it", async () => {
    const { startFixtureRun } = await loadHook("1");
    const fromDisk = async (): Promise<unknown> =>
      JSON.parse(
        readFileSync(path.resolve(import.meta.dirname, "..", "fixtures", "adr-run.json"), "utf8"),
      );

    const whole = createGraphStore(agentConfig);
    expect(
      await startFixtureRun({
        apply: whole.getState().apply,
        search: "?fixture=adr-run&pause=last",
        source: fromDisk,
      }),
    ).toEqual({ ok: true, name: "adr-run", outcome: "finished" });
    expect(whole.getState().run.finished).toBe(true);
    expect(whole.getState().run.dropped).toBe(0);
    expect(whole.getState().run.queryId).toBe("adr-tradeoffs");

    const paused = createGraphStore(agentConfig);
    expect(
      await startFixtureRun({
        apply: paused.getState().apply,
        search: "?fixture=adr-run&pause=1",
        source: fromDisk,
      }),
    ).toEqual({ ok: true, name: "adr-run", outcome: "paused" });
    expect(paused.getState().run.events).toHaveLength(2);
    expect(paused.getState().run.phase).toBe("ROUTING");
  });

  it("an aborted signal plays nothing", async () => {
    const { startFixtureRun } = await loadHook("1");
    const { apply, seen } = collector();
    const run = await startFixtureRun({
      apply,
      search: "?fixture=adr-run&pause=last",
      source: present(),
      signal: AbortSignal.abort(),
    });
    expect(run).toEqual({ ok: true, name: "adr-run", outcome: "cancelled" });
    expect(seen).toHaveLength(0);
  });
});
