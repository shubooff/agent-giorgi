import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { type Trace, TraceSchema } from "@/lib/schema";
import type { TraceSource } from "./load";

// Reading a fixture from disk, on the server, at request or build time (spec 03 section 9.4). The
// fixture route answers with it, and `/e2e/states` builds its run-dependent states from it, so the
// sheet shows the words a run produces rather than words of its own (review of batch b-7, finding
// 10). Ported out of `src/app/e2e/fixtures/[name]/route.ts`.
//
// A read, never an import: the archived R-1 measured that importing `tests/fixtures/` from
// application code ships the fixtures, whatever the import's shape (rule 19). Every caller checks
// the flag before it calls this.

// The name reaches the route from a URL. Anything but a plain name is refused before it is used,
// and the resolved path is then checked to be inside the folder anyway: two locks on one door.
const FIXTURE_NAME = /^[a-z][a-z0-9-]*$/;
const FIXTURE_DIR = path.join("tests", "fixtures");

export type FixtureFile =
  | { readonly kind: "ok"; readonly trace: Trace }
  | { readonly kind: "bad-name" }
  | { readonly kind: "missing" }
  // The file is there and wrong: broken JSON, or a shape that is not a trace.
  | { readonly kind: "not-json" }
  | { readonly kind: "not-a-trace" };

export async function readFixture(name: string): Promise<FixtureFile> {
  const root = path.resolve(FIXTURE_DIR);
  const file = path.resolve(root, `${name}.json`);
  if (!FIXTURE_NAME.test(name) || !file.startsWith(`${root}${path.sep}`)) {
    return { kind: "bad-name" };
  }

  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch {
    return { kind: "missing" };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { kind: "not-json" };
  }
  const trace = TraceSchema.safeParse(raw);
  return trace.success ? { kind: "ok", trace: trace.data } : { kind: "not-a-trace" };
}

// The same files as a source for the loader, for a caller on the server: a file that is not a
// fixture is a failure the loader turns into a `run-error`, as a non-2xx answer of the route is in
// the browser.
export const fixtureFileSource: TraceSource = async (name) => {
  const file = await readFixture(name);
  if (file.kind !== "ok") throw new Error(`fixture '${name}' could not be read (${file.kind})`);
  return file.trace;
};
