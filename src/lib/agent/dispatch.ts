import "server-only";
import { Resend } from "resend";
import * as z from "zod";
import { env } from "@/env";
import {
  type ContactRequest,
  ContactRequestSchema,
  type ContactResponse,
  ContactResponseSchema,
  type DraftIntent,
} from "@/lib/schema";
import { logInfo } from "./log";

// S-5 · the one function that can send anything (spec 04 section 8, D-006, D-018, rule 5), and
// `src/app/api/contact/route.ts` is its one caller. Ported from `archive/a-agent-runtime`.
//
// Everything a visitor could want to change about where a message goes is absent by construction:
// there is no recipient parameter, and `ContactRequestSchema` has no field for one, so a body
// carrying `to` is refused by strictness rather than by a check. The recipient is `env.CONTACT_TO`
// and nothing else; the sender is Resend's test sender, because no domain is verified for launch
// (D-015): `onboarding@resend.dev` delivers only to the account owner's own address, and the only
// recipient here is the owner.
//
// The Resend client is built with its base URL pinned (D-066), as `liveModel()` pins the model's
// (D-065): built without one it reads `RESEND_BASE_URL` from `process.env` and sends the key there.
// The user agent is pinned for the same reason: the client would otherwise read it from the
// environment too (`resend` 6.41.0, `dist/index.mjs`, read 2026-12-05). The one variable it still
// reads, `RESEND_DEBUG`, cannot be passed in (its `debug` is private and read-only), so the sender
// refuses to build a client while it is set (security L3 of the review of batch b-20).

const TEST_SENDER = "onboarding@resend.dev";
const RESEND_BASE_URL = "https://api.resend.com";
const USER_AGENT = "agent-giorgi-contact";
// A send that has not answered in this long is a provider failure, not a hung function.
const SEND_TIMEOUT_MS = 10_000;

const SUBJECT_OF: Readonly<Record<DraftIntent, string>> = {
  role: "about a role",
  project: "about a project",
  question: "with a question",
  other: "about something else",
};

/** Which answer the route gives: its HTTP status follows from it (spec 04 section 8). */
export type DispatchOutcome = "sent" | "mocked" | "invalid" | "not-configured" | "provider";

export type DispatchResult = {
  readonly outcome: DispatchOutcome;
  readonly response: ContactResponse;
};

const MESSAGES = {
  sent: "The message was sent to Giorgi.",
  mockedOff:
    "Mock: no message was sent, because sending is switched off on this server. The form and the server's checks ran for real.",
  mockedNoKey:
    "Mock: no message was sent, because this server has no mail provider key. The form and the server's checks ran for real.",
  notConfigured: "Contact is not configured on this server, so nothing was sent.",
  refused: "The mail provider refused the message. Nothing was sent.",
  unconfirmed: "The mail provider did not confirm the message, so it may not have been sent.",
} as const;

function result(outcome: DispatchOutcome, state: ContactResponse["state"], message: string) {
  return { outcome, response: ContactResponseSchema.parse({ state, message }) };
}

// A key the answer and the log line may name (security L1 of the review of batch b-20). An unknown
// key is the visitor's text: one holding a line break forged a log line. Anything else is `body`.
const FIELD_NAME = /^[A-Za-z0-9_]{1,40}$/;

/** The field a failed parse names: the path of its first issue, or the first unknown key. */
export function fieldOf(error: z.ZodError): string {
  const issue = error.issues[0];
  if (issue === undefined) return "body";
  const keys = "keys" in issue ? issue.keys : [];
  const segments = issue.path.length > 0 ? issue.path.map(String) : keys.slice(0, 1);
  if (segments.length === 0 || !segments.every((segment) => FIELD_NAME.test(segment))) {
    return "body";
  }
  return segments.join(".").slice(0, 40);
}

// The recipient and the key, or why there is none. `CONTACT_TO` is validated as an address where
// it is parsed (src/env.ts) and again here, where it is used (finding L5): a value that is absent,
// not an address, or that makes the server table fail to parse is "not configured", answered with
// a line that names neither the value nor the parse error, and logged without either.
// `send` is `CONTACT_SEND` (D-067): while it is not `on`, the key is never used.
type Config =
  | {
      readonly ok: true;
      readonly to: string;
      readonly key: string | undefined;
      readonly send: boolean;
    }
  | { readonly ok: false; readonly note: string };

function contactConfig(): Config {
  let to: string | undefined;
  let key: string | undefined;
  let send: boolean;
  let debug: boolean;
  try {
    to = env.CONTACT_TO;
    key = env.RESEND_API_KEY;
    send = env.CONTACT_SEND === "on";
    debug = env.RESEND_DEBUG !== undefined;
  } catch {
    return { ok: false, note: "the server environment does not parse" };
  }
  // `resend` reads RESEND_DEBUG when the client is built and then logs whole provider errors
  // (security L3); no client is built while it is set, whatever its value.
  if (debug) return { ok: false, note: "RESEND_DEBUG is set" };
  if (to === undefined) return { ok: false, note: "CONTACT_TO is not set" };
  if (!z.email().safeParse(to).success) return { ok: false, note: "CONTACT_TO is not an address" };
  return { ok: true, to, key, send };
}

