// Allowed: the one caller of the one sender (rule 5).
import { dispatchContact } from "../../../lib/agent/dispatch";

export async function POST(request: Request): Promise<Response> {
  const body = (await request.json()) as { email: string; message: string };
  return Response.json({ state: await dispatchContact(body) });
}
