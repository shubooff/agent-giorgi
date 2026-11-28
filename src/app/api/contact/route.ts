import { checkBotId } from "botid/server";
import { dispatchContact } from "@/lib/agent/dispatch";
import { logError } from "@/lib/agent/log";
import { ContactRequestSchema } from "@/lib/schema";

// A-5 · POST /api/contact (spec 04 section 8, spec 06 section 4). The only path in the whole system
// that can send anything, on the replay path and the live path alike (D-018) — which is the point
// of draft-then-approve: one endpoint to protect rather than two.
//
// Four layers, cheapest first: BotID Basic here, the owner's one WAF rate-limit rule at the edge
// (P-9, not in code), strict Zod with length caps, and a recipient that is server configuration.
//
// The route must also be listed in `initBotId({ protect: [...] })` in `instrumentation-client.ts`,
// and that registration is load-bearing: a route missing from the list makes `checkBotId()` fail.
// tests/unit/botid-registration.test.ts asserts every route that calls `checkBotId()` is in it.

export const runtime = "nodejs";

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request): Promise<Response> {
  // First, before the body is read and before anything expensive (D-014).
  //
  // BotID needs Vercel's request context and an OIDC token. In development mode it answers
  // not-a-bot; on a **local production build** — `next start`, which is what `pnpm test:e2e` runs —
  // it throws `VERCEL_OIDC_TOKEN is not set`. That is a check that could not run, so this fails
  // closed with a 503 rather than guessing: a carve-out for "not on Vercel" would be a way to turn
  // the only bot protection off (spec 06 section 4). Tests that need the handler's own logic mock
  // the module.
  let isBot: boolean;
  try {
    ({ isBot } = await checkBotId());
  } catch (cause) {
    logError("api/contact", "the bot check could not run", cause);
    return json(
      {
        error: "bot-check-unavailable",
        message: "The bot check could not run, so nothing was sent.",
      },
      503,
    );
  }
  if (isBot) return json({ error: "bot", message: "Access denied." }, 403);

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json({ error: "bad-json", message: "The body is not JSON." }, 400);
  }

  // Strict, so a body carrying `to` — or anything else that is not a draft field — is refused here
  // rather than reaching the sender (rule 13, spec 04 section 8).
  const parsed = ContactRequestSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue === undefined || issue.path.length === 0 ? "body" : issue.path.join(".");
    return json(
      {
        state: "refused",
        error: "bad-request",
        field,
        message: issue?.message ?? "The body is not a contact draft.",
      },
      400,
    );
  }

  const result = await dispatchContact(parsed.data);
  // 200 for sent and mocked, 502 for a provider refusal. A validation refusal cannot reach here:
  // the body already parsed against the same schema `dispatchContact` re-parses.
  return json(result, result.state === "refused" ? 502 : 200);
}
