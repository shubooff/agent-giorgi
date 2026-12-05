import * as z from "zod";
import { MAX_PROMPT_CHARS } from "./config";
import { DraftIntentSchema } from "./shared";

// The whole body of POST /api/agent (D-018). An empty or whitespace-only prompt is the gate's to
// refuse, so the run can say what it was given (spec 04 §7.2).
export const AgentRequestSchema = z.strictObject({
  prompt: z.string().max(MAX_PROMPT_CHARS),
});

export const AgentRefusalSchema = z.strictObject({
  error: z.enum(["live-off", "bad-json", "bad-request", "resting", "rate-limited"]),
  field: z.string().max(40).optional(),
  message: z.string().min(1).max(200),
});

// The longest each visitor field may be (spec 01 section 1.8, spec 06 section 4). POST /api/contact
// sizes its body cap from them (src/lib/agent/contact-guard.ts), so a cap and a schema cannot drift.
export const CONTACT_NAME_MAX = 80;
export const CONTACT_EMAIL_MAX = 160;
export const CONTACT_MESSAGE_MAX = 1200;

// The draft as proposed: what draft_contact returns and approval-request carries. The visitor
// fields may all be empty, because nobody has typed them yet; the address is therefore not
// validated as one here. POST /api/contact accepts only ContactRequestSchema.
export const ContactDraftSchema = z.strictObject({
  intent: DraftIntentSchema,
  name: z.string().max(CONTACT_NAME_MAX),
  email: z.string().max(CONTACT_EMAIL_MAX),
  message: z.string().max(CONTACT_MESSAGE_MAX),
});

// Characters a visitor field may not hold (security L2 of the review of batch b-20), checked on
// the text as sent, before trimming. The name is one line: no control character (`\p{Cc}`: line
// breaks, tabs, bells) and no format character (`\p{Cf}`: bidirectional overrides and isolates,
// zero-width characters, the byte-order mark), so it cannot forge a line of the mail's body or
// reorder what the owner reads. The message keeps its line breaks and tabs, and refuses format
// characters only. A zero-width joiner inside an emoji sequence is refused with them: the cost is
// a rephrase.
const NO_CONTROL_OR_FORMAT = /^[^\p{Cc}\p{Cf}]*$/u;
const NO_FORMAT = /^\P{Cf}*$/u;

// The form as the human sent it: the whole body of POST /api/contact. There is no recipient
// field: the recipient is server configuration only (D-006, rule 5), and strictness rejects a `to`.
export const ContactRequestSchema = z.strictObject({
  name: z.string().regex(NO_CONTROL_OR_FORMAT).trim().min(1).max(CONTACT_NAME_MAX),
  email: z.email().max(CONTACT_EMAIL_MAX),
  message: z.string().regex(NO_FORMAT).trim().min(10).max(CONTACT_MESSAGE_MAX),
  intent: DraftIntentSchema.nullable(),
});

export const ContactResponseSchema = z.strictObject({
  state: z.enum(["sent", "mocked", "refused"]),
  message: z.string().min(1).max(200),
});

export type AgentRequest = z.infer<typeof AgentRequestSchema>;
export type AgentRefusal = z.infer<typeof AgentRefusalSchema>;
export type ContactDraft = z.infer<typeof ContactDraftSchema>;
export type ContactRequest = z.infer<typeof ContactRequestSchema>;
export type ContactResponse = z.infer<typeof ContactResponseSchema>;
