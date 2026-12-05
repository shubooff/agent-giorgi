import { beforeEach, describe, expect, it, vi } from "vitest";
import { liveHost, type ServerEnv } from "../../src/env";
import {
  createLimits,
  type LimitStore,
  memoryStore,
  PER_IP_MAX_RUNS,
  PER_IP_WINDOW_SEC,
  redisStore,
  secondsToUtcMidnight,
  utcDay,
} from "../../src/lib/agent/limits";
import { clientKey, ipv6Block } from "../../src/lib/agent/request-guard";
import {
  AgentEventSchema,
  AgentRefusalSchema,
  type AgentEvent,
  type AgentRefusal,
} from "../../src/lib/schema";
import { MockLanguageModelV4 } from "ai/test";
import { scriptedModel, textStep, usage } from "./helpers/mock-model";

// Y-1 (spec 06 sections 5 and 9, D-076): the shared limits of POST /api/agent, the deployed guard
// that lifts only with them, and BotID on the route. No real store, no real model and no network:
// `@upstash/redis` is replaced by a fake that keeps its counters in this file, `botid/server` by a
// stub whose verdict each case sets, and the model by AI SDK 7's mock behind `createAnthropic`.

type Op = readonly [string, ...unknown[]];

const state = vi.hoisted(() => ({
  env: {} as Record<string, unknown>,
  // The fake store: counters, their expiry in seconds, every command sent, and a switch to fail.
  counters: new Map<string, number>(),
  ttls: new Map<string, number>(),
  ops: [] as Op[],
  redisOptions: [] as unknown[],
  storeDown: false,
  // When set, a MULTI that gives tokens back to the day's counter never answers: a store that
  // hangs on the settle.
  hangRefunds: false,
  bot: { calls: [] as unknown[], answer: null as unknown, throws: false },
  model: null as unknown,
  modelCalls: 0,
  // What the route handed `after()` (next/server is mocked): run by `runAfter()`, as Next.js runs
  // them once the response has finished.
  afterTasks: [] as (() => unknown)[],
  errors: [] as string[],
}));

vi.mock("next/server", () => ({
  after: (task: () => unknown) => {
    state.afterTasks.push(task);
  },
}));

vi.mock("../../src/env", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../src/env")>()),
  env: state.env,
}));

vi.mock("botid/server", () => ({
  checkBotId: (options: unknown) => {
    state.bot.calls.push(options);
    if (state.bot.throws) return Promise.reject(new Error("no OIDC token"));
    return Promise.resolve(state.bot.answer);
  },
}));

vi.mock("@ai-sdk/anthropic", () => ({
  createAnthropic: () => () => {
    state.modelCalls += 1;
    return state.model;
  },
}));

// What `redisStore` needs of `@upstash/redis`, and nothing more: `multi()` with `set` (NX, EX),
// `incrby` and `ttl`, run together by `exec()`. Each `exec()` applies its commands in order, which
// is what MULTI promises.
vi.mock("@upstash/redis", () => {
  class FakeRedis {
    constructor(options: unknown) {
      state.redisOptions.push(options);
    }
    multi() {
      const queued: Op[] = [];
      const chain = {
        set: (key: string, value: number, opts: { nx: boolean; ex: number }) => {
          queued.push(["set", key, value, opts]);
          return chain;
        },
        incrby: (key: string, by: number) => {
          queued.push(["incrby", key, by]);
          return chain;
        },
        ttl: (key: string) => {
          queued.push(["ttl", key]);
          return chain;
        },
        exec: () => {
          if (state.storeDown) return Promise.reject(new Error("store down"));
          const refunds = queued.some((op) => op[0] === "incrby" && Number(op[2]) < 0);
          if (state.hangRefunds && refunds) return new Promise<unknown[]>(() => {});
          const replies: unknown[] = [];
          for (const op of queued) {
            state.ops.push(op);
            const key = String(op[1]);
            if (op[0] === "set") {
              const opts = op[3] as { nx: boolean; ex: number };
              if (opts.nx && state.counters.has(key)) {
                replies.push(null);
              } else {
                state.counters.set(key, Number(op[2]));
                state.ttls.set(key, opts.ex);
                replies.push("OK");
              }
            } else if (op[0] === "incrby") {
              const value = (state.counters.get(key) ?? 0) + Number(op[2]);
              state.counters.set(key, value);
              replies.push(value);
            } else {
              replies.push(state.ttls.get(key) ?? -2);
            }
          }
          return Promise.resolve(replies);
        },
      };
      return chain;
    }
  }
  return { Redis: FakeRedis };
});

const STORE_URL = "https://limits.example.upstash.io";
const SITE = "agent.example.com";

// Today's production: a Vercel production deployment with none of Y-4's variables.
const PRODUCTION_TODAY: Record<string, unknown> = {
  VERCEL: "1",
  VERCEL_ENV: "production",
  NODE_ENV: "production",
};

