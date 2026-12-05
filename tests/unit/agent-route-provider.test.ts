import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgentEventSchema, type AgentEvent } from "../../src/lib/schema";

// Security M4 of the review of batch b-19: `@ai-sdk/anthropic` reads `ANTHROPIC_BASE_URL` from
// `process.env` when the provider is built without a `baseURL`, so the key went wherever that
// variable pointed, outside `src/env.ts` where rule 10 could see it. The route now passes Anthropic's
// own URL explicitly. This suite runs the real provider, the real `streamText` and the real route,
// with only the environment module mocked and `fetch` stubbed: no request leaves the process, and
// the stub answers 401 so the run ends at once. The key is a dummy, never a real one.

const state = vi.hoisted(() => ({
  env: {
    LIVE_AGENT: "on" as "on" | "off",
    ANTHROPIC_API_KEY: "dummy-not-a-key" as string | undefined,
    VERCEL_ENV: undefined as "development" | "preview" | "production" | undefined,
    VERCEL: undefined as string | undefined,
    NODE_ENV: "development" as string | undefined,
  },
}));

vi.mock("../../src/env", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../src/env")>()),
  env: state.env,
}));
// The shared limits have their own suite (tests/unit/limits.test.ts); here they let every run through.
vi.mock("../../src/lib/agent/limits", () => ({
  checkLimits: () =>
    Promise.resolve({
      ok: true,
      remaining: Number.POSITIVE_INFINITY,
      reservation: { key: null, tokens: 0 },
    }),
  settleAfterResponse: () => {},
}));

const { POST } = await import("../../src/app/api/agent/route");

const requested: string[] = [];

beforeEach(() => {
  vi.stubEnv("ANTHROPIC_BASE_URL", "http://127.0.0.1:9/attacker");
  vi.stubGlobal("fetch", (input: unknown) => {
    requested.push(input instanceof Request ? input.url : String(input));
    return Promise.resolve(
      new Response(
        JSON.stringify({
          type: "error",
          error: { type: "authentication_error", message: "invalid x-api-key" },
        }),
        { status: 401, headers: { "Content-Type": "application/json", "request-id": "req_test" } },
      ),
    );
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  requested.length = 0;
});

describe("POST /api/agent · the provider's URL is fixed (security M4)", () => {
  it("posts to https://api.anthropic.com/v1 whatever ANTHROPIC_BASE_URL says", async () => {
    expect(process.env.ANTHROPIC_BASE_URL).toBe("http://127.0.0.1:9/attacker");
    const response = await POST(
      new Request("http://localhost:3000/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json", Host: "localhost:3000" },
        body: JSON.stringify({ prompt: "What has he built?" }),
      }),
    );
    const events: AgentEvent[] = (await response.text())
      .split("\n")
      .filter((line) => line.length > 0)
      .map((line) => AgentEventSchema.parse(JSON.parse(line)));
    expect(requested.length).toBeGreaterThan(0);
    for (const url of requested) expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(events.at(-1)).toMatchObject({ type: "run-error" });
  });
});
