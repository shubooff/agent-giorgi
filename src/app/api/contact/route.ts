import { checkBotId } from "botid/server";
import { env, isLocalDevelopment } from "@/env";
import {
  BOT_CHECK_TIMEOUT_MS,
  botVerdict,
  checkContactRequest,
  CONTACT_BODY_MAX_BYTES,
  withDeadline,
} from "@/lib/agent/contact-guard";
import { type DispatchOutcome, dispatchContact, fieldOf } from "@/lib/agent/dispatch";
import { logError, logInfo } from "@/lib/agent/log";
import { readCappedBody } from "@/lib/agent/request-guard";
import { methodNotAllowed, NO_STORE_HEADERS } from "@/lib/agent/route-headers";
import { ContactRequestSchema, type ContactResponse, ContactResponseSchema } from "@/lib/schema";

// S-5 · POST /api/contact (spec 04 section 8, spec 06 section 4, D-066), ported from
// `archive/a-agent-runtime`. The only path in the whole system that can send anything, on the
// replay path and the live path alike (D-018), and the only caller of `dispatchContact()` (rule 5).
// It is public on every deployment, unlike `/api/agent`.
//
// The layers, in order: BotID Basic, before anything of the request is read (D-014); the owner's
// one WAF rate-limit rule at the edge (spec 06 section 4, W-8; not in code); a same-origin JSON
// request with a capped body (D-066); strict Zod with length caps; and a recipient that is server
// configuration. Every answer is a `ContactResponse` the draft card can read, with `no-store` and
// `nosniff`; the status says which kind of refusal it is.
//
// The route must also be listed in `initBotId({ protect: [...] })` in `src/instrumentation-client.ts`.
// That registration is load-bearing: a route missing from it makes `checkBotId()` report a bot.
// tests/unit/botid-registration.test.ts asserts the pair.

export const runtime = "nodejs";

const COMMON = NO_STORE_HEADERS;

function answer(body: ContactResponse, status: number): Response {
  return new Response(JSON.stringify(ContactResponseSchema.parse(body)), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...COMMON },
  });
}

function refuse(message: string, status: number): Response {
  return answer({ state: "refused", message }, status);
}

const STATUS_OF: Readonly<Record<DispatchOutcome, number>> = {
  sent: 200,
  mocked: 200,
  invalid: 400,
  provider: 502,
  "not-configured": 503,
};

const BOT_CHECK_DOWN = "The bot check could not run, so nothing was sent.";
const NOT_CONFIGURED = "Contact is not configured on this server, so nothing was sent.";
const WRONG_PAGE = "Contact is sent from this site's own page only. Nothing was sent.";

export async function POST(request: Request): Promise<Response> {
  const requestId = crypto.randomUUID().slice(0, 8);

  // BotID answers human under `next dev` and checks for real everywhere else; it is told which by
  // this server's own guard, so the bypass holds only on a known-local development server and fails
  // closed elsewhere (D-065, D-066). A server table that does not parse is "not configured".
  let local: boolean;
  let botIdOverridden: boolean;
  try {
    local = isLocalDevelopment(env);
    botIdOverridden = env.OVERRIDE_BOTID_SERVER_URL !== undefined;
  } catch {
    logInfo("api/contact", `${requestId} not-configured (the server environment does not parse)`);
    return refuse(NOT_CONFIGURED, 503);
  }
  if (botIdOverridden) {
    // `botid/server` would send the OIDC token to that URL instead of Vercel's (D-066).
    logInfo("api/contact", `${requestId} bot check refused: OVERRIDE_BOTID_SERVER_URL is set`);
    return refuse(BOT_CHECK_DOWN, 503);
  }

  // First of the request's checks, before its headers or body are read (D-014). Off Vercel, a
  // production server (`next start`, what `pnpm test:e2e` runs) has no request context and no OIDC
  // token, and the check throws: that is a check that could not run, so this fails closed rather
  // than guessing (spec 06 section 4).
  //
  // The verdict counts as human only when `isBot` is `false` and `isHuman` is `true`, both booleans:
  // `botid` does not check the status of Vercel's reply, so an error body reads as `{ isHuman:
  // true }` with no `isBot`, and that is a check that could not run, not a human (security M1).
  let verdict: ReturnType<typeof botVerdict>;
  try {
    // A check that has not answered within its deadline could not run either (correctness 8).
    verdict = botVerdict(
      await withDeadline(
        checkBotId({ developmentOptions: { isDevelopment: local } }),
        BOT_CHECK_TIMEOUT_MS,
      ),
    );
  } catch (cause) {
    logError("api/contact", `${requestId} the bot check could not run`, cause);
    return refuse(BOT_CHECK_DOWN, 503);
  }
  if (verdict === "bot") {
    logInfo("api/contact", `${requestId} refused: a bot`);
    return refuse("Access denied. Nothing was sent.", 403);
  }
  if (verdict !== "human") {
    logInfo("api/contact", `${requestId} the bot check could not run (no usable verdict)`);
    return refuse(BOT_CHECK_DOWN, 503);
  }

  const refused = checkContactRequest(request);
  if (refused !== null) {
    logInfo("api/contact", `${requestId} refused: the request's ${refused.field} is not allowed`);
    await request.body?.cancel().catch(() => {});
    return refuse(
      refused.field === "content-type"
        ? "The body must be application/json. Nothing was sent."
        : WRONG_PAGE,
      refused.status,
    );
  }

  const body = await readCappedBody(request, CONTACT_BODY_MAX_BYTES);
  if (!body.ok) {
    logInfo("api/contact", `${requestId} refused: the body is over the cap`);
    return refuse("The body is larger than any contact message can be. Nothing was sent.", 413);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(body.text);
  } catch {
    logInfo("api/contact", `${requestId} refused: the body is not JSON`);
    return refuse("The body is not JSON. Nothing was sent.", 400);
  }
  // Strict, so a body carrying `to`, or anything else that is not a form field, is refused here
  // and never reaches the sender (spec 04 section 8). The sender parses it again.
  const parsed = ContactRequestSchema.safeParse(raw);
  if (!parsed.success) {
    const field = fieldOf(parsed.error);
    logInfo("api/contact", `${requestId} invalid (${field})`);
    return refuse(`The ${field} field is not valid. Nothing was sent.`, 400);
  }

  const result = await dispatchContact(parsed.data, { requestId });
  return answer(result.response, STATUS_OF[result.outcome]);
}

// Every method but POST answers 405 with `Allow: POST`, `no-store` and `nosniff`, and no body
// (spec 04 section 8, #263): Next.js's own answers to a method not exported here carry neither
// header. None of them reaches BotID, the request or the sender.
export {
  methodNotAllowed as GET,
  methodNotAllowed as HEAD,
  methodNotAllowed as PUT,
  methodNotAllowed as DELETE,
  methodNotAllowed as PATCH,
  methodNotAllowed as OPTIONS,
};