// Production as Y-4 leaves it: every piece the deployed guard asks for.
const PRODUCTION_LIVE: Record<string, unknown> = {
  ...PRODUCTION_TODAY,
  LIVE_AGENT: "on",
  ANTHROPIC_API_KEY: "dummy-not-a-key",
  KV_REST_API_URL: STORE_URL,
  KV_REST_API_TOKEN: "dummy-store-token",
  // One worst-case run (4 × 1,200): the first run is let through, and after it the day rests.
  LIVE_DAILY_TOKEN_BUDGET: 4800,
};

const LOCAL: Record<string, unknown> = {
  LIVE_AGENT: "on",
  ANTHROPIC_API_KEY: "dummy-not-a-key",
  NODE_ENV: "development",
};

function setEnv(values: Record<string, unknown>): void {
  for (const key of Object.keys(state.env)) Reflect.deleteProperty(state.env, key);
  Object.assign(state.env, { LIVE_AGENT: "off", CONTACT_SEND: "off" }, values);
}

// One run of the mocked model writes 60 output tokens.
function oneRun(): unknown {
  return scriptedModel([textStep(["He built things."], usage(300, 60))]);
}

beforeEach(() => {
  state.counters.clear();
  state.ttls.clear();
  state.ops.length = 0;
  state.redisOptions.length = 0;
  state.storeDown = false;
  state.hangRefunds = false;
  state.bot.calls.length = 0;
  state.bot.answer = { isHuman: true, isBot: false, isVerifiedBot: false };
  state.bot.throws = false;
  state.modelCalls = 0;
  state.model = oneRun();
  state.afterTasks.length = 0;
  state.errors.length = 0;
  setEnv(PRODUCTION_LIVE);
  vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    state.errors.push(args.map(String).join(" "));
  });
  vi.spyOn(console, "log").mockImplementation(() => {});
});

/** Runs what the route scheduled with `after()`, as Next.js does once the response is finished. */
async function runAfter(): Promise<void> {
  const tasks = state.afterTasks.splice(0);
  for (const task of tasks) await task();
}

// The most one run can write, as config.model sets it: four steps of at most 1,200 output tokens.
const STEP_MAX = 1200;
const WORST = 4 * STEP_MAX;

// The route keeps one limiter per process, built on first use (rule 18's one exemption), so each
// case imports it afresh, with the environment that case set.
async function freshRoute(): Promise<(request: Request) => Promise<Response>> {
  vi.resetModules();
  return (await import("../../src/app/api/agent/route")).POST;
}

function deployedRequest(
  body: unknown = { prompt: "What has he built?" },
  headers: Record<string, string | null> = {},
): Request {
  const all: Record<string, string | null> = {
    "Content-Type": "application/json",
    Host: SITE,
    Origin: `https://${SITE}`,
    "Sec-Fetch-Site": "same-origin",
    "x-vercel-forwarded-for": "203.0.113.7",
    ...headers,
  };
  const sent: Record<string, string> = {};
  for (const [name, value] of Object.entries(all)) if (value !== null) sent[name] = value;
  return new Request(`https://${SITE}/api/agent`, {
    method: "POST",
    headers: sent,
    body: JSON.stringify(body),
  });
}

function localRequest(body: unknown = { prompt: "What has he built?" }): Request {
  return new Request("http://localhost:3000/api/agent", {
    method: "POST",
    headers: { "Content-Type": "application/json", Host: "localhost:3000" },
    body: JSON.stringify(body),
  });
}

async function refusal(response: Response): Promise<AgentRefusal> {
  expect(response.headers.get("Content-Type")).toMatch(/^application\/json/);
  return AgentRefusalSchema.parse(await response.json());
}

async function events(response: Response): Promise<AgentEvent[]> {
  expect(response.headers.get("Content-Type")).toMatch(/^application\/x-ndjson/);
  return (await response.text())
    .split("\n")
    .filter((line) => line.length > 0)
    .map((line) => AgentEventSchema.parse(JSON.parse(line)));
}

const tokensKey = (): string => `agent-giorgi:limits:tokens:${utcDay(Date.now())}`;

function guardEnv(values: Record<string, unknown>): Parameters<typeof liveHost>[0] {
  return values as unknown as Pick<
    ServerEnv,
    | "LIVE_AGENT"
    | "NODE_ENV"
    | "VERCEL"
    | "VERCEL_ENV"
    | "KV_REST_API_URL"
    | "KV_REST_API_TOKEN"
    | "LIVE_DAILY_TOKEN_BUDGET"
  >;
}

