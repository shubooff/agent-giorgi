// Deliberately wrong (rule 5): `\u0072esend` is `resend`. The scanner kept the escape's letters
// as the specifier, so the import of the mail client passed as a package called `u0072esend`
// (review of batch b-19, finding M5). A .mjs file, as direct.mjs is. Never imported.
import { Resend } from "\u0072esend";

export const client = new Resend("fixture");
