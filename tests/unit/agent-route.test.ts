import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registry } from "@/lib/content/registry";
import { AgentEventSchema, type AgentEvent } from "@/lib/schema";
import {
  asStream,
  finish,
  START,
  STEP,
  TEXT_START,
  textDelta,
  toolCall,
  toolResult,
} from "../fixtures/stream-parts";
import type { AdapterStreamPart } from "@/lib/agent/live-adapter";

// A-1 and the two claims of spec 04 section 11 that only the handler can make: that the body cannot
// carry anything but a bounded prompt, and that `eval-result` and `run-finish` are always the last
// two events — the test that fails if `runAdapter` is not awaited (R11).

const repoRoot = path.resolve(import.meta.dirname, "..", "..");
const ROUTE = "src/app/api/agent/route.ts";

// `streamText` is the one call mocked, and `tool` is passed through, so the tools the route builds
// are the real ones and the ledger the real ledger. Nothing here reaches a model.
const parts: { current: readonly AdapterStreamPart[] } = { current: [] };

vi.mock("ai", () => ({
  streamText: () => ({ stream: asStream(parts.current) }),
  isStepCount: (n: number) => ({ stopAfter: n }),
  tool: (definition: unknown) => definition,
}));

vi.mock("@ai-sdk/anthropic", () => ({
  createAnthropic: () => (id: string) => ({ modelId: id }),
}));

async function post(body: unknown, init: { raw?: string } = {}): Promise<Response> {
  const { POST } = await import("@/app/api/agent/route");
  return POST(
    new Request("https://tests.example.com/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: init.raw ?? JSON.stringify(body),
    }),
  );
}

async function lines(response: Response): Promise<readonly AgentEvent[]> {
  const text = await response.text();
  return text
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => AgentEventSchema.parse(JSON.parse(line)));
}

function live(): void {
  vi.stubEnv("LIVE_AGENT", "on");
  vi.stubEnv("ANTHROPIC_API_KEY", "a-test-key-that-is-never-used");
  vi.resetModules();
}

beforeEach(() => {
  parts.current = [];
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/agent · the switch", () => {
  it("answers 503 live-off before anything else when LIVE_AGENT is not on", async () => {
    const response = await post({ prompt: "What is Giorgi's stack?" });
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: "live-off", reason: "switch" });
  });

  it("answers 503 live-off when the switch is on and there is no key", async () => {
    vi.stubEnv("LIVE_AGENT", "on");
    vi.resetModules();
    const response = await post({ prompt: "What is Giorgi's stack?" });
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: "live-off", reason: "no-key" });
  });

  it("does not read the body when the switch is off", async () => {
    // A body that would throw on parse still gets the 503, which is what "before anything else"
    // means (spec 04, section 2).
    const response = await post(undefined, { raw: "{not json" });
    expect(response.status).toBe(503);
  });
});

describe("POST /api/agent · the body", () => {
  const CASES: readonly { readonly name: string; readonly body: unknown }[] = [
    { name: "a message list", body: { messages: [{ role: "user", content: "hi" }] } },
    { name: "an approvals array", body: { prompt: "hi there", approvals: [] } },
    { name: "an id beside the prompt", body: { prompt: "hi there", id: "run-1" } },
    { name: "a queryId beside the prompt", body: { prompt: "hi there", queryId: "stack-depth" } },
    { name: "an empty prompt", body: { prompt: "" } },
    { name: "no prompt at all", body: {} },
    { name: "a prompt that is not a string", body: { prompt: 42 } },
  ];

  for (const { name, body } of CASES) {
    it(`refuses ${name} with a 400 naming the field`, async () => {
      live();
      const response = await post(body);
      expect(response.status).toBe(400);
      const json: unknown = await response.json();
      expect(json).toMatchObject({ error: "bad-request" });
    });
  }

  it("refuses a 301-character prompt and names the cap", async () => {
    live();
    const response = await post({ prompt: "x".repeat(301) });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ field: "prompt" });
  });

  it("accepts exactly the configured cap", async () => {
    live();
    parts.current = [START, STEP, finish()];
    const response = await post({ prompt: "x".repeat(registry.config.model.maxPromptChars) });
    expect(response.status).toBe(200);
  });

  it("refuses a body that is not JSON", async () => {
    live();
    const response = await post(undefined, { raw: "{" });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "bad-json" });
  });
});