describe("liveHost · the deployed guard is lifted only with the store and the budget (D-076)", () => {
  it("is `deployed` on production with every piece", () => {
    expect(liveHost(guardEnv(PRODUCTION_LIVE))).toEqual({
      kind: "deployed",
      store: { url: STORE_URL, token: "dummy-store-token" },
      dailyTokenBudget: 4800,
    });
  });

  it.each([
    ["today's production: no switch, no store, no budget", PRODUCTION_TODAY, "switch-off"],
    ["the switch off", { ...PRODUCTION_LIVE, LIVE_AGENT: "off" }, "switch-off"],
    ["the switch unset", { ...PRODUCTION_LIVE, LIVE_AGENT: undefined }, "switch-off"],
    ["the switch on and nothing else", { ...PRODUCTION_TODAY, LIVE_AGENT: "on" }, "store-missing"],
    ["no store URL", { ...PRODUCTION_LIVE, KV_REST_API_URL: undefined }, "store-half-set"],
    ["no store token", { ...PRODUCTION_LIVE, KV_REST_API_TOKEN: undefined }, "store-half-set"],
    [
      "neither store variable",
      { ...PRODUCTION_LIVE, KV_REST_API_URL: undefined, KV_REST_API_TOKEN: undefined },
      "store-missing",
    ],
    [
      "a store URL that is not https",
      { ...PRODUCTION_LIVE, KV_REST_API_URL: "http://limits.example.upstash.io" },
      "store-not-https",
    ],
    [
      "no daily budget",
      { ...PRODUCTION_LIVE, LIVE_DAILY_TOKEN_BUDGET: undefined },
      "budget-missing",
    ],
    ["a preview", { ...PRODUCTION_LIVE, VERCEL_ENV: "preview" }, "not-local-or-production"],
    [
      "VERCEL_ENV=development (vercel dev)",
      { ...PRODUCTION_LIVE, VERCEL_ENV: "development" },
      "not-local-or-production",
    ],
    [
      "VERCEL without VERCEL_ENV",
      { ...PRODUCTION_LIVE, VERCEL_ENV: undefined },
      "not-local-or-production",
    ],
    [
      "VERCEL_ENV=production without VERCEL",
      { ...PRODUCTION_LIVE, VERCEL: undefined },
      "not-local-or-production",
    ],
    [
      "next start off Vercel, every variable set",
      { ...PRODUCTION_LIVE, VERCEL: undefined, VERCEL_ENV: undefined },
      "not-local-or-production",
    ],
    [
      "production with NODE_ENV=development",
      { ...PRODUCTION_LIVE, NODE_ENV: "development" },
      "not-local-or-production",
    ],
    [
      "a test runner",
      { ...PRODUCTION_LIVE, NODE_ENV: "test", VERCEL: undefined, VERCEL_ENV: undefined },
      "not-local-or-production",
    ],
  ])("is off with %s", (_name, values, reason) => {
    expect(liveHost(guardEnv(values))).toEqual({ kind: "off", reason });
  });

  it("is `local` under next dev, in memory without a store and with no cap without a budget", () => {
    expect(liveHost(guardEnv(LOCAL))).toEqual({
      kind: "local",
      store: null,
      dailyTokenBudget: null,
    });
    expect(
      liveHost(
        guardEnv({
          ...LOCAL,
          KV_REST_API_URL: STORE_URL,
          KV_REST_API_TOKEN: "t",
          LIVE_DAILY_TOKEN_BUDGET: 5,
        }),
      ),
    ).toEqual({ kind: "local", store: { url: STORE_URL, token: "t" }, dailyTokenBudget: 5 });
  });

  it("never uses a store locally without a budget: production's key would be spent uncapped (review of b-24, 5)", () => {
    expect(
      liveHost(guardEnv({ ...LOCAL, KV_REST_API_URL: STORE_URL, KV_REST_API_TOKEN: "t" })),
    ).toEqual({ kind: "local", store: null, dailyTokenBudget: null });
  });

  it("refuses half a store locally too, rather than falling back to memory", () => {
    expect(liveHost(guardEnv({ ...LOCAL, KV_REST_API_URL: STORE_URL }))).toEqual({
      kind: "off",
      reason: "store-half-set",
    });
  });
});

describe("POST /api/agent · the deployed guard before anything else (D-076)", () => {
  it.each([
    ["today's production", PRODUCTION_TODAY],
    ["the switch on and nothing else", { ...PRODUCTION_TODAY, LIVE_AGENT: "on" }],
    ["no store URL", { ...PRODUCTION_LIVE, KV_REST_API_URL: undefined }],
    ["no store token", { ...PRODUCTION_LIVE, KV_REST_API_TOKEN: undefined }],
    ["no daily budget", { ...PRODUCTION_LIVE, LIVE_DAILY_TOKEN_BUDGET: undefined }],
    ["an http store URL", { ...PRODUCTION_LIVE, KV_REST_API_URL: "http://x.upstash.io" }],
    ["a preview with every piece", { ...PRODUCTION_LIVE, VERCEL_ENV: "preview" }],
  ])("answers 503 live-off with %s, and calls no bot check, store or model", async (_n, values) => {
    setEnv(values);
    const POST = await freshRoute();
    const response = await POST(deployedRequest());
    expect(response.status).toBe(503);
    expect((await refusal(response)).error).toBe("live-off");
    expect(state.bot.calls).toEqual([]);
    expect(state.redisOptions).toEqual([]);
    expect(state.ops).toEqual([]);
    expect(state.modelCalls).toBe(0);
  });
});

