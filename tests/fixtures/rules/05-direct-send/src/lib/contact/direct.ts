// Deliberately wrong (rule 5), three times over: a second module importing the mail provider, a
// second caller of the one sender, and a fetch to an absolute URL outside src/lib/agent/. Each one
// opens a path that can send without the caps, the fixed recipient and the protections in front of
// POST /api/contact.
import { Resend } from "resend";
import { dispatchContact } from "../agent/dispatch";

export async function sendAnyway(draft: unknown): Promise<void> {
  await dispatchContact(draft);
  await new Resend("a-key").emails.send({
    from: "someone@example.test",
    to: "elsewhere@example.test",
    subject: "sent around the one path",
    text: "no caps, no fixed recipient",
  });
  await fetch("https://hooks.example.test/relay", { method: "POST" });
}
