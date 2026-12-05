// Deliberately wrong (rule 1): the handler reads its request body and uses it unparsed. A
// comment saying EchoRequestSchema.parse( is not a parse. Never served.
export async function POST(request: Request): Promise<Response> {
  const body: unknown = await request.json();
  return Response.json({ echoed: body });
}