describe("POST /api/agent · BotID before any limit or model work (D-076)", () => {
  it("asks BotID for a real check on a deployment", async () => {
    const POST = await freshRoute();
    const response = await POST(deployedRequest());
    expect(response.status).toBe(200);
    await response.text();
    expect(state.bot.calls).toEqual([{ developmentOptions: { isDevelopment: false } }]);
  });

  it.each([
    ["a bot", { isHuman: false, isBot: true }, 403, "bad-request"],
    ["an error body without isBot", { isHuman: true }, 503, "live-off"],
    ["no answer at all", undefined, 503, "live-off"],
  ])("refuses %s before the store and the model", async (_name, answer, status, error) => {
    state.bot.answer = answer;
    const POST = await freshRoute();
    const response = await POST(deployedRequest());
    expect(response.status).toBe(status);
    expect((await refusal(response)).error).toBe(error);
    expect(state.ops).toEqual([]);
    expect(state.modelCalls).toBe(0);
  });

  it("refuses a check that throws (off Vercel, no OIDC token) with 503", async () => {
    state.bot.throws = true;
    const POST = await freshRoute();
    const response = await POST(deployedRequest());
    expect(response.status).toBe(503);
    expect((await refusal(response)).message).toMatch(/bot check could not run/);
    expect(state.ops).toEqual([]);
    expect(state.modelCalls).toBe(0);
  });

  it("refuses while OVERRIDE_BOTID_SERVER_URL is set, without calling BotID", async () => {
    setEnv({ ...PRODUCTION_LIVE, OVERRIDE_BOTID_SERVER_URL: "https://elsewhere.example" });
    const POST = await freshRoute();
    const response = await POST(deployedRequest());
    expect(response.status).toBe(503);
    expect(state.bot.calls).toEqual([]);
    expect(state.ops).toEqual([]);
  });
});

describe("POST /api/agent · a deployment answers its own page only (D-076)", () => {
  it.each([
    ["no Origin", { Origin: null }, "origin"],
    ["an http Origin", { Origin: `http://${SITE}` }, "origin"],
    ["another site's Origin", { Origin: "https://evil.example" }, "origin"],
    ["Sec-Fetch-Site none", { "Sec-Fetch-Site": "none" }, "sec-fetch-site"],
    ["Sec-Fetch-Site cross-site", { "Sec-Fetch-Site": "cross-site" }, "sec-fetch-site"],
    ["a Host with credentials", { Host: `user@${SITE}`, Origin: `https://user@${SITE}` }, "host"],
    ["text/plain", { "Content-Type": "text/plain" }, "content-type"],
  ])("refuses %s before the store and the model", async (_name, headers, field) => {
    const POST = await freshRoute();
    const response = await POST(deployedRequest(undefined, headers));
    expect((await refusal(response)).field).toBe(field);
    expect(state.ops).toEqual([]);
    expect(state.modelCalls).toBe(0);
  });

  it.each([
    ["no address", null],
    ["two addresses", "203.0.113.7, 198.51.100.1"],
    ["not an address", "unknown"],
    ["an IPv4-mapped IPv6 address", "::ffff:203.0.113.7"],
  ])("answers 503 live-off with %s from Vercel, before the store", async (_name, ip) => {
    const POST = await freshRoute();
    const response = await POST(deployedRequest(undefined, { "x-vercel-forwarded-for": ip }));
    expect(response.status).toBe(503);
    expect((await refusal(response)).error).toBe("live-off");
    expect(state.ops).toEqual([]);
    expect(state.modelCalls).toBe(0);
  });

  it("ignores the X-Forwarded-For and X-Real-IP a visitor sends: the key is Vercel's header", async () => {
    const POST = await freshRoute();
    for (let run = 0; run < PER_IP_MAX_RUNS; run += 1) {
      const response = await POST(
        deployedRequest(
          { prompt: "" },
          { "X-Forwarded-For": `198.51.100.${run}`, "X-Real-IP": `198.51.100.${run}` },
        ),
      );
      await response.text();
      await runAfter();
    }
    const response = await POST(
      deployedRequest({ prompt: "" }, { "X-Forwarded-For": "192.0.2.1" }),
    );
    expect(response.status).toBe(429);
  });
});

