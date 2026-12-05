import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type ContactRequest, ContactRequestSchema, ContactResponseSchema } from "@/lib/schema";

// S-5 (spec 04 sections 8 and 12, finding L5): the claims only the sender can make. A request
// cannot choose a recipient; the recipient is `env.CONTACT_TO`, re-checked as an address where it is
// used, and an absent or invalid one is "not configured" with neither the value nor the parse error
// in the answer or the log; without a provider key the answer is a labelled mock and never `sent`;
// the provider's URL is pinned; and nothing the visitor wrote reaches a log line.
//
// The real environment module reads `process.env`, which each case stubs before importing the
// sender afresh. `resend` is mocked: no request leaves this suite, and `fetch` is stubbed to fail in
// case anything tried.

const REQUEST: ContactRequest = {
  name: "Dana Reed",
  email: "dana@example.com",
  message: "We are hiring a solutions architect and the harness work is why I am writing.",
  intent: "role",
};

type SendCall = {
  readonly payload: Record<string, unknown>;
  readonly options: { readonly signal?: AbortSignal } | undefined;
};

const provider = vi.hoisted(() => ({
  built: [] as { key: unknown; options: unknown }[],
  calls: [] as SendCall[],
  error: null as { name: string; message: string; statusCode: number | null } | null,
  throws: false,
  empty: false,
}));

vi.mock("resend", () => ({
  Resend: class {
    constructor(key: unknown, options: unknown) {
      provider.built.push({ key, options });
    }
    readonly emails = {
      send: (payload: Record<string, unknown>, options?: { signal?: AbortSignal }) => {
        provider.calls.push({ payload, options });
        if (provider.throws) throw new Error("socket hang up for owner@example.test");
        if (provider.empty) return Promise.resolve({ data: null, error: null, headers: null });
        return Promise.resolve(
          provider.error === null
            ? { data: { id: "email-1" }, error: null, headers: null }
            : { data: null, error: provider.error, headers: null },
        );
      },
    };
  },
}));

const logged: string[] = [];

async function load(env: Record<string, string | undefined> = {}) {
  vi.resetModules();
  vi.stubEnv("CONTACT_TO", "owner@example.test");
  vi.stubEnv("RESEND_API_KEY", "re_dummy_not_a_key");
  vi.stubEnv("CONTACT_SEND", "on");
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  const loaded = await import("@/lib/agent/dispatch");
  return (input: unknown) => loaded.dispatchContact(input, { requestId: "req-1" });
}

