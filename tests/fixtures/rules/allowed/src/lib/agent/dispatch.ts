// Allowed: the one file that may import the mail provider (rule 5), with the recipient read from
// the environment and the visitor's own address in `Reply-To` — which is what D-015 asks for and
// what the rule's recipient clause must not fire on.
import { Resend } from "resend";

const RECIPIENT = "owner@example.test";

export async function dispatchContact(draft: { email: string; message: string }): Promise<string> {
  const to = RECIPIENT;
  await new Resend("a-key").emails.send({
    from: "onboarding@resend.dev",
    to,
    replyTo: draft.email,
    subject: "A message from the agent portfolio site",
    text: draft.message,
  });
  return "sent";
}
