import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { e2e } from "@/env";
import { TraceSchema } from "@/lib/schema";

/**
 * The fixture hook's source (spec 03 section 7.2), as a route rather than an import.
 *
 * R-1 measured, twice, that importing `tests/fixtures/` from application code **ships the
 * fixtures**: a template-literal `import()` builds a context over the whole folder, and six
 * literal `import()`s emit six lazy chunks whether or not the guarded branch can run. Reading
 * `NEXT_PUBLIC_E2E` inside the module so the flag folds to `false` does not change either. Rule 19
 * forbids that, so `FIXTURE_MODULES` stayed empty and `/?fixture=…` never worked.
 *
 * A route handler has neither problem: the file is read from disk **on the server, at request
 * time**, so no fixture reaches any bundle, and the route answers 404 in a build made without the
 * flag — which `pnpm check:routes` asserts over an unflagged build alongside `/e2e/states`.
 *
 * It is a dynamic route on purpose: the name is a request parameter, and prerendering would mean
 * enumerating the fixtures at build time, which is the import problem again by another route.
 */
export const dynamic = "force-dynamic";

// A fixture name reaches this handler from a URL. Anything but a plain name is refused before it
// is used, so the parameter cannot walk out of the folder; the resolved path is then checked to be
// inside the folder anyway, which is the second lock on the same door.
const FIXTURE_NAME = /^[a-z][a-z0-9-]*$/;
const FIXTURE_DIR = "tests/fixtures";

export async function GET(
  _request: Request,
  context: { params: Promise<{ name: string }> },
): Promise<Response> {
  const schema = TraceSchema;
  if (!e2e) return new NextResponse(null, { status: 404 });

  const { name } = await context.params;
  const root = path.resolve(FIXTURE_DIR);
  const file = path.resolve(root, `${name}.json`);
  if (!FIXTURE_NAME.test(name) || !file.startsWith(`${root}${path.sep}`)) {
    return NextResponse.json({ error: "not a fixture name" }, { status: 400 });
  }

  let raw: unknown;
  try {
    raw = JSON.parse(await readFile(file, "utf8"));
  } catch {
    return NextResponse.json({ error: `no such fixture '${name}'` }, { status: 404 });
  }

  // Parsed here as well as in the player, so a malformed fixture fails with the route's own error
  // rather than as a `run-error` that reads like the application's.
  const trace = schema.safeParse(raw);
  if (!trace.success) {
    return NextResponse.json({ error: `fixture '${name}' is not a valid trace` }, { status: 422 });
  }
  return NextResponse.json(trace.data);
}
