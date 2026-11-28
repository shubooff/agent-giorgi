import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContactDraftSchema, type ContactDraft } from "@/lib/schema";

// A-5, spec 04 section 8. The claims that only this function can make: a request cannot choose a
// recipient, an oversized message is refused, and without a provider key the result is a labelled
// mock and never `sent`.

const DRAFT: ContactDraft = {
  name: "Dana Reed",
  email: "dana@example.com",
  message: "We are hiring a solutions architect and the harness work is why I am writing.",
  context: "Contact Giorgi",
};

type SendCall = { from: string; to: string | string[]; replyTo?: string | string[]; text?: string };

const sent: {
  calls: SendCall[];
  error: { name: string; message: string } | null;
  throws: boolean;
} = { calls: [], error: null, throws: false };

vi.mock("resend", () => ({
  Resend: class {
    readonly emails = {
      send: (payload: SendCall) => {
        sent.calls.push(payload);
        if (sent.throws) throw new Error("socket hang up");
        return Promise.resolve(
          sent.error === null
            ? { data: { id: "email-1" }, error: null }
            : { data: null, error: sent.error },
        );
      },
    };
  },
}));

async function load(): Promise<(draft: unknown) => Promise<{ state: string; message: string }>> {
  vi.resetModules();
  const loaded = await import("@/lib/agent/dispatch");
  return loaded.dispatchContact;
}

beforeEach(() => {
  sent.calls = [];
  sent.error = null;
  sent.throws = false;
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("ContactDraftSchema · the caps and the recipient", () => {
  it("rejects a body that names a recipient", () => {
    expect(ContactDraftSchema.safeParse({ ...DRAFT, to: "someone@else.test" }).success).toBe(false);
  });

  it("rejects a body that names a different recipient field", () => {
    for (const field of ["recipient", "cc", "bcc", "replyTo"]) {
      expect(ContactDraftSchema.safeParse({ ...DRAFT, [field]: "a@b.test" }).success).toBe(false);
    }
  });

  it("rejects a message over 1200 characters and one under 10", () => {
    expect(ContactDraftSchema.safeParse({ ...DRAFT, message: "x".repeat(1201) }).success).toBe(
      false,
    );
    expect(ContactDraftSchema.safeParse({ ...DRAFT, message: "too short" }).success).toBe(false);
  });

  it("rejects an address over 160 characters and one that is not an address", () => {
    expect(
      ContactDraftSchema.safeParse({ ...DRAFT, email: `${"x".repeat(160)}@example.com` }).success,
    ).toBe(false);
    expect(ContactDraftSchema.safeParse({ ...DRAFT, email: "not-an-address" }).success).toBe(false);
  });
});

describe("dispatchContact · without a provider key", () => {
  it("returns a mock that says plainly that nothing was sent", async () => {
    const dispatchContact = await load();
    const result = await dispatchContact(DRAFT);
    expect(result.state).toBe("mocked");
    expect(result.message.toLowerCase()).toContain("mock");
    expect(result.message.toLowerCase()).toContain("no message was sent");
    expect(sent.calls).toEqual([]);
  });

  it("never reads `sent` without a key", async () => {
    const dispatchContact = await load();
    expect((await dispatchContact(DRAFT)).state).not.toBe("sent");
  });
});

describe("dispatchContact · with a provider key", () => {
  beforeEach(() => {
    vi.stubEnv("RESEND_API_KEY", "a-test-key");
  });

  it("sends to env.CONTACT_TO and to nothing else", async () => {
    vi.stubEnv("CONTACT_TO", "owner@example.test");
    const dispatchContact = await load();
    const result = await dispatchContact(DRAFT);
    expect(result.state).toBe("sent");
    expect(sent.calls).toHaveLength(1);
    expect(sent.calls[0]?.to).toBe("owner@example.test");
  });

  it("follows the configured recipient when it changes", async () => {
    vi.stubEnv("CONTACT_TO", "someone-else@example.test");
    const dispatchContact = await load();
    await dispatchContact(DRAFT);
    expect(sent.calls[0]?.to).toBe("someone-else@example.test");
  });

  it("puts the visitor's address in Reply-To and the sender stays the test sender (D-015)", async () => {
    const dispatchContact = await load();
    await dispatchContact(DRAFT);
    expect(sent.calls[0]?.replyTo).toBe(DRAFT.email);
    expect(sent.calls[0]?.from).toBe("onboarding@resend.dev");
  });

  it("carries the message and the context in the body", async () => {
    const dispatchContact = await load();
    await dispatchContact(DRAFT);
    expect(sent.calls[0]?.text).toContain(DRAFT.message);
    expect(sent.calls[0]?.text).toContain("Contact Giorgi");
  });

  it("refuses with a short message when the provider errors, and shows none of its text", async () => {
    sent.error = { name: "validation_error", message: "domain example.test is not verified" };
    const dispatchContact = await load();
    const result = await dispatchContact(DRAFT);
    expect(result.state).toBe("refused");
    expect(result.message).not.toContain("example.test");
    expect(result.message).toContain("Nothing was sent");
  });

  it("refuses when the provider cannot be reached", async () => {
    sent.throws = true;
    const dispatchContact = await load();
    expect((await dispatchContact(DRAFT)).state).toBe("refused");
  });
});

describe("dispatchContact · an invalid draft", () => {
  it("is refused with the field name, before any provider call", async () => {
    vi.stubEnv("RESEND_API_KEY", "a-test-key");
    const dispatchContact = await load();
    const result = await dispatchContact({ ...DRAFT, message: "short" });
    expect(result.state).toBe("refused");
    expect(result.message).toContain("message");
    expect(sent.calls).toEqual([]);
  });

  it("is refused for a body that is not an object at all", async () => {
    const dispatchContact = await load();
    expect((await dispatchContact("send this")).state).toBe("refused");
  });
});
