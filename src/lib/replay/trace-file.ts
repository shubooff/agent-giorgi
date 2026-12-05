import "server-only";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { type Trace, TraceSchema } from "@/lib/schema";

// Reading a recorded trace, `traces/<queryId>.json`, on the server at build time (S-6, spec 03
// section 1, D-005). The route `/traces/<queryId>` answers with it, prerendered, so each trace is
// its own static file fetched when its chip is clicked: nothing of any trace is in the first load
// of `/`, and no client bundle holds one. A read, never an import, for the same reason the fixtures
// are read and not imported (fixture-file.ts): an import ships the file in a bundle.
//
// The id comes from `generateStaticParams`, which lists only the files on disk whose name is a
// featured query; it is still checked against the plain-name form before it touches a path.

const TRACE_ID = /^[a-z][a-z0-9-]*$/;
// Relative to the directory `next build` runs in, as the fixtures are (fixture-file.ts).
const TRACE_DIR = path.resolve("traces");

/** The query ids `traces/` holds a file for, among the ids given (the featured queries). */
export async function recordedQueryIds(featured: readonly string[]): Promise<string[]> {
  let names: string[];
  try {
    names = await readdir(TRACE_DIR);
  } catch {
    return [];
  }
  return featured.filter((id) => TRACE_ID.test(id) && names.includes(`${id}.json`));
}

/**
 * The trace recorded for a query, or null when there is none. A file that is there and is not a
 * trace throws, so a broken recording fails `next build` rather than reaching a visitor as a
 * `run-error` (rule 20); `tests/unit/traces.test.ts` fails on it first.
 */
export async function readRecordedTrace(queryId: string): Promise<Trace | null> {
  if (!TRACE_ID.test(queryId)) return null;
  let text: string;
  try {
    text = await readFile(path.join(TRACE_DIR, `${queryId}.json`), "utf8");
  } catch {
    return null;
  }
  const parsed = TraceSchema.safeParse(JSON.parse(text));
  if (!parsed.success) throw new Error(`traces/${queryId}.json is not a valid trace`);
  if (parsed.data.queryId !== queryId) {
    throw new Error(`traces/${queryId}.json holds query '${parsed.data.queryId}'`);
  }
  return parsed.data;
}
