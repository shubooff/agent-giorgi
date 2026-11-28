import { Resend } from "resend";
import { env } from "@/env";
import {
  ContactDraftSchema,
  ContactResultSchema,
  type ContactDraft,
  type ContactResult,
} from "@/lib/schema";
import { logError, logInfo } from "./log";

// A-5 · the one function that can send anything, and `src/app/api/contact/route.ts` is its one
// caller (D-006, D-018, rule 5). Everything a visitor could want to change about where a message
// goes is absent by construction: there is no recipient parameter, and `ContactDraftSchema` has no
// field for one, so a body carrying `to` is refused by strictness rather than by a check.
//
// Resend's test sender, because no domain is verified for launch (D-015). Without a verified domain
// `onboarding@resend.dev` may deliver only to the account owner's own address, and the only
// recipient here is the owner, so the restriction costs nothing.
const TEST_SENDER = "onboarding@resend.dev";
const SUBJECT = "A message from the agent portfolio site";

// The run id a trace would carry is not in the body (the body is the draft and nothing else,
// D-018), so the log line carries an id of this dispatch instead. It exists to tie a log line to
// one request, not to a run.
function dispatchId(): string {
  return crypto.randomUUID().slice(0, 8);
}

/**
 * The message as the owner reads it. The visitor's own address is in `Reply-To` and not in the
 * body, so replying is one click and the address is in one place (D-015).
 */
function body(draft: ContactDraft): string {
  const lines = [`From: ${draft.name}`, "", draft.message];
  if (draft.context !== undefined && draft.context !== "") {
    lines.push("", `Context: ${draft.context}`);
  }
  return lines.join("\n");
}

export async function dispatchContact(draft: unknown): Promise<ContactResult> {
  const id = dispatchId();
  const started = performance.now();
  const log = (state: string, note?: string): void => {
    // The message body and the visitor's address are never logged (architecture section 13). What
    // is logged is the outcome, how long it took, and which dispatch it was.
    logInfo(
      "contact",
      `${id} ${state} ${String(Math.round(performance.now() - started))}ms${
        note === undefined ? "" : ` ${note}`
      }`,
    );
  };

  const parsed = ContactDraftSchema.safeParse(draft);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue === undefined || issue.path.length === 0 ? "body" : issue.path.join(".");
    log("refused", `invalid ${field}`);
    return ContactResultSchema.parse({
      state: "refused",
      message: `The ${field} field is not valid: ${issue?.message ?? "unknown reason"}`,
    });
  }

  // The recipient, and the only place one comes from. Nothing in `draft` can change it.
  const to = env.CONTACT_TO;
  const key = env.RESEND_API_KEY;

  if (key === undefined) {
    log("mocked");
    return ContactResultSchema.parse({
      state: "mocked",
      message:
        "Mock: no message was sent, because this deployment has no mail provider key. The form and the server validation ran for real.",
    });
  }

  try {
    const sent = await new Resend(key).emails.send({
      from: TEST_SENDER,
      to,
      replyTo: parsed.data.email,
      subject: SUBJECT,
      text: body(parsed.data),
    });
    if (sent.error !== null) {
      // The provider's own text is logged, never shown: it can name the recipient, the key's
      // prefix or the request id (spec 04, section 8).
      log("refused", `provider ${sent.error.name}`);
      return ContactResultSchema.parse({
        state: "refused",
        message: "The mail provider refused the message. Nothing was sent.",
      });
    }
    log("sent");
    return ContactResultSchema.parse({ state: "sent", message: "The message was sent to Giorgi." });
  } catch (cause) {
    logError("contact", `${id} the provider threw`, cause);
    log("refused", "provider unreachable");
    return ContactResultSchema.parse({
      state: "refused",
      message: "The mail provider could not be reached. Nothing was sent.",
    });
  }
}
