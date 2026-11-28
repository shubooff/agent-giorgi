import { describe, expect, it } from "vitest";
import { env, parsePublicEnv, parseServerEnv, publicEnv } from "../../src/env";

const minimum = { CONTACT_TO: "owner@example.com" };

describe("src/env.ts", () => {
  it("parses the real environment on the first read of a key", () => {
    expect(env.CONTACT_TO).toBe("tests@example.com");
    expect(publicEnv.NEXT_PUBLIC_SITE_ORIGIN).toBe("https://tests.example.com");
  });

  it("defaults LIVE_AGENT to off and leaves the optional keys unset", () => {
    const env = parseServerEnv(minimum);
    expect(env.LIVE_AGENT).toBe("off");
    expect(env.ANTHROPIC_API_KEY).toBeUndefined();
    expect(Object.isFrozen(env)).toBe(true);
  });

  it("coerces LIVE_DAILY_TOKEN_BUDGET to a number", () => {
    expect(
      parseServerEnv({ ...minimum, LIVE_DAILY_TOKEN_BUDGET: "20000" }).LIVE_DAILY_TOKEN_BUDGET,
    ).toBe(20_000);
  });

  it("names the variable that is missing rather than crashing at the point of use", () => {
    expect(() => parseServerEnv({})).toThrowError(/CONTACT_TO/);
  });

  it("names the variable whose value is wrong", () => {
    expect(() => parseServerEnv({ ...minimum, LIVE_AGENT: "yes" })).toThrowError(/LIVE_AGENT/);
    expect(() => parsePublicEnv({ NEXT_PUBLIC_SITE_ORIGIN: "not-a-url" })).toThrowError(
      /NEXT_PUBLIC_SITE_ORIGIN/,
    );
  });

  it("rejects a variable the table does not list, so a typo is not read as a new switch", () => {
    expect(() => parseServerEnv({ ...minimum, CONTACT_T0: "owner@example.com" })).toThrowError(
      /CONTACT_T0/,
    );
  });

  it("separates the public values from the server ones", () => {
    const publicEnv = parsePublicEnv({ NEXT_PUBLIC_SITE_ORIGIN: "https://example.com" });
    expect(publicEnv.NEXT_PUBLIC_RUNTIME_LABEL).toBe("LOCAL");
    expect(Object.keys(publicEnv).every((key) => key.startsWith("NEXT_PUBLIC_"))).toBe(true);
  });
});
