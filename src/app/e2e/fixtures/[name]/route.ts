import { readFile } from "node:fs/promises";
import path from "node:path";
import { e2e } from "@/env";
import { TraceSchema } from "@/lib/schema";

// The state route's source of fixtures (spec 03 section 9.4), a route rather than an import.
// Ported from `archive/batch-m1` `src/app/e2e/fixtures/[name]/route.ts`.
//
// The archived R-1 measured that importing `tests/fixtures/` from application code ships the
// fixtures, whatever the import's shape. A route handler reads the file from disk on the server at
// request time, so no fixture reaches a bundle, and the whole body sits behind the flag, so a build
// without `NEXT_PUBLIC_E2E=1` answers 404, which `pnpm check:routes` asserts (rule 19).
//
// Dynamic on purpose: the name is a request parameter, and prerendering would mean enumerating the
// fixtures at build time, which is the import problem again by another road.
export const dynamic = "force-dynamic";

// The name reaches this handler from a URL. Anything but a plain name is refused before it is
// used, and the resolved path is then checked to be inside the folder anyway: two locks on one door.
const FIXTURE_NAME = /^[a-z][a-z0-9-]*$/;
const FIXTURE_DIR = path.join("tests", "fixtures");

function json(body: unknown, status: number): Response {
  return Response.json(body, { status });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ name: string }> },
): Promise<Response> {
  if (!e2e) return new Response(null, { status: 404 });

  const { name } = await context.params;
  const root = path.resolve(FIXTURE_DIR);
  const file = path.resolve(root, `${name}.json`);
  if (!FIXTURE_NAME.test(name) || !file.startsWith(`${root}${path.sep}`)) {
    return json({ error: "not a fixture name" }, 400);
  }

  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch {
    return json({ error: `no such fixture '${name}'` }, 404);
  }

  // A file that exists but is not a trace — broken JSON or the wrong shape — is a 422 (spec 03
  // section 9.4), never a 404: the fixture is there and wrong. Parsed here as well as in the loader,
  // so a malformed fixture fails with the route's own error rather than as a `run-error` that reads
  // like the application's.
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return json({ error: `fixture '${name}' is not valid JSON` }, 422);
  }
  const trace = TraceSchema.safeParse(raw);
  if (!trace.success) return json({ error: `fixture '${name}' is not a valid trace` }, 422);
  return json(trace.data, 200);
}
