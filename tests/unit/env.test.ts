import { describe, expect, it } from "vitest";
import {
  e2e,
  env,
  parsePublicEnv,
  parseServerEnv,
  parseSiteOrigin,
  publicEnv,
} from "../../src/env";

describe("src/env.ts", () => {
  it("parses the real environment on the first read of a key", () => {
    expect(env.CONTACT_TO).toBe("tests@example.com");
    expect(publicEnv.NEXT_PUBLIC_SITE_ORIGIN).toBe("https://tests.example.com");
  });

  it("defaults LIVE_AGENT to off and leaves the optional keys unset", () => {
    const parsed = parseServerEnv({});
    expect(parsed.LIVE_AGENT).toBe("off");
    expect(parsed.ANTHROPIC_API_KEY).toBeUndefined();
    expect(Object.isFrozen(parsed)).toBe(true);
  });

  it("defaults CONTACT_SEND to off, and takes only on or off (security M2 of batch b-20)", () => {
    expect(parseServerEnv({}).CONTACT_SEND).toBe("off");
    expect(parseServerEnv({ CONTACT_SEND: "" }).CONTACT_SEND).toBe("off");
    expect(parseServerEnv({ CONTACT_SEND: "on" }).CONTACT_SEND).toBe("on");
    expect(() => parseServerEnv({ CONTACT_SEND: "yes" })).toThrowError(/CONTACT_SEND/);
  });

  it("reads RESEND_DEBUG, so the sender can refuse it (security L3 of batch b-20)", () => {
    expect(parseServerEnv({ RESEND_DEBUG: "true" }).RESEND_DEBUG).toBe("true");
    expect(parseServerEnv({ RESEND_DEBUG: "" }).RESEND_DEBUG).toBeUndefined();
  });

  it("lets a route that sends no mail run without CONTACT_TO (finding R4)", () => {
    expect(parseServerEnv({ LIVE_AGENT: "off" }).CONTACT_TO).toBeUndefined();
  });

  it("validates CONTACT_TO as an e-mail address when it is set", () => {
    expect(parseServerEnv({ CONTACT_TO: "owner@example.com" }).CONTACT_TO).toBe(
      "owner@example.com",
    );
    expect(() => parseServerEnv({ CONTACT_TO: "owner" })).toThrowError(/CONTACT_TO/);
    expect(() => parseServerEnv({ CONTACT_TO: "a@b" })).toThrowError(/CONTACT_TO/);
  });

  it("reads a blank row as unset, as a copied .env.example leaves it (review of batch b-2)", () => {
    const parsed = parseServerEnv({ LIVE_AGENT: "", RESEND_API_KEY: "", CONTACT_TO: "" });
    expect(parsed.LIVE_AGENT).toBe("off");
    expect(parsed.RESEND_API_KEY).toBeUndefined();
    expect(parsed.CONTACT_TO).toBeUndefined();
    expect(
      parsePublicEnv({ NEXT_PUBLIC_SITE_ORIGIN: "https://tests.example.com", NEXT_PUBLIC_E2E: "" })
        .NEXT_PUBLIC_E2E,
    ).toBeUndefined();
    // Blank still fails where a value is required.
    expect(() => parsePublicEnv({ NEXT_PUBLIC_SITE_ORIGIN: "" })).toThrowError(
      /NEXT_PUBLIC_SITE_ORIGIN/,
    );
  });

  it("coerces LIVE_DAILY_TOKEN_BUDGET to a number", () => {
    expect(parseServerEnv({ LIVE_DAILY_TOKEN_BUDGET: "20000" }).LIVE_DAILY_TOKEN_BUDGET).toBe(
      20_000,
    );
  });

  it("names the variable that is missing rather than crashing at the point of use", () => {
    expect(() => parsePublicEnv({})).toThrowError(/NEXT_PUBLIC_SITE_ORIGIN/);
  });

  it("names the variable whose value is wrong", () => {
    expect(() => parseServerEnv({ LIVE_AGENT: "yes" })).toThrowError(/LIVE_AGENT/);
    expect(() => parsePublicEnv({ NEXT_PUBLIC_SITE_ORIGIN: "not-a-url" })).toThrowError(
      /NEXT_PUBLIC_SITE_ORIGIN/,
    );
  });

  it("rejects a variable the table does not list, so a typo is not read as a new switch", () => {
    expect(() => parseServerEnv({ CONTACT_T0: "owner@example.com" })).toThrowError(/CONTACT_T0/);
  });

  it("no longer reads the variables spec 06 removed", () => {
    expect(() => parseServerEnv({ GITHUB_TOKEN: "x" })).toThrowError(/GITHUB_TOKEN/);
    expect(() =>
      parsePublicEnv({
        NEXT_PUBLIC_SITE_ORIGIN: "https://example.com",
        NEXT_PUBLIC_RUNTIME_LABEL: "LOCAL",
      }),
    ).toThrowError(/NEXT_PUBLIC_RUNTIME_LABEL/);
  });

  it("separates the public values from the server ones", () => {
    const parsed = parsePublicEnv({ NEXT_PUBLIC_SITE_ORIGIN: "https://example.com" });
    expect(Object.keys(parsed).every((key) => key.startsWith("NEXT_PUBLIC_"))).toBe(true);
  });

  it("reads the test-route flag on its own, off unless it is exactly 1", () => {
    expect(e2e).toBe(false);
  });

  // #193: a whitespace-only origin (a paste artefact in a hosting dashboard) is absent, like a blank
  // row, so the build prints no install command instead of failing; a set value that is still not
  // a URL once trimmed fails the build, as before.
  it.each([" ", "\n", "\t "])(
    "reads a whitespace-only site origin %j as absent (#193)",
    (value) => {
      expect(parseSiteOrigin(value)).toBeNull();
    },
  );

  it("returns the origin of a URL padded with whitespace (#193)", () => {
    expect(parseSiteOrigin(" https://example.dev\n")).toBe("https://example.dev");
  });

  it("still fails on a set value that is not a URL once trimmed (#193)", () => {
    expect(() => parseSiteOrigin(" not-a-url ")).toThrowError(/NEXT_PUBLIC_SITE_ORIGIN/);
  });
});