beforeEach(() => {
  provider.built = [];
  provider.calls = [];
  provider.error = null;
  provider.throws = false;
  provider.empty = false;
  logged.length = 0;
  vi.stubGlobal("fetch", () => Promise.reject(new Error("no network in this suite")));
  for (const method of ["log", "info", "warn", "error"] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      logged.push(args.map(String).join(" "));
    });
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Nothing the visitor wrote, and not the recipient, is in any log line. */
function expectQuietLogs(): void {
  for (const line of logged) {
    for (const secret of [REQUEST.name, REQUEST.email, REQUEST.message, "owner@example.test"]) {
      expect(line).not.toContain(secret);
    }
  }
}

describe("ContactRequestSchema · the recipient and the caps", () => {
  it("rejects a body that names a recipient, in any spelling", () => {
    for (const field of ["to", "recipient", "cc", "bcc", "replyTo", "from"]) {
      expect(ContactRequestSchema.safeParse({ ...REQUEST, [field]: "a@b.test" }).success).toBe(
        false,
      );
    }
  });

  it("rejects each field past its cap and a message too short to be one", () => {
    for (const bad of [
      { name: "x".repeat(81) },
      { name: "   " },
      { email: `${"x".repeat(160)}@example.com` },
      { email: "not-an-address" },
      { message: "x".repeat(1201) },
      { message: "too short" },
      { intent: "spam" },
    ]) {
      expect(ContactRequestSchema.safeParse({ ...REQUEST, ...bad }).success).toBe(false);
    }
  });
});

describe("dispatchContact · with a provider key", () => {
  it("sends to env.CONTACT_TO from the test sender, the visitor in Reply-To only (D-015)", async () => {
    const dispatch = await load();
    const result = await dispatch(REQUEST);
    expect(result).toEqual({
      outcome: "sent",
      response: { state: "sent", message: "The message was sent to Giorgi." },
    });
    expect(provider.calls).toHaveLength(1);
    const payload: Record<string, unknown> = provider.calls[0]?.payload ?? {};
    expect(payload.to).toBe("owner@example.test");
    expect(payload.from).toBe("onboarding@resend.dev");
    expect(payload.replyTo).toBe(REQUEST.email);
    expect(Object.keys(payload).sort()).toEqual(["from", "replyTo", "subject", "text", "to"]);
    expect(String(payload.subject)).toBe("Portfolio contact about a role");
    expect(String(payload.text)).toContain(REQUEST.message);
    expect(String(payload.text)).toContain(`From: ${REQUEST.name}`);
    expect(String(payload.text)).not.toContain(REQUEST.email);
    expectQuietLogs();
  });

  it("follows the configured recipient and nothing in the request", async () => {
    const dispatch = await load({ CONTACT_TO: "someone-else@example.test" });
    await dispatch({ ...REQUEST, email: "visitor@attacker.test" });
    expect(provider.calls[0]?.payload.to).toBe("someone-else@example.test");
    expect(provider.calls[0]?.payload.replyTo).toBe("visitor@attacker.test");
  });

  it("refuses a request that carries a recipient before any provider call", async () => {
    const dispatch = await load();
    const result = await dispatch({ ...REQUEST, to: "someone@attacker.test" });
    expect(result.outcome).toBe("invalid");
    expect(result.response.state).toBe("refused");
    expect(provider.built).toEqual([]);
    expect(provider.calls).toEqual([]);
  });

  it("pins the provider's URL, so RESEND_BASE_URL cannot redirect the key (D-066)", async () => {
    const dispatch = await load({ RESEND_BASE_URL: "http://127.0.0.1:9/steal" });
    await dispatch(REQUEST);
    expect(provider.built).toEqual([
      {
        key: "re_dummy_not_a_key",
        options: { baseUrl: "https://api.resend.com", userAgent: "agent-giorgi-contact" },
      },
    ]);
  });

  it("gives the send a deadline", async () => {
    const dispatch = await load();
    await dispatch(REQUEST);
    expect(provider.calls[0]?.options?.signal).toBeInstanceOf(AbortSignal);
  });

  it("names the intent in the subject, and says so when there is none", async () => {
    const dispatch = await load();
    await dispatch({ ...REQUEST, intent: null });
    expect(provider.calls[0]?.payload.subject).toBe("Portfolio contact about something else");
    expect(String(provider.calls[0]?.payload.text)).not.toContain("About:");
  });

  it("refuses with a short line when the provider errors, and neither answers nor logs its text", async () => {
    provider.error = {
      name: "validation_error",
      message: "You can only send testing emails to owner@example.test",
      statusCode: 403,
    };
    const dispatch = await load();
    const result = await dispatch(REQUEST);
    expect(result.outcome).toBe("provider");
    expect(result.response).toEqual({
      state: "refused",
      message: "The mail provider refused the message. Nothing was sent.",
    });
    expect(logged.join("\n")).toContain("provider validation_error status 403");
    expect(logged.join("\n")).not.toContain("testing emails");
    expectQuietLogs();
  });

  // Correctness 10 of batch b-20's review: an answer with neither data nor an error is no proof
  // that anything was sent.
  it("is not sent when the provider answers neither data nor an error", async () => {
    provider.empty = true;
    const dispatch = await load();
    const result = await dispatch(REQUEST);
    expect(result).toEqual({
      outcome: "provider",
      response: {
        state: "refused",
        message: "The mail provider did not confirm the message, so it may not have been sent.",
      },
    });
    expect(logged.join("\n")).toContain("req-1 provider");
    expect(logged.join("\n")).toContain("no data and no error");
    expectQuietLogs();
  });

  it("refuses when the client throws, and logs no error object", async () => {
    provider.throws = true;
    const dispatch = await load();
    const result = await dispatch(REQUEST);
    expect(result.outcome).toBe("provider");
    expect(logged.join("\n")).not.toContain("socket hang up");
    expectQuietLogs();
  });
});

describe("dispatchContact · without a provider key", () => {
  it("answers a mock that says plainly nothing was sent, and never `sent`", async () => {
    const dispatch = await load({ RESEND_API_KEY: undefined });
    const result = await dispatch(REQUEST);
    expect(result.outcome).toBe("mocked");
    expect(result.response.state).toBe("mocked");
    expect(result.response.message).toMatch(/^Mock: no message was sent/);
    expect(provider.built).toEqual([]);
    expect(provider.calls).toEqual([]);
    expectQuietLogs();
  });

  it("treats a blank key as no key", async () => {
    const dispatch = await load({ RESEND_API_KEY: "" });
    expect((await dispatch(REQUEST)).outcome).toBe("mocked");
  });
});

// Security M2 of batch b-20's review: no rate limit exists until the owner's WAF rule (W-8), so a
// deployment sends real mail only once CONTACT_SEND is on, which the owner sets after adding the
// rule. Off, or unset, the key is never used (D-067).
describe("dispatchContact · the send switch, with a provider key set", () => {
  it.each([
    ["unset", undefined],
    ["blank", ""],
    ["off", "off"],
  ])(
    "answers the labelled mock while CONTACT_SEND is %s, and builds no client",
    async (_, value) => {
      const dispatch = await load({ CONTACT_SEND: value });
      const result = await dispatch(REQUEST);
      expect(result).toEqual({
        outcome: "mocked",
        response: {
          state: "mocked",
          message:
            "Mock: no message was sent, because sending is switched off on this server. The form and the server's checks ran for real.",
        },
      });
      expect(provider.built).toEqual([]);
      expect(provider.calls).toEqual([]);
      expect(logged.join("\n")).toContain("req-1 mocked");
      expectQuietLogs();
    },
  );

  it("sends once CONTACT_SEND is on", async () => {
    const dispatch = await load({ CONTACT_SEND: "on" });
    expect((await dispatch(REQUEST)).outcome).toBe("sent");
    expect(provider.calls).toHaveLength(1);
  });

  it("is not configured when CONTACT_SEND is neither on nor off", async () => {
    const dispatch = await load({ CONTACT_SEND: "yes" });
    expect((await dispatch(REQUEST)).outcome).toBe("not-configured");
    expect(provider.built).toEqual([]);
  });

  it("still answers the no-key mock when CONTACT_SEND is on without a key", async () => {
    const dispatch = await load({ CONTACT_SEND: "on", RESEND_API_KEY: undefined });
    const result = await dispatch(REQUEST);
    expect(result.outcome).toBe("mocked");
    expect(result.response.message).toBe(
      "Mock: no message was sent, because this server has no mail provider key. The form and the server's checks ran for real.",
    );
  });
});

describe("dispatchContact · the recipient is not configured (finding L5)", () => {
  it.each([
    ["absent", undefined],
    ["blank", ""],
    ["not an address", "owner-at-example"],
    ["two addresses", "owner@example.test,other@example.test"],
    ["an address with a display name", "Owner <owner@example.test>"],
  ])("refuses when CONTACT_TO is %s, naming neither the value nor the error", async (_, value) => {
    const dispatch = await load({ CONTACT_TO: value });
    const result = await dispatch(REQUEST);
    expect(result).toEqual({
      outcome: "not-configured",
      response: {
        state: "refused",
        message: "Contact is not configured on this server, so nothing was sent.",
      },
    });
    expect(provider.calls).toEqual([]);
    const lines = logged.join("\n");
    expect(lines).toMatch(/req-1 not-configured/);
    if (value !== undefined && value !== "") expect(lines).not.toContain(value);
    expectQuietLogs();
  });

  it("refuses without a key too: the mock is not an answer for a server with no recipient", async () => {
    const dispatch = await load({ CONTACT_TO: undefined, RESEND_API_KEY: undefined });
    expect((await dispatch(REQUEST)).outcome).toBe("not-configured");
  });
});

describe("dispatchContact · an invalid request", () => {
  it("is refused naming the field, before any provider call", async () => {
    const dispatch = await load();
    for (const [body, field] of [
      [{ ...REQUEST, message: "short" }, "message"],
      [{ ...REQUEST, email: "nope" }, "email"],
      [{ ...REQUEST, to: "a@b.test" }, "to"],
      ["send this", "body"],
      [null, "body"],
    ] as const) {
      const result = await dispatch(body);
      expect(result.outcome, field).toBe("invalid");
      expect(result.response.message, field).toBe(
        `The ${field} field is not valid. Nothing was sent.`,
      );
    }
    expect(provider.calls).toEqual([]);
  });

  // Security L1 of batch b-20's review: an unknown key is named in the answer and the log line, and
  // a key holding a line break forged a log line. Only a plain identifier is named.
  it("names an unknown key only when it is a plain identifier, otherwise `body`", async () => {
    const dispatch = await load();
    const forged = "x\n[contact] req-9 sent 1ms";
    for (const [key, field] of [
      [forged, "body"],
      ["x\ry", "body"],
      ["déjà", "body"],
      ["a".repeat(41), "body"],
      ["has space", "body"],
      ["extra_field1", "extra_field1"],
    ] as const) {
      const result = await dispatch({ ...REQUEST, [key]: "x" });
      expect(result.response.message, JSON.stringify(key)).toBe(
        `The ${field} field is not valid. Nothing was sent.`,
      );
    }
    expect(logged.join("\n")).not.toContain("req-9");
    expect(logged.every((line) => !line.includes("\r"))).toBe(true);
  });

  it("answers within the response schema every time", async () => {
    const dispatch = await load();
    const result = await dispatch({ ...REQUEST, message: "x".repeat(5000) });
    expect(ContactResponseSchema.safeParse(result.response).success).toBe(true);
  });
});
