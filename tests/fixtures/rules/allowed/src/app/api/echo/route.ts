// Allowed (rule 1): a guard that reads no body may come first; the body is parsed with a schema
// from src/lib/schema/ before it is used.
import { EchoRequestSchema } from "../../../lib/schema/echo";

export async function POST(request: Request): Promise<Response> {
  if (request.headers.get("x-live") === null) return new Response(null, { status: 503 });
  const parsed = EchoRequestSchema.safeParse(await request.json());
  if (!parsed.success) return new Response(null, { status: 400 });
  return Response.json({ text: parsed.data.text });
}
