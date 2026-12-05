// Deliberately wrong (rule 1): the body is parsed, but with a schema declared here rather than one
// from src/lib/schema/, so the boundary has a second source. Never served.
import { z } from "zod";

const LocalSchema = z.object({ text: z.string() }).strict();

export async function POST(request: Request): Promise<Response> {
  const parsed = LocalSchema.safeParse(await request.text());
  return Response.json({ ok: parsed.success });
}
