import { registry } from "@/lib/content/registry";
import { readRecordedTrace, recordedQueryIds } from "@/lib/replay/trace-file";

// S-6 · `/traces/<queryId>`: a featured query's recorded run (spec 03 section 1, D-005, D-074),
// what a chip, a follow-up, a tool card and `/whoami` play. Prerendered at build time, one static
// file per recording, so a trace is fetched only when its query is played and nothing of it is in
// `/`'s first load or a client bundle (rules 9 and 19). Only the queries `traces/` holds a file
// for are built; any other id is a 404, which the player's source turns into the loader's
// `run-error`, "no recorded run yet" (D-031: nothing plays in a query's place).
//
// The contact query has no file and plays the scripted sequence instead (#174): the recorder
// never records it (D-074 item 3), and tests/unit/traces.test.ts checks every other one has one.

export const dynamicParams = false;

export async function generateStaticParams(): Promise<{ queryId: string }[]> {
  const ids = await recordedQueryIds(registry.featured.map((query) => query.id));
  return ids.map((queryId) => ({ queryId }));
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ queryId: string }> },
): Promise<Response> {
  const { queryId } = await context.params;
  const trace = await readRecordedTrace(queryId);
  if (trace === null) return new Response(null, { status: 404 });
  return Response.json(trace, { headers: { "X-Content-Type-Options": "nosniff" } });
}
