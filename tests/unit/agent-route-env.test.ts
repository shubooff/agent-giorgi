import { afterEach, describe, expect, it, vi } from "vitest";
import { AgentRefusalSchema } from "../../src/lib/schema";

// Finding R4 of the old runtime review (spec 04 section 11, S-2 #116): with `CONTACT_TO` unset,
// the archived `/api/agent` answered 500 instead of "live mode is off", because `src/env.ts` parses
// the whole server table on the first read of any key and the recipient was required. B-2 made the
// recipient optional in the table (spec 06 section 1); this suite is the route test that proves the
// agent route answers its own refusals without it. Unlike tests/unit/agent-route.test.ts it mocks
// nothing: the real environment module reads `process.env`, which each case stubs before importing
// the route afresh, because the module reads the environment when it is first imported and parses
// it on the first read of a key. Vitest's own config sets `CONTACT_TO` for every other suite.
//
// Security M1 of the review of batch b-19 (D-065): the deployed guard fails closed. A live run
// needs a known-local server, `next dev` (`NODE_ENV=development`) with neither `VERCEL` nor
// `VERCEL_ENV` set; anything else answers live-off, with the real environment module in the loop.
// `fetch` is stubbed to fail, so a guard that let a case through could never reach a provider.

const fetches: string[] = [];

async function post(env: Record<string, string | undefined>): Promise<Response> {
  vi.resetModules();
  vi.stubGlobal("fetch", (input: unknown) => {
    fetches.push(String(input));
    return Promise.reject(new Error("no network in this suite"));
  });
  vi.stubEnv("CONTACT_TO", undefined);
  vi.stubEnv("ANTHROPIC_API_KEY", undefined);
  vi.stubEnv("VERCEL_ENV", undefined);
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("LIVE_AGENT", undefined);
  vi.stubEnv("KV_REST_API_URL", undefined);
  vi.stubEnv("KV_REST_API_TOKEN", undefined);
  vi.stubEnv("LIVE_DAILY_TOKEN_BUDGET", undefined);
  vi.stubEnv("OVERRIDE_BOTID_SERVER_URL", undefined);
  vi.stubEnv("VERCEL_OIDC_TOKEN", undefined);
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  const { POST } = await import("../../src/app/api/agent/route");
  return POST(
    new Request("http://localhost/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json", Host: "localhost:3000" },
      body: JSON.stringify({ prompt: "What has he built?" }),
    }),
  );
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetches.length = 0;
});

// A dummy value, never a real key: nothing in this suite reaches a provider.
const KEY = "dummy-not-a-key";

describe("POST /api/agent without CONTACT_TO (finding R4)", () => {
  it.each([
    ["the switch off", { LIVE_AGENT: "off" }, /^Live mode is off\./],
    ["the switch unset, which is off", {}, /^Live mode is off\./],
    [
      "the switch on, on a preview deployment",
      { LIVE_AGENT: "on", VERCEL_ENV: "preview", NODE_ENV: "development" },
      /^Live mode is off\./,
    ],
    [
      "the switch on and no model key",
      { LIVE_AGENT: "on", NODE_ENV: "development" },
      /no model key/,
    ],
  ])("answers 503 live-off with %s", async (_name, env, message) => {
    const response = await post(env);
    expect(process.env.CONTACT_TO).toBeUndefined();
    expect(response.status).toBe(503);
    const refusal = AgentRefusalSchema.parse(await response.json());
    expect(refusal.error).toBe("live-off");
    expect(refusal.message).toMatch(message);
  });
});

describe("POST /api/agent · the deployed guard fails closed (security M1, D-065)", () => {
  it.each([
    ["VERCEL=1 and no VERCEL_ENV", { VERCEL: "1", NODE_ENV: "development" }],
    [
      "VERCEL_ENV=development (vercel dev, or a pulled .env)",
      { VERCEL_ENV: "development", NODE_ENV: "development" },
    ],
    ["next start with neither VERCEL nor VERCEL_ENV set", { NODE_ENV: "production" }],
    ["a test runner, NODE_ENV=test", { NODE_ENV: "test" }],
    ["NODE_ENV unset", { NODE_ENV: undefined }],
  ])("answers 503 live-off with the switch on and a key, on %s", async (_name, env) => {
    const response = await post({ LIVE_AGENT: "on", ANTHROPIC_API_KEY: KEY, ...env });
    expect(response.status).toBe(503);
    const refusal = AgentRefusalSchema.parse(await response.json());
    expect(refusal.error).toBe("live-off");
    expect(refusal.message).toMatch(/^Live mode is off\./);
    expect(fetches).toEqual([]);
  });
});

