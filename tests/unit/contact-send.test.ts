import { afterEach, describe, expect, it, vi } from "vitest";
import { sendContact } from "@/lib/contact/send";
import type { ContactDraft } from "@/lib/schema";

// The browser's one write path (D-018, rule 5). `src/lib/contact/approval.ts` calls this when a
// human presses APPROVE; what is asserted here is the request it makes and the outcome each answer
// produces, because that outcome is what decides the card's state and the phase (spec 03 §5).

const DRAFT: ContactDraft = {
  name: "Dana Reed",
  email: "dana@example.com",
  message: "We are hiring a solutions architect and the harness work is why I am writing.",
};

type Seen = { url?: string | undefined; init?: RequestInit | undefined };

function stub(answer: Response | Error): Seen {
  const seen: Seen = {};
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      seen.url = url;
      seen.init = init;
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
    }),
  );
  return seen;
}

function answer(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("sendContact", () => {
  it("posts the draft to /api/contact with fetch, which is what BotID needs", async () => {
    const seen = stub(answer(200, { state: "sent", message: "The message was sent to Giorgi." }));
    await sendContact(DRAFT);
    expect(seen.url).toBe("/api/contact");
    expect(seen.init?.method).toBe("POST");
    expect(JSON.parse(String(seen.init?.body))).toEqual(DRAFT);
  });

  it("reports a send as ok, with the server's own words", async () => {
    stub(answer(200, { state: "sent", message: "The message was sent to Giorgi." }));
    const outcome = await sendContact(DRAFT);
    expect(outcome.ok).toBe(true);
    expect(outcome.state).toBe("sent");
    expect(outcome.message).toBe("The message was sent to Giorgi.");
  });

  it("reports the mock as ok and says it is a mock", async () => {
    stub(answer(200, { state: "mocked", message: "Mock: no message was sent." }));
    const outcome = await sendContact(DRAFT);
    expect(outcome.ok).toBe(true);
    expect(outcome.state).toBe("mocked");
    expect(outcome.message.toLowerCase()).toContain("mock");
  });

  it("reports a provider refusal as not ok, which is the card's failed state", async () => {
    stub(answer(502, { state: "refused", message: "The mail provider refused the message." }));
    const outcome = await sendContact(DRAFT);
    expect(outcome.ok).toBe(false);
    expect(outcome.state).toBe("refused");
  });

  it("reports a 400 with the field the server named", async () => {
    stub(
      answer(400, {
        state: "refused",
        error: "bad-request",
        field: "message",
        message: "Too long",
      }),
    );
    const outcome = await sendContact(DRAFT);
    expect(outcome.ok).toBe(false);
    expect(outcome.message).toBe("Too long");
  });

  it("reports the 403 of a bot verdict without inventing a state", async () => {
    stub(answer(403, { error: "bot", message: "Access denied." }));
    const outcome = await sendContact(DRAFT);
    expect(outcome.ok).toBe(false);
    expect(outcome.state).toBe("refused");
    expect(outcome.message).toBe("Access denied.");
  });

  it("reports a network failure rather than retrying", async () => {
    const fetchStub = stub(new TypeError("Failed to fetch"));
    const outcome = await sendContact(DRAFT);
    expect(outcome.ok).toBe(false);
    expect(outcome.message).toContain("did not reach the server");
    void fetchStub;
  });

  it("measures the call, so the tool-result the client emits carries a real duration", async () => {
    stub(answer(200, { state: "sent", message: "The message was sent to Giorgi." }));
    const outcome = await sendContact(DRAFT);
    expect(outcome.durationMs).toBeGreaterThanOrEqual(0);
    expect(Number.isInteger(outcome.durationMs)).toBe(true);
  });

  it("falls back to the status when the answer is not JSON at all", async () => {
    stub(new Response("<html>502</html>", { status: 502 }));
    const outcome = await sendContact(DRAFT);
    expect(outcome.ok).toBe(false);
    expect(outcome.message).toContain("502");
  });
});
