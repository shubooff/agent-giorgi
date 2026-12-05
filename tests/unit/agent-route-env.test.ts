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

async function post(env: Record<string, string | undefined>): Promise<Response> {
  vi.resetModules();
  vi.stubEnv("CONTACT_TO", undefined);
  vi.stubEnv("ANTHROPIC_API_KEY", undefined);
  vi.stubEnv("VERCEL_ENV", undefined);
  vi.stubEnv("LIVE_AGENT", undefined);
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  const { POST } = await import("../../src/app/api/agent/route");
  return POST(
    new Request("http://localhost/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "What has he built?" }),
    }),
  );
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/agent without CONTACT_TO (finding R4)", () => {
  it.each([
    ["the switch off", { LIVE_AGENT: "off" }, /^Live mode is off\./],
    ["the switch unset, which is off", {}, /^Live mode is off\./],
    [
      "the switch on, on a preview deployment",
      { LIVE_AGENT: "on", VERCEL_ENV: "preview" },
      /^Live mode is off\./,
    ],
    ["the switch on and no model key", { LIVE_AGENT: "on" }, /no model key/],
  ])("answers 503 live-off with %s", async (_name, env, message) => {
    const response = await post(env);
    expect(process.env.CONTACT_TO).toBeUndefined();
    expect(response.status).toBe(503);
    const refusal = AgentRefusalSchema.parse(await response.json());
    expect(refusal.error).toBe("live-off");
    expect(refusal.message).toMatch(message);
  });
});