// Y-1 (D-076): the guard is lifted on a deployment only on production, with the switch on, the
// shared store's two variables and the daily budget. Production today has none of them, and each
// missing piece keeps it at live-off, with the real environment module and no request leaving.
describe("POST /api/agent · production stays live-off until every piece of Y-4 is set (D-076)", () => {
  const PRODUCTION = { VERCEL: "1", VERCEL_ENV: "production", NODE_ENV: "production" };
  const STORE = {
    KV_REST_API_URL: "https://limits.example.upstash.io",
    KV_REST_API_TOKEN: "dummy-store-token",
  };
  const LIVE = { ...PRODUCTION, LIVE_AGENT: "on", ANTHROPIC_API_KEY: KEY };

  it.each([
    ["as it is today: no switch, key, store or budget", PRODUCTION],
    [
      "the switch off and every other piece",
      { ...LIVE, ...STORE, LIVE_AGENT: "off", LIVE_DAILY_TOKEN_BUDGET: "50000" },
    ],
    ["the switch on and a key, nothing else", LIVE],
    ["the store and no budget", { ...LIVE, ...STORE }],
    ["the budget and no store", { ...LIVE, LIVE_DAILY_TOKEN_BUDGET: "50000" }],
    [
      "the budget and the store's URL only",
      { ...LIVE, LIVE_DAILY_TOKEN_BUDGET: "50000", KV_REST_API_URL: STORE.KV_REST_API_URL },
    ],
    [
      "the budget and the store's token only",
      { ...LIVE, LIVE_DAILY_TOKEN_BUDGET: "50000", KV_REST_API_TOKEN: STORE.KV_REST_API_TOKEN },
    ],
    [
      "an http store",
      {
        ...LIVE,
        ...STORE,
        LIVE_DAILY_TOKEN_BUDGET: "50000",
        KV_REST_API_URL: "http://limits.example.upstash.io",
      },
    ],
    [
      "every piece, on a preview",
      { ...LIVE, ...STORE, LIVE_DAILY_TOKEN_BUDGET: "50000", VERCEL_ENV: "preview" },
    ],
  ])("answers 503 live-off on production with %s", async (_name, env) => {
    const response = await post(env);
    expect(response.status).toBe(503);
    const refusal = AgentRefusalSchema.parse(await response.json());
    expect(refusal.error).toBe("live-off");
    expect(refusal.message).toMatch(/^Live mode is off\./);
    expect(fetches).toEqual([]);
  });

  it("lifts the guard with every piece, and BotID, which cannot run off Vercel, then refuses", async () => {
    // botid/server prints a misconfiguration warning when the challenge header is missing.
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await post({ ...LIVE, ...STORE, LIVE_DAILY_TOKEN_BUDGET: "50000" });
    quiet.mockRestore();
    expect(response.status).toBe(503);
    const refusal = AgentRefusalSchema.parse(await response.json());
    expect(refusal.error).toBe("live-off");
    expect(refusal.message).toMatch(/bot check could not run/);
    expect(fetches).toEqual([]);
  });
});

// #263: a server table that does not parse makes the first read of `env` throw, before any refusal
// is written. The route answers that itself, 503 live-off with `no-store` and `nosniff`, rather than
// leaving Next.js's bare 500 without either header (measured under `next start` with
// `LIVE_AGENT=maybe`, docs/log/2026-12-06-263-agent-405-headers.md).
describe("POST /api/agent · a server environment that does not parse (#263)", () => {
  it.each([
    ["LIVE_AGENT that is neither on nor off", { LIVE_AGENT: "maybe" }],
    ["CONTACT_TO that is not an address", { LIVE_AGENT: "on", CONTACT_TO: "not-an-address" }],
  ])("answers 503 live-off with no-store and nosniff, given a %s", async (_name, env) => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await post(env);
    quiet.mockRestore();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    const refusal = AgentRefusalSchema.parse(await response.json());
    expect(refusal.error).toBe("live-off");
    expect(refusal.message).toMatch(/^Live mode is off: /);
    expect(fetches).toEqual([]);
  });
});

// Finding 4 of the review of batch b-26: the catch logged only the error's name, so a server table
// that does not parse read `(Error)` in the log, where Next.js had named the variable. It now logs
// the table's field paths, never a value, and anything else still by its name alone.
describe("POST /api/agent · what the log says when the request cannot be answered", () => {
  // Values that look like secrets and a visitor's text, none of which may reach the log.
  const SECRET = "sk-ant-api03-dummy-secret-value";
  const ADDRESS = "secret-mailbox-without-an-at";
  const BUDGET = "secret-budget-words";

  function logged(spy: { mock: { calls: unknown[][] } }): string {
    return spy.mock.calls.map((call) => call.map(String).join(" ")).join("\n");
  }

  it("names each field of the server table that does not parse, and none of their values", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await post({
      LIVE_AGENT: SECRET,
      CONTACT_TO: ADDRESS,
      LIVE_DAILY_TOKEN_BUDGET: BUDGET,
    });
    const log = logged(spy);
    spy.mockRestore();
    expect(response.status).toBe(503);
    expect(log).toContain("[api/agent]");
    for (const field of ["LIVE_AGENT", "CONTACT_TO", "LIVE_DAILY_TOKEN_BUDGET"]) {
      expect(log).toContain(field);
    }
    expect(log).toContain("EnvError");
    for (const value of [SECRET, ADDRESS, BUDGET, "sk-ant", "secret"]) {
      expect(log).not.toContain(value);
    }
  });

  it("logs anything else thrown before the response by the error's name alone", async () => {
    vi.doMock("../../src/env", async (original) => ({
      ...(await original<typeof import("../../src/env")>()),
      liveHost: () => {
        throw new TypeError(`a message holding ${SECRET} and a visitor's words`);
      },
    }));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const response = await post({ LIVE_AGENT: "on", NODE_ENV: "development" });
      expect(response.status).toBe(503);
      const log = logged(spy);
      expect(log).toBe("[api/agent] the request could not be answered (TypeError)");
    } finally {
      spy.mockRestore();
      vi.doUnmock("../../src/env");
    }
  });
});
