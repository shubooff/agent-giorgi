import * as z from "zod";
import { ContactDraftSchema } from "./block";

// The two request bodies of the application, both strict (rule 13). They are the whole surface a
// browser can put into the server: a bounded prompt, and a contact draft with no recipient field.

// D-018: the entire body of POST /api/agent. No messages, no queryId, no approvals and no resume,
// so a client cannot put anything but a bounded string into the model. The cap mirrors
// config.model.maxPromptChars, which the config check holds at 300 or less (D-007, spec 01); the
// route asserts the two agree rather than trusting one of them.
export const AgentRequestSchema = z.strictObject({
  prompt: z.string().min(1).max(300),
});

// The body of POST /api/contact. It is ContactDraftSchema itself: the recipient is server
// configuration and there is no field for it, so a body carrying `to` is rejected by strictness
// rather than by a check that could be forgotten (spec 04, section 8).
export const ContactRequestSchema = ContactDraftSchema;

export const ContactResultSchema = z.strictObject({
  state: z.enum(["sent", "mocked", "refused"]),
  message: z.string().min(1),
});

export type AgentRequest = z.infer<typeof AgentRequestSchema>;
export type ContactRequest = z.infer<typeof ContactRequestSchema>;
export type ContactResult = z.infer<typeof ContactResultSchema>;
