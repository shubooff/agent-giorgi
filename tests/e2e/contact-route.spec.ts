import { expect, test } from "@playwright/test";

// A-5 against the real route on a local production build. What this can and cannot claim is spelled
// out in spec 04 section 8: BotID needs Vercel's request context and an OIDC token, and under
// `next start` it has neither, so `checkBotId()` throws and the handler **fails closed**. That is
// the behaviour asserted here, and it is the proof that the check runs before anything else — a
// request that reached validation or the sender would answer 400 or 200 instead.
//
// The handler's own validation and mock paths are asserted with the module mocked, in
// tests/unit/contact-route.test.ts. Nothing here sends mail.

const DRAFT = {
  name: "Dana Reed",
  email: "dana@example.com",
  message: "We are hiring a solutions architect and the harness work is why I am writing.",
};

test("the bot check runs first, and a build with no Vercel context fails closed", async ({
  request,
}) => {
  const response = await request.post("/api/contact", { data: DRAFT });
  expect(response.status()).toBe(503);
  const body = (await response.json()) as { error: string; message: string };
  expect(body.error).toBe("bot-check-unavailable");
  expect(body.message).toContain("nothing was sent");
});

test("a request naming another recipient gets no further than the bot check either", async ({
  request,
}) => {
  // Both halves hold: the check is first, so the body is never read; and if it were read, the
  // strict schema would refuse the extra field (tests/unit/contact-route.test.ts asserts that).
  const response = await request.post("/api/contact", {
    data: { ...DRAFT, to: "someone@else.test" },
  });
  expect(response.status()).toBe(503);
});

test("GET is not a route method here", async ({ request }) => {
  const response = await request.get("/api/contact");
  expect(response.status()).toBe(405);
});
