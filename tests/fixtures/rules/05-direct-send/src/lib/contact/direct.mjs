// Deliberately wrong (rule 5): a second module holding the mail client is a second way to send.
// A .mjs file, because the client is not installed and the type check would refuse the import.
// Never imported.
import { Resend } from "resend";

export const client = new Resend("fixture");
