import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AgentEventSchema,
  AgentRefusalSchema,
  type AgentEvent,
  type AgentRefusal,
} from "../../src/lib/schema";
import { scriptedModel, textStep, toolStep } from "./helpers/mock-model";

// S-1 (spec 04 sections 2 and 12): POST /api/agent with the environment and the provider mocked.
// The model is AI SDK 7's MockLanguageModelV4 behind a mocked `createAnthropic`, so `streamText`,
// the live tools, the ledger and the adapter are the real ones. No network is reached.

const state = vi.hoisted(() => ({
  env: {
    LIVE_AGENT: "on" as "on" | "off",
    ANTHROPIC_API_KEY: "test-key" as string | undefined,
    VERCEL_ENV: undefined as "development" | "preview" | "production" | undefined,
    // A local development server, the one place a live run is allowed (D-065).
    VERCEL: undefined as string | undefined,
    NODE_ENV: "development" as string | undefined,
  },
  model: null as unknown,
  modelCalls: 0,
}));

vi.mock("../../src/env", async (importOriginal) => ({
  env: state.env,
  isLocalDevelopment: (await importOriginal<typeof import("../../src/env")>()).isLocalDevelopment,
}));
vi.mock("@ai-sdk/anthropic", () => ({
  createAnthropic: () => () => {
    state.modelCalls += 1;
    return state.model;
  },
}));

const { POST } = await import("../../src/app/api/agent/route");

function post(body: unknown, raw = false): Promise<Response> {
  return POST(
    new Request("http://localhost/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: raw ? String(body) : JSON.stringify(body),
    }),
  );
}

async function events(response: Response): Promise<AgentEvent[]> {
  const text = await response.text();
  expect(text.endsWith("\n")).toBe(true);
  return text
    .split("\n")
    .filter((line) => line.length > 0)
    .map((line) => AgentEventSchema.parse(JSON.parse(line)));
}

async function refusal(response: Response): Promise<AgentRefusal> {
  return AgentRefusalSchema.parse(await response.json());
}

beforeEach(() => {
  state.env.LIVE_AGENT = "on";
  state.env.ANTHROPIC_API_KEY = "test-key";
  state.env.VERCEL_ENV = undefined;
  state.env.VERCEL = undefined;
  state.env.NODE_ENV = "development";
  state.modelCalls = 0;
  state.model = scriptedModel([
    toolStep([{ id: "call-1", tool: "get_projects", input: {} }]),
    textStep(["He built things."]),
  ]);
});

describe("POST /api/agent", () => {
  it("answers live-off with LIVE_AGENT off, before reading the body", async () => {
    state.env.LIVE_AGENT = "off";
    const response = await post("not json", true);
    expect(response.status).toBe(503);
    expect((await refusal(response)).error).toBe("live-off");
  });

  it("answers live-off on a Vercel preview or production deployment (the deployed guard, R1)", async () => {
    for (const deployment of ["preview", "production"] as const) {
      state.env.VERCEL_ENV = deployment;
      const response = await post({ prompt: "What has he built?" });
      expect(response.status).toBe(503);
      expect((await refusal(response)).error).toBe("live-off");
    }
    expect(state.modelCalls).toBe(0);
  });

  it("fails closed: only `next dev` with no Vercel variable may run live (security M1, D-065)", async () => {
    for (const [vercel, nodeEnv] of [
      ["1", "development"],
      [undefined, "production"],
      [undefined, "test"],
      [undefined, undefined],
    ] as const) {
      state.env.VERCEL = vercel;
      state.env.NODE_ENV = nodeEnv;
      const response = await post({ prompt: "What has he built?" });
      expect(response.status, `${String(vercel)} ${String(nodeEnv)}`).toBe(503);
      expect((await refusal(response)).error).toBe("live-off");
    }
    expect(state.modelCalls).toBe(0);
  });

  it("answers live-off without a model key", async () => {
    state.env.ANTHROPIC_API_KEY = undefined;
    const response = await post({ prompt: "What has he built?" });
    expect(response.status).toBe(503);
  });

  it("refuses a body that is not JSON, and any body but a bounded prompt", async () => {
    const bad = await post("{", true);
    expect(bad.status).toBe(400);
    expect((await refusal(bad)).error).toBe("bad-json");

    for (const body of [
      { prompt: "x", messages: [] },
      { prompt: "x", queryId: "fit-run" },
      { prompt: "x", approved: true },
      { prompt: "x".repeat(301) },
      { prompt: 4 },
      {},
    ]) {
      const response = await post(body);
      expect(response.status, JSON.stringify(body).slice(0, 40)).toBe(400);
      const parsed = await refusal(response);
      expect(parsed.error).toBe("bad-request");
      expect(parsed.field).toBeDefined();
    }
    expect(state.modelCalls).toBe(0);
  });

  it("streams a whole run as NDJSON, with run-finish last", async () => {
    const response = await post({ prompt: "What has he built?" });
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/x-ndjson; charset=utf-8");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const list = await events(response);
    expect(list.slice(0, 3).map((event) => event.type)).toEqual([
      "run-start",
      "gate-result",
      "context-ready",
    ]);
    expect(list[0]).toMatchObject({ mode: "live", source: "web", queryId: null });
    expect(list[2]).toMatchObject({ promptChars: 18 });
    expect(list.some((event) => event.type === "tool-result")).toBe(true);
    // Without the await on the adapter, the last event would be missing (old ruling R11).
    expect(list.at(-1)?.type).toBe("run-finish");
    expect(list.map((event) => event.seq)).toEqual(list.map((_, index) => index));
    expect(state.modelCalls).toBe(1);
  });

  it("streams a refused gate for an empty or whitespace-only prompt, and never calls the model", async () => {
    for (const prompt of ["", "   "]) {
      const response = await post({ prompt });
      expect(response.status).toBe(200);
      const list = await events(response);
      expect(list.map((event) => event.type)).toEqual(["run-start", "gate-result", "run-finish"]);
      expect(list[1]).toMatchObject({ verdict: "refuse" });
      expect(list[2]).toMatchObject({
        usage: { inputTokens: null, outputTokens: null, steps: 0, finishReason: null },
      });
    }
    expect(state.modelCalls).toBe(0);
  });

  it("streams one safe run-error, without a runId, when the provider fails (#165)", async () => {
    state.model = scriptedModel([
      [
        { type: "stream-start", warnings: [] },
        { type: "error", error: { statusCode: 500, message: "upstream req_123" } },
      ],
    ]);
    const list = await events(await post({ prompt: "What has he built?" }));
    const last = list.at(-1);
    expect(last?.type).toBe("run-error");
    expect(last !== undefined && "runId" in last).toBe(false);
    expect(JSON.stringify(list)).not.toContain("req_123");
  });
});