describe("POST /api/agent · the shared limits (spec 06 section 5)", () => {
  it("rests after a budget of one run: the second response is `resting`, against a mocked model", async () => {
    const POST = await freshRoute();

    const first = await POST(deployedRequest());
    expect(first.status).toBe(200);
    const run = await events(first);
    expect(run.at(-1)?.type).toBe("run-finish");
    // Reserved before the run at its worst case, settled to what it wrote once the response ended.
    expect(state.counters.get(tokensKey())).toBe(WORST);
    await runAfter();
    expect(state.counters.get(tokensKey())).toBe(60);

    state.model = oneRun();
    const second = await POST(
      deployedRequest(undefined, { "x-vercel-forwarded-for": "198.51.100.9" }),
    );
    expect(second.status).toBe(200);
    expect(await refusal(second)).toEqual({
      error: "resting",
      message: "Live mode is resting until tomorrow (UTC). The chips still play recorded runs.",
    });
    expect(state.modelCalls).toBe(1);
  });

  it("rests locally too, with the in-memory store, when a budget is set", async () => {
    setEnv({ ...LOCAL, LIVE_DAILY_TOKEN_BUDGET: WORST });
    const POST = await freshRoute();
    const first = await POST(localRequest());
    expect((await events(first)).at(-1)?.type).toBe("run-finish");
    await runAfter();
    state.model = oneRun();
    expect((await refusal(await POST(localRequest()))).error).toBe("resting");
    expect(state.modelCalls).toBe(1);
    expect(state.redisOptions).toEqual([]);
  });

  it("runs locally on the in-memory store, never the shared one, when the store is set without a budget", async () => {
    setEnv({ ...LOCAL, KV_REST_API_URL: STORE_URL, KV_REST_API_TOKEN: "dummy-store-token" });
    const POST = await freshRoute();
    expect((await events(await POST(localRequest()))).at(-1)?.type).toBe("run-finish");
    expect(state.redisOptions).toEqual([]);
    expect(state.ops).toEqual([]);
  });

  it("answers 429 rate-limited with Retry-After past the per-IP limit, gate-refused runs included", async () => {
    const POST = await freshRoute();
    for (let run = 0; run < PER_IP_MAX_RUNS; run += 1) {
      // An empty prompt is a run the gate refuses: it reaches the limits and never the model.
      const response = await POST(deployedRequest({ prompt: "" }));
      expect(response.status).toBe(200);
      await response.text();
      // Next.js runs the settle once each response has finished.
      await runAfter();
    }
    const limited = await POST(deployedRequest());
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBe(String(PER_IP_WINDOW_SEC));
    expect(limited.headers.get("Cache-Control")).toBe("no-store");
    expect((await refusal(limited)).error).toBe("rate-limited");
    expect(state.modelCalls).toBe(0);

    // Another address has its own allowance.
    const other = await POST(
      deployedRequest(undefined, { "x-vercel-forwarded-for": "2001:db8::1" }),
    );
    expect(other.status).toBe(200);
    await other.text();
    expect(state.modelCalls).toBe(1);
    // The refused request's reservation was undone at once; the gate-refused runs' were refunded.
    await runAfter();
    expect(state.counters.get(tokensKey())).toBe(60);
  });

  it("never writes an address to the store in clear", async () => {
    const POST = await freshRoute();
    await (await POST(deployedRequest({ prompt: "" }))).text();
    const keys = state.ops.map((op) => String(op[1]));
    expect(keys.some((key) => key.includes("203.0.113.7"))).toBe(false);
    expect(keys.some((key) => /^agent-giorgi:limits:ip:[0-9a-f]{32}$/.test(key))).toBe(true);
  });

  it("answers 503 live-off when the store does not answer, and the model is never called", async () => {
    state.storeDown = true;
    const POST = await freshRoute();
    const response = await POST(deployedRequest());
    expect(response.status).toBe(503);
    expect((await refusal(response)).message).toMatch(/limits could not be checked/);
    expect(state.modelCalls).toBe(0);
  });

  it("counts a step whose output tokens are unknown as that step's maximum, not the whole run's", async () => {
    const unknown = usage(300, 0);
    unknown.outputTokens.total = undefined;
    state.model = scriptedModel([textStep(["He built things."], unknown)]);
    const POST = await freshRoute();
    const response = await POST(deployedRequest());
    const run = await events(response);
    const finish = run.at(-1);
    expect(finish?.type === "run-finish" ? finish.usage.outputTokens : "missing").toBeNull();
    await runAfter();
    expect(state.counters.get(tokensKey())).toBe(STEP_MAX);
  });

  it("ends the response without waiting for the store to record the run (review of b-24, 7)", async () => {
    state.hangRefunds = true;
    const POST = await freshRoute();
    const response = await POST(deployedRequest());
    const ended = await Promise.race([
      events(response).then((run) => run.at(-1)?.type),
      new Promise<string>((resolve) => setTimeout(() => resolve("still open"), 1_000)),
    ]);
    expect(ended).toBe("run-finish");
  });

  it("refunds the whole reservation of a run the gate refused, which never called the model", async () => {
    const POST = await freshRoute();
    await (await POST(deployedRequest({ prompt: "" }))).text();
    await runAfter();
    expect(state.counters.get(tokensKey())).toBe(0);
    expect(state.modelCalls).toBe(0);
  });

  it("builds the store's client from the environment's two values, with telemetry off", async () => {
    const POST = await freshRoute();
    await (await POST(deployedRequest({ prompt: "" }))).text();
    expect(state.redisOptions).toHaveLength(1);
    expect(state.redisOptions[0]).toMatchObject({
      url: STORE_URL,
      token: "dummy-store-token",
      enableTelemetry: false,
    });
  });
});

