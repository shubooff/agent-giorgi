// Allowed (rule 5): the contact route is dispatchContact's one caller.
import { dispatchContact } from "../../../lib/agent/dispatch";

export async function POST(): Promise<Response> {
  await dispatchContact({ replyTo: "visitor@example.com", message: "hello" });
  return new Response(null, { status: 204 });
}
