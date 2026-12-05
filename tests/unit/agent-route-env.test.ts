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
