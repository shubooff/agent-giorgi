import "server-only";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import * as z from "zod";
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
 * `run-error` (rule 20); `tests/unit/traces.test.ts` fails on it first. Each error names the file
 * and, for a schema failure, the failing field. `dir` is for the tests.
 */
export async function readRecordedTrace(
  queryId: string,
  dir: string = TRACE_DIR,
): Promise<Trace | null> {
  if (!TRACE_ID.test(queryId)) return null;
  const name = `traces/${queryId}.json`;
  let text: string;
  try {
    text = await readFile(path.join(dir, `${queryId}.json`), "utf8");
  } catch {
    return null;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    throw new Error(
      `${name} is not JSON: ${error instanceof Error ? error.message : String(error)}`,
      {
        cause: error,
      },
    );
  }
  const parsed = TraceSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`${name} is not a valid trace:\n${z.prettifyError(parsed.error)}`);
  }
  if (parsed.data.queryId !== queryId) {
    throw new Error(`${name} holds query '${parsed.data.queryId}'`);
  }
  return parsed.data;
}
