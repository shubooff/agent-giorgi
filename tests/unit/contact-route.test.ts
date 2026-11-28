import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ContactDraft } from "@/lib/schema";

// A-5's handler half. BotID is mocked, because what it does on a local production build is not
// something this project claims (spec 04, section 8): a build under `next start` has no Vercel
// request context, so the real call throws and the handler fails closed. Everything the handler
// itself decides is asserted here.

const DRAFT: ContactDraft = {
  name: "Dana Reed",
  email: "dana@example.com",
  message: "We are hiring a solutions architect and the harness work is why I am writing.",
};

const order: string[] = [];
const bot: { isBot: boolean; throws: boolean } = { isBot: false, throws: false };

vi.mock("botid/server", () => ({
  checkBotId: () => {
    order.push("checkBotId");
    if (bot.throws) throw new Error("VERCEL_OIDC_TOKEN is not set");
    return Promise.resolve({ isBot: bot.isBot, isHuman: !bot.isBot, bypassed: false });
  },
}));

vi.mock("@/lib/agent/dispatch", () => ({
  dispatchContact: (draft: unknown) => {
    order.push("dispatchContact");
    void draft;
    return Promise.resolve({ state: "mocked", message: "Mock: no message was sent." });
  },
}));

async function post(body: unknown, init: { raw?: string } = {}): Promise<Response> {
  const { POST } = await import("@/app/api/contact/route");
  return POST(
    new Request("https://tests.example.com/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: init.raw ?? JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  order.length = 0;
  bot.isBot = false;
  bot.throws = false;
  vi.resetModules();
});

describe("POST /api/contact · BotID", () => {
  it("calls checkBotId before anything else", async () => {
    await post(DRAFT);
    expect(order[0]).toBe("checkBotId");
  });

  it("answers 403 for a bot and never reaches the sender", async () => {
    bot.isBot = true;
    const response = await post(DRAFT);
    expect(response.status).toBe(403);
    expect(order).toEqual(["checkBotId"]);
  });

  it("fails closed with a 503 when the check itself cannot run", async () => {
    bot.throws = true;
    const response = await post(DRAFT);
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: "bot-check-unavailable" });
    expect(order).toEqual(["checkBotId"]);
  });
});

describe("POST /api/contact · the body", () => {
  it("refuses a request that names another recipient", async () => {
    const response = await post({ ...DRAFT, to: "someone@else.test" });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ state: "refused" });
    expect(order).toEqual(["checkBotId"]);
  });

  it("refuses an oversized message", async () => {
    const response = await post({ ...DRAFT, message: "x".repeat(1201) });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ field: "message" });
  });

  it("refuses a message that is too short to be one", async () => {
    expect((await post({ ...DRAFT, message: "hi" })).status).toBe(400);
  });

  it("refuses an address that is not one", async () => {
    const response = await post({ ...DRAFT, email: "not-an-address" });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ field: "email" });
  });

  it("refuses a body that is not JSON", async () => {
    const response = await post(undefined, { raw: "{" });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "bad-json" });
  });
});

describe("POST /api/contact · the result", () => {
  it("answers 200 and says it is a mock when there is no provider key", async () => {
    const response = await post(DRAFT);
    expect(response.status).toBe(200);
    const json = (await response.json()) as { state: string; message: string };
    expect(json.state).toBe("mocked");
    expect(json.message.toLowerCase()).toContain("mock");
    expect(order).toEqual(["checkBotId", "dispatchContact"]);
  });

  it("answers 502 when the sender refuses", async () => {
    vi.doMock("@/lib/agent/dispatch", () => ({
      dispatchContact: () =>
        Promise.resolve({ state: "refused", message: "The mail provider refused the message." }),
    }));
    vi.resetModules();
    expect((await post(DRAFT)).status).toBe(502);
  });

  it("answers 200 when a message was sent", async () => {
    vi.doMock("@/lib/agent/dispatch", () => ({
      dispatchContact: () => Promise.resolve({ state: "sent", message: "The message was sent." }),
    }));
    vi.resetModules();
    expect((await post(DRAFT)).status).toBe(200);
  });
});