describe("POST /api/agent · reserve before the run, settle after it (review of b-24, finding 1)", () => {
  type ProviderPart = ReturnType<typeof textStep>[number];

  // A model whose one step writes its first text and then waits: for `release`, or for the run's
  // abort signal, which ends its stream with an error as a provider's cancelled fetch would.
  function heldModel(release: Promise<void>, outputTokens = 60): MockLanguageModelV4 {
    return new MockLanguageModelV4({
      doStream: ({ abortSignal }) => {
        const stream = new ReadableStream<ProviderPart>({
          async start(controller) {
            controller.enqueue({ type: "stream-start", warnings: [] });
            controller.enqueue({ type: "text-start", id: "t1" });
            controller.enqueue({ type: "text-delta", id: "t1", delta: "He built" });
            const aborted = new Promise<"aborted">((resolve) => {
              if (abortSignal?.aborted === true) resolve("aborted");
              abortSignal?.addEventListener("abort", () => resolve("aborted"), { once: true });
            });
            const released = release.then(() => "released" as const);
            if ((await Promise.race([released, aborted])) === "aborted") {
              controller.error(new DOMException("The operation was aborted.", "AbortError"));
              return;
            }
            controller.enqueue({ type: "text-end", id: "t1" });
            controller.enqueue({
              type: "finish",
              finishReason: { unified: "stop", raw: "stop" },
              usage: usage(300, outputTokens),
            });
            controller.close();
          },
        });
        return Promise.resolve({ stream });
      },
    });
  }

  it("reserves the worst case before the model: a second run while the first is going rests", async () => {
    let release = (): void => {};
    state.model = heldModel(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const POST = await freshRoute();

    const first = await POST(deployedRequest());
    expect(first.status).toBe(200);
    expect(state.counters.get(tokensKey())).toBe(WORST);

    // Under D-076 as first written, this read 0 and ran: two runs on a budget of one.
    const second = await POST(
      deployedRequest(undefined, { "x-vercel-forwarded-for": "198.51.100.9" }),
    );
    expect((await refusal(second)).error).toBe("resting");
    // The refused reservation was undone at once.
    expect(state.counters.get(tokensKey())).toBe(WORST);
    expect(state.modelCalls).toBe(1);

    release();
    expect((await events(first)).at(-1)?.type).toBe("run-finish");
    await runAfter();
    expect(state.counters.get(tokensKey())).toBe(60);
  });

  it("charges an aborted run one step's maximum, not the whole run's, and settles after the visitor left", async () => {
    state.model = heldModel(new Promise(() => {}));
    const POST = await freshRoute();
    const visitor = new AbortController();
    const response = await POST(new Request(deployedRequest(), { signal: visitor.signal }));
    expect(response.status).toBe(200);
    const reader = response.body?.getReader();
    await reader?.read();

    // The visitor goes: the connection drops and the response is cancelled.
    visitor.abort();
    await reader?.cancel();

    // The settle was handed to `after()`, not to the stream, so it runs however the stream ended.
    expect(state.afterTasks).toHaveLength(1);
    await runAfter();
    expect(state.counters.get(tokensKey())).toBe(STEP_MAX);
  });

  it("leaves the counter at the reservation until the response is finished, then settles it", async () => {
    const POST = await freshRoute();
    expect((await events(await POST(deployedRequest()))).at(-1)?.type).toBe("run-finish");
    expect(state.counters.get(tokensKey())).toBe(WORST);
    await runAfter();
    expect(state.counters.get(tokensKey())).toBe(60);
  });

  it("refuses with `resting` when the reservation would pass the budget, and undoes it", async () => {
    state.counters.set(tokensKey(), 100);
    state.ttls.set(tokensKey(), 3600);
    const POST = await freshRoute();
    expect((await refusal(await POST(deployedRequest()))).error).toBe("resting");
    expect(state.counters.get(tokensKey())).toBe(100);
    expect(state.modelCalls).toBe(0);
    expect(state.afterTasks).toEqual([]);
  });

  it("logs a refund the store refused without its values, and the settle never throws", async () => {
    const POST = await freshRoute();
    await events(await POST(deployedRequest()));
    state.storeDown = true;
    await expect(runAfter()).resolves.toBeUndefined();
    expect(state.counters.get(tokensKey())).toBe(WORST);
    expect(state.errors).toHaveLength(1);
    expect(state.errors[0]).toMatch(/usage could not be settled/);
    expect(state.errors[0]).not.toMatch(/store down|agent-giorgi|203\.0\.113\.7|limits\.example/);
  });
});

describe("createLimits", () => {
  const DAY = Date.UTC(2026, 11, 5, 23, 59, 0);
  const dayKeyOf = (ms: number): string => `agent-giorgi:limits:tokens:${utcDay(ms)}`;

  function clocked(start: number): { now: () => number; advance: (ms: number) => void } {
    let at = start;
    return { now: () => at, advance: (ms) => (at += ms) };
  }

  // What a counter holds, read through `add` by zero (the store has no other read).
  async function counter(store: LimitStore, key: string): Promise<number> {
    return (await store.add(key, 0, 60)).value;
  }

  it("lets PER_IP_MAX_RUNS through in a window, refuses the next with the window's rest, then resets", async () => {
    const clock = clocked(DAY - 3_600_000);
    const limits = createLimits({
      store: memoryStore(clock.now),
      dailyTokenBudget: null,
      worstCaseRunTokens: WORST,
      now: clock.now,
    });
    for (let run = 0; run < PER_IP_MAX_RUNS; run += 1) {
      expect((await limits.checkLimits({ ip: "203.0.113.7" })).ok).toBe(true);
    }
    clock.advance(100_000);
    expect(await limits.checkLimits({ ip: "203.0.113.7" })).toEqual({
      ok: false,
      reason: "per-ip",
      retryAfterSec: PER_IP_WINDOW_SEC - 100,
    });
    expect((await limits.checkLimits({ ip: "198.51.100.1" })).ok).toBe(true);
    clock.advance(PER_IP_WINDOW_SEC * 1000);
    expect((await limits.checkLimits({ ip: "203.0.113.7" })).ok).toBe(true);
  });

  it("reserves the worst case, rests when the next reservation would pass the budget, and spends no per-IP allowance resting", async () => {
    const clock = clocked(DAY);
    const store = memoryStore(clock.now);
    const limits = createLimits({
      store,
      dailyTokenBudget: WORST + 100,
      worstCaseRunTokens: WORST,
      now: clock.now,
    });
    const first = await limits.checkLimits({ ip: "a" });
    expect(first).toEqual({
      ok: true,
      remaining: WORST + 100,
      reservation: { key: dayKeyOf(DAY), tokens: WORST },
    });
    expect(await counter(store, dayKeyOf(DAY))).toBe(WORST);
    for (let tries = 0; tries < PER_IP_MAX_RUNS + 2; tries += 1) {
      expect(await limits.checkLimits({ ip: "a" })).toEqual({
        ok: false,
        reason: "daily-budget",
        retryAfterSec: 60,
      });
    }
    // Every refused reservation was undone.
    expect(await counter(store, dayKeyOf(DAY))).toBe(WORST);
    if (first.ok) await limits.settle(first.reservation, 100);
    expect(await counter(store, dayKeyOf(DAY))).toBe(100);
    expect((await limits.checkLimits({ ip: "a" })).ok).toBe(true);
    // The next UTC day is a new counter.
    clock.advance(60_000);
    expect(await limits.checkLimits({ ip: "a" })).toMatchObject({
      ok: true,
      remaining: WORST + 100,
    });
  });

  it("never lets reservations made together pass the budget", async () => {
    const store = memoryStore();
    const limits = createLimits({ store, dailyTokenBudget: 2 * WORST, worstCaseRunTokens: WORST });
    const verdicts = await Promise.all(
      ["a", "b", "c", "d", "e"].map((ip) => limits.checkLimits({ ip })),
    );
    expect(verdicts.filter((verdict) => verdict.ok)).toHaveLength(2);
    expect(await counter(store, dayKeyOf(Date.now()))).toBe(2 * WORST);
  });

  it("refunds the reservation of a request the per-IP limit refuses", async () => {
    const store = memoryStore();
    const limits = createLimits({
      store,
      dailyTokenBudget: 100 * WORST,
      worstCaseRunTokens: WORST,
    });
    for (let run = 0; run < PER_IP_MAX_RUNS; run += 1) await limits.checkLimits({ ip: "a" });
    expect((await limits.checkLimits({ ip: "a" })).ok).toBe(false);
    expect(await counter(store, dayKeyOf(Date.now()))).toBe(PER_IP_MAX_RUNS * WORST);
  });

  it("refunds the reservation when the per-IP count cannot be made, and fails", async () => {
    const counters = memoryStore();
    const store: LimitStore = {
      add: (key, by, ttl) =>
        key.includes(":ip:") ? Promise.reject(new Error("down")) : counters.add(key, by, ttl),
    };
    const limits = createLimits({ store, dailyTokenBudget: WORST, worstCaseRunTokens: WORST });
    await expect(limits.checkLimits({ ip: "a" })).rejects.toThrow("down");
    expect(await counter(counters, dayKeyOf(Date.now()))).toBe(0);
  });

  it("reserves nothing without a budget (local development only)", async () => {
    const store = memoryStore();
    const limits = createLimits({ store, dailyTokenBudget: null, worstCaseRunTokens: WORST });
    const verdict = await limits.checkLimits({ ip: "a" });
    expect(verdict).toEqual({
      ok: true,
      remaining: Number.POSITIVE_INFINITY,
      reservation: { key: null, tokens: 0 },
    });
    if (verdict.ok) await limits.settle(verdict.reservation, 60);
    expect(await counter(store, dayKeyOf(Date.now()))).toBe(0);
  });

  it.each([
    ["nothing", 0, 0],
    ["a fraction", 12.2, 13],
    ["more than was reserved", WORST + 1, WORST],
    ["NaN", Number.NaN, WORST],
    ["a negative count", -5, WORST],
    ["an infinite count", Number.POSITIVE_INFINITY, WORST],
  ])("settles a run that spent %s at %s", async (_name, spent, charged) => {
    const clock = clocked(DAY);
    const store = memoryStore(clock.now);
    const limits = createLimits({
      store,
      dailyTokenBudget: 10 * WORST,
      worstCaseRunTokens: WORST,
      now: clock.now,
    });
    const verdict = await limits.checkLimits({ ip: "a" });
    // Settled on the reservation's own day, even when the clock has passed midnight since.
    clock.advance(3_600_000);
    if (verdict.ok) await limits.settle(verdict.reservation, spent);
    expect(await counter(store, dayKeyOf(DAY))).toBe(charged);
  });

  it("propagates a store error, so the route can refuse", async () => {
    const limits = createLimits({
      store: { add: () => Promise.reject(new Error("down")) },
      dailyTokenBudget: 10,
      worstCaseRunTokens: WORST,
    });
    await expect(limits.checkLimits({ ip: "a" })).rejects.toThrow("down");
  });

  it("counts seconds to the next UTC midnight", () => {
    expect(secondsToUtcMidnight(Date.UTC(2026, 11, 5, 0, 0, 0))).toBe(86_400);
    expect(secondsToUtcMidnight(Date.UTC(2026, 11, 5, 23, 59, 59, 500))).toBe(1);
    expect(utcDay(Date.UTC(2026, 11, 31, 23, 0, 0))).toBe("2026-12-31");
  });
});

describe("redisStore against the fake client", () => {
  it("creates a counter with its expiry once, adds to it atomically, and takes from it", async () => {
    const store = redisStore({ url: STORE_URL, token: "t" });
    expect(await store.add("k", 1, 600)).toEqual({ value: 1, ttlSec: 600 });
    expect(await store.add("k", 4, 999)).toEqual({ value: 5, ttlSec: 600 });
    expect(await store.add("k", -3, 999)).toEqual({ value: 2, ttlSec: 600 });
    expect(state.ops[0]).toEqual(["set", "k", 0, { nx: true, ex: 600 }]);
  });

  it("never retries a command, so one lost reply cannot count a request twice (review of b-24, 4)", () => {
    // `@upstash/redis` re-sends the whole MULTI when `fetch` throws; if the first attempt ran and
    // only its reply was lost, a retry would add twice. With retries off, the deadline refuses.
    redisStore({ url: STORE_URL, token: "t" });
    expect(state.redisOptions.at(-1)).toMatchObject({ retry: false });
  });
});

describe("clientKey", () => {
  const at = (headers: Record<string, string>): Request =>
    new Request(`https://${SITE}/api/agent`, { method: "POST", headers });

  it("is one key locally, whatever the headers say", () => {
    expect(clientKey(at({ "x-vercel-forwarded-for": "203.0.113.7" }), "local")).toBe("loopback");
  });

  it("reads Vercel's header on a deployment, an IPv6 address cut to its /64", () => {
    expect(clientKey(at({ "x-vercel-forwarded-for": "203.0.113.7" }), "deployed")).toBe(
      "203.0.113.7",
    );
    expect(clientKey(at({ "x-vercel-forwarded-for": "2001:DB8:1:2:3:4:5:6" }), "deployed")).toBe(
      "2001:0db8:0001:0002::/64",
    );
    expect(clientKey(at({ "x-forwarded-for": "203.0.113.7" }), "deployed")).toBeNull();
    expect(clientKey(at({ "x-real-ip": "203.0.113.7" }), "deployed")).toBeNull();
  });

  it.each([
    ["::1", "0000:0000:0000:0000::/64"],
    ["2001:db8::", "2001:0db8:0000:0000::/64"],
    ["fe80::1:2", "fe80:0000:0000:0000::/64"],
    ["1:2:3:4:5:6:7:8", "0001:0002:0003:0004::/64"],
    ["1::2::3", null],
    ["1:2:3:4:5:6:7", null],
    ["1:2:3:4:5:6:7:8::", null],
    ["12345::", null],
  ])("cuts %s to %s", (address, block) => {
    expect(ipv6Block(address)).toBe(block);
  });
});
