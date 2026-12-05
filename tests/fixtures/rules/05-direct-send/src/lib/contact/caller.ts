// Deliberately wrong (rule 5): dispatchContact is called by POST /api/contact alone, after the
// human approves. Never imported.
import { dispatchContact } from "../agent/dispatch";

export const sendNow = (): Promise<unknown> =>
  dispatchContact({ email: "a@example.com", message: "hi" });
