import { e2e } from "@/env";
import { readFixture } from "@/lib/replay/fixture-file";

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

function json(body: unknown, status: number): Response {
  return Response.json(body, { status });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ name: string }> },
): Promise<Response> {
  if (!e2e) return new Response(null, { status: 404 });

  const { name } = await context.params;
  const file = await readFixture(name);
  switch (file.kind) {
    case "bad-name":
      return json({ error: "not a fixture name" }, 400);
    case "missing":
      return json({ error: `no such fixture '${name}'` }, 404);
    // A file that exists but is not a trace is a 422 (spec 03 section 9.4), never a 404: the
    // fixture is there and wrong. Parsed here as well as in the loader, so a malformed fixture
    // fails with the route's own error rather than as a `run-error` that reads like the
    // application's.
    case "not-json":
      return json({ error: `fixture '${name}' is not valid JSON` }, 422);
    case "not-a-trace":
      return json({ error: `fixture '${name}' is not a valid trace` }, 422);
    case "ok":
      return json(file.trace, 200);
  }
}