/**
 * The message as the owner reads it: plain text, the visitor's address in Reply-To only.
 *
 * Everything the visitor typed sits between two marked lines that carry the request id, which the
 * visitor never sees, so a message cannot close the block early and add lines that read as this
 * site's (security L2 of the review of batch b-20). The lines above the block are this site's own
 * and say that the text and the Reply-To address are the visitor's and unverified. The name cannot
 * hold a line break (`ContactRequestSchema`), so it stays on its own line.
 */
function bodyOf(request: ContactRequest, requestId: string): string {
  const lines = [
    "A visitor sent this from the contact card of the portfolio site.",
    "Everything between the two marked lines is the visitor's own text, unverified.",
    "Replying goes to the address the visitor typed (Reply-To), which is not verified either.",
  ];
  if (request.intent !== null) lines.push(`Intent: ${SUBJECT_OF[request.intent]}`);
  lines.push(
    "",
    `----- the visitor's text, ${requestId} -----`,
    `Name: ${request.name}`,
    "",
    request.message,
    `----- end of the visitor's text, ${requestId} -----`,
  );
  return lines.join("\n");
}

// A provider's error name and status are logged when they have the shape Resend documents; its
// message never is (security L2 of the review of batch b-19): it can quote the recipient.
const PROVIDER_NAME = /^[a-z_]{1,64}$/;

function providerNote(error: { readonly name?: unknown; readonly statusCode?: unknown }): string {
  const name =
    typeof error.name === "string" && PROVIDER_NAME.test(error.name) ? error.name : "unnamed";
  const status = typeof error.statusCode === "number" ? ` status ${String(error.statusCode)}` : "";
  return `provider ${name}${status}`;
}

/**
 * Validate, then send to `env.CONTACT_TO` through Resend, or answer the labelled mock while
 * `CONTACT_SEND` is not `on` or there is no key.
 * Never throws. Logs the request id, the outcome and the duration, and never the message, the name
 * or the visitor's address.
 */
export async function dispatchContact(
  input: unknown,
  meta: { readonly requestId: string },
): Promise<DispatchResult> {
  const started = performance.now();
  const log = (outcome: DispatchOutcome, note?: string): void => {
    const ms = String(Math.round(performance.now() - started));
    logInfo(
      "contact",
      `${meta.requestId} ${outcome} ${ms}ms${note === undefined ? "" : ` (${note})`}`,
    );
  };

  const parsed = ContactRequestSchema.safeParse(input);
  if (!parsed.success) {
    const field = fieldOf(parsed.error);
    log("invalid", field);
    return result("invalid", "refused", `The ${field} field is not valid. Nothing was sent.`);
  }

  const config = contactConfig();
  if (!config.ok) {
    log("not-configured", config.note);
    return result("not-configured", "refused", MESSAGES.notConfigured);
  }
  // Sending is off until the owner has added the WAF rule and set CONTACT_SEND on (D-067); a key on
  // its own sends nothing.
  if (!config.send) {
    log("mocked", "CONTACT_SEND is not on");
    return result("mocked", "mocked", MESSAGES.mockedOff);
  }
  if (config.key === undefined) {
    log("mocked", "no provider key");
    return result("mocked", "mocked", MESSAGES.mockedNoKey);
  }

  const request = parsed.data;
  try {
    const client = new Resend(config.key, { baseUrl: RESEND_BASE_URL, userAgent: USER_AGENT });
    const sent = await client.emails.send(
      {
        from: TEST_SENDER,
        to: config.to,
        replyTo: request.email,
        subject: `Portfolio contact ${SUBJECT_OF[request.intent ?? "other"]}`,
        text: bodyOf(request, meta.requestId),
      },
      { signal: AbortSignal.timeout(SEND_TIMEOUT_MS) },
    );
    if (sent.error !== null) {
      log("provider", providerNote(sent.error));
      return result("provider", "refused", MESSAGES.refused);
    }
    // Neither data nor an error is no proof of a send (correctness 10 of the review of batch b-20):
    // only an answer that carries the message's id counts as sent.
    if (sent.data === null || typeof sent.data.id !== "string" || sent.data.id === "") {
      log("provider", "no data and no error");
      return result("provider", "refused", MESSAGES.unconfirmed);
    }
    log("sent");
    return result("sent", "sent", MESSAGES.sent);
  } catch {
    // The client answers a failed request with an `error` rather than throwing; anything thrown is
    // unexpected, and only that it happened is logged.
    log("provider", "the client threw");
    return result("provider", "refused", MESSAGES.refused);
  }
}
