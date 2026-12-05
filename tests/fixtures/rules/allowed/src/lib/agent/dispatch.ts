// Allowed (rule 5): the one sender holds the mail client (in any import form), the recipient is a
// constant of the server, and the visitor's address goes to replyTo only.
const CONTACT_TO = "owner@example.com";

type Draft = { readonly replyTo: string; readonly message: string };
type Mail = { readonly to: string; readonly replyTo: string; readonly text: string };
type Client = { readonly emails: { readonly send: (mail: Mail) => Promise<unknown> } };

export async function dispatchContact(draft: Draft): Promise<void> {
  const { Resend } = require("resend") as { readonly Resend: new (key: string) => Client };
  await new Resend("fixture").emails.send({
    to: CONTACT_TO,
    replyTo: draft.replyTo,
    text: draft.message,
  });
}
