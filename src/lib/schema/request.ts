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

// The draft as proposed: what draft_contact returns and approval-request carries. The visitor
// fields may all be empty, because nobody has typed them yet; the address is therefore not
// validated as one here. POST /api/contact accepts only ContactRequestSchema.
export const ContactDraftSchema = z.strictObject({
  intent: DraftIntentSchema,
  name: z.string().max(80),
  email: z.string().max(160),
  message: z.string().max(1200),
});

// The form as the human sent it: the whole body of POST /api/contact. There is no recipient
// field: the recipient is server configuration only (D-006, rule 5), and strictness rejects a `to`.
export const ContactRequestSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  email: z.email().max(160),
  message: z.string().trim().min(10).max(1200),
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