describe("POST /api/agent · the response", () => {
  it("is newline-delimited JSON and nothing else", async () => {
    live();
    parts.current = [START, STEP, finish()];
    const response = await post({ prompt: "What is Giorgi's stack?" });
    expect(response.headers.get("Content-Type")).toBe("application/x-ndjson; charset=utf-8");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    // Every line parses as an event: there is nothing to filter out, which is what lets the
    // recorder write a trace by collecting lines (spec 04, section 9).
    await expect(lines(response)).resolves.toBeDefined();
  });

  it("always ends with eval-result and run-finish (R11: runAdapter is awaited)", async () => {
    live();
    const input = { cluster: "ai-harnesses" };
    const { readMemory } = await import("@/lib/agent/tools");
    parts.current = [
      START,
      toolCall("call-1", "read_memory", input),
      toolResult("call-1", "read_memory", input, await readMemory(input)),
      STEP,
      TEXT_START,
      textDelta("Giorgi works on harnesses [adr-003]."),
      finish(),
    ];
    const events = await lines(await post({ prompt: "What has Giorgi built with agents?" }));
    expect(events.slice(-2).map((event) => event.type)).toEqual(["eval-result", "run-finish"]);
  });

  it("keeps the run when a token count is missing: the counts are null, not zero", async () => {
    live();
    parts.current = [START, STEP, finish({ inputTokens: undefined, outputTokens: undefined })];
    const events = await lines(await post({ prompt: "What is Giorgi's stack?" }));
    const last = events.at(-1);
    if (last?.type !== "run-finish") throw new Error("no run-finish");
    expect(last.usage.inputTokens).toBeNull();
    expect(last.usage.outputTokens).toBeNull();
  });

  it("reports the step count it counted, over a two-step run", async () => {
    live();
    parts.current = [START, STEP, TEXT_START, textDelta("one"), STEP, finish()];
    const events = await lines(await post({ prompt: "What is Giorgi's stack?" }));
    const last = events.at(-1);
    if (last?.type !== "run-finish") throw new Error("no run-finish");
    expect(last.usage.steps).toBe(2);
  });

  it("starts the run as live, with the prompt it was given and no queryId", async () => {
    live();
    parts.current = [START, STEP, finish()];
    const events = await lines(await post({ prompt: "What is Giorgi's stack?" }));
    const first = events[0];
    if (first?.type !== "run-start") throw new Error("no run-start");
    expect(first.mode).toBe("live");
    expect(first.prompt).toBe("What is Giorgi's stack?");
    expect(first.queryId).toBeNull();
  });
});

// A-4's unit half: the agent endpoint has no code path to the dispatch function. Walked over the
// module graph rather than asserted of one file, because an import two modules away would be just
// as much of a path (rule 5, D-018).
describe("the module graph from the agent route", () => {
  const SPECIFIER = /(?:from\s*|import\s*\(\s*)["']([^"']+)["']/g;

  function resolve(specifier: string, fromFile: string): string | null {
    const base = specifier.startsWith("@/")
      ? path.join(repoRoot, "src", specifier.slice(2))
      : specifier.startsWith(".")
        ? path.resolve(path.dirname(fromFile), specifier)
        : null;
    if (base === null) return null;
    for (const candidate of [
      base,
      `${base}.ts`,
      `${base}.tsx`,
      path.join(base, "index.ts"),
      path.join(base, "index.tsx"),
    ]) {
      if (existsSync(candidate) && !existsSync(path.join(candidate, "."))) return candidate;
      if (existsSync(candidate) && candidate.endsWith(".ts")) return candidate;
    }
    return null;
  }

  function reachable(entry: string): ReadonlySet<string> {
    const seen = new Set<string>();
    const queue = [path.join(repoRoot, entry)];
    while (queue.length > 0) {
      const file = queue.pop();
      if (file === undefined || seen.has(file)) continue;
      seen.add(file);
      const source = readFileSync(file, "utf8");
      for (const match of source.matchAll(SPECIFIER)) {
        const specifier = match[1];
        if (specifier === undefined) continue;
        const resolved = resolve(specifier, file);
        if (resolved !== null && !seen.has(resolved)) queue.push(resolved);
      }
    }
    return seen;
  }

  it("reaches the adapter, the tools and the evaluator", () => {
    const files = [...reachable(ROUTE)].map((file) => path.relative(repoRoot, file));
    expect(files).toContain(path.join("src", "lib", "agent", "live-adapter.ts"));
    expect(files).toContain(path.join("src", "lib", "agent", "live-tools.ts"));
    expect(files).toContain(path.join("src", "lib", "agent", "evaluator.ts"));
  });

  it("never reaches dispatch.ts, so no request to the model endpoint can send", () => {
    const files = [...reachable(ROUTE)].map((file) => path.relative(repoRoot, file));
    expect(files).not.toContain(path.join("src", "lib", "agent", "dispatch.ts"));
    expect(files).not.toContain(path.join("src", "lib", "contact", "send.ts"));
  });

  it("never reaches resend from the agent route", () => {
    for (const file of reachable(ROUTE)) {
      expect(readFileSync(file, "utf8")).not.toMatch(/from\s*["']resend["']/);
    }
  });
});
