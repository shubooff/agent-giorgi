// pnpm check:routes — rule 19's build-level half: the test-only routes of spec 03 section 9 — the
// state route `/?state=` and everything under `/e2e/` — do not serve their content in a build made
// without NEXT_PUBLIC_E2E (D-032).
//
// Before this script, nothing asserted it. `pnpm test:e2e` builds *with* the flag, so every
// Playwright run sees a flagged build and the one safety property of /e2e/states was carried by two
// documents stating it as fact. It is checked here instead, over an unflagged build, because the
// claim is about a build and not about a page.
//
// What is asserted, and in this order, so a failure names the cheapest thing that is wrong:
//
// 1. NEXT_PUBLIC_E2E is not set in this process. The whole check is meaningless otherwise, and a
//    flagged build left behind by `pnpm test:e2e` is the normal state of `.next` on a dev machine,
//    so --build is the way to be sure.
// 2. The flag is not inlined as on. Next inlines a NEXT_PUBLIC_* read at build time, so a flagged
//    build's chunks hold `NEXT_PUBLIC_E2E:"1"` and an unflagged build's hold the read itself.
//    Measured both ways on Next 16.4.6 (docs/log/2026-11-28-review-m1-fixes.md).
// 3. Each route's prerender metadata carries `"status": 404`. A flagged build has no `status` key
//    for the same route, which is what makes this assertion able to fail.
// 4. No marker from a test-only page, no `tests/fixtures/` path and no fixture name reaches
//    `.next/static/`, which is what the browser ever loads.
// 4a. No server variable leaks into `.next/static/`. `src/env.ts` is server only (D-043); a
//    client module that imported it shipped the whole file, schema and `process.env` reads
//    included (review of batch b-7, finding 9). The names come from the file's own reads, minus
//    the `NEXT_PUBLIC_*` ones, which are public by definition. A leak, not a mention (#194): a
//    name fails where it is code (a member or bracket read, an object, shorthand or destructuring
//    key) or where the env module's own error text is, and source maps are skipped. Words inside a
//    string pass, but for the few shapes the leak module's header names, which fail on the
//    stricter side. The shapes, measured on a real leak, are in `scripts/server-name-leaks.mjs`.
// 4b. Not rule 19's: the built POST /api/agent, and the MCP server's route, bundle no mail client
//    and no contact sender (finding R2's build half, scripts/agent-route-build.mjs; W-1). It is here because this is the
//    script CI runs over an unflagged build.
// 5. The built server answers 404 for each route, and `/?state=answer` serves the same page as
//    `/`: the state route is inert without the flag. The behaviour, not the artefact. So does
//    `/?live=on`, and the page's serialized props tell the ask box it has no `?live=on` switch
//    (`testSwitch: false`, Y-2, D-077).
//
// The route list comes from `src/app/e2e/**/{page.tsx,route.ts}` on disk, and the fixture names
// from `tests/fixtures/*.json`, so a route or fixture added later is covered without editing this
// script. A dynamic segment is asked for with a real fixture's name, so its 404 can only come from
// the flag check and not from a missing file. The directory is listed, never imported (rule 19).
//
// `--build` runs `next build` first, with the variable removed from the child's environment.
// Without it the existing `.next` is used, which is how it runs after a build step that already
// happened: in CI's `browser` job the unflagged `pnpm build` is already there, so this costs a
// server start and a few requests rather than a second build. `--port <n>` or `--port=<n>` moves
// the server it starts (default 3150), for a machine where another session holds that port. Any
// other argument, or a malformed port, exits 2 (scripts/check-routes-args.mjs).

import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { agentRouteBuild } from "./agent-route-build.mjs";
import { parseRouteArgs } from "./check-routes-args.mjs";
import { ENV_MODULE_MARKER, serverNameLeaksIn, walk } from "./server-name-leaks.mjs";

const repoRoot = path.resolve(import.meta.dirname, "..");
const next = path.join(repoRoot, "node_modules", ".bin", "next");
const nextDir = path.join(repoRoot, ".next");
const parsed = parseRouteArgs(process.argv.slice(2));
if (!parsed.ok) {
  console.error(parsed.error);
  console.error("usage: check:routes [--build] [--port <n> | --port=<n>]");
  process.exit(2);
}
const { build, port } = parsed;

// Text that exists only to be looked for: a string from a test-only page that no other page holds,
// and the folder the fixtures live in.
const PAGE_MARKERS = ["component states", 'data-testid="states"', "tests/fixtures/"];
const FLAG_ON = 'NEXT_PUBLIC_E2E:"1"';

const failures = [];
function check(ok, what) {
  if (ok) console.log(`  ok    ${what}`);
  else {
    console.error(`  FAIL  ${what}`);
    failures.push(what);
  }
}

/**
 * `/e2e/states` for `src/app/e2e/states/page.tsx`, and whatever else lands under src/app/e2e/ —
 * a route handler as well as a page, since the fixtures are served from one
 * (`src/app/e2e/fixtures/[name]/route.ts`, spec 03 section 9.4).
 *
 * A dynamic segment is filled with a real fixture's name (`probe`, the first of `fixtureNames()`).
 * A made-up name would answer 404 whether or not the flag check is there, because no such file
 * exists, so the assertion could never fail (review of batch b-7, finding 2). With a real name a
 * route that dropped its `if (!e2e)` serves the fixture with a 200, and the check below fails.
 */
function testOnlyRoutes(probe) {
  const root = path.join(repoRoot, "src", "app", "e2e");
  if (!existsSync(root) || !statSync(root).isDirectory()) return [];
  const routes = walk(root)
    .filter((file) => /[\\/](page\.tsx|route\.ts)$/.test(file))
    .map((file) => `/${path.relative(path.join(repoRoot, "src", "app"), path.dirname(file))}`)
    .map((route) => route.split(path.sep).join("/"));
  const dynamic = routes.filter((route) => /\[[^\]]+\]/.test(route));
  if (dynamic.length > 0 && probe === undefined) {
    throw new Error(
      `no fixture in tests/fixtures/ to probe ${dynamic.join(", ")} with; a made-up name proves nothing`,
    );
  }
  return routes.map((route) => route.replaceAll(/\[[^\]]+\]/g, probe ?? "")).sort();
}

/** The server variables `src/env.ts` reads: every `process.env.NAME` that is not `NEXT_PUBLIC_*`. */
function serverVariableNames() {
  const text = readFileSync(path.join(repoRoot, "src", "env.ts"), "utf8");
  // The marker is half of what assertion 4a looks for; without it that half would pass vacuously.
  check(
    text.includes(ENV_MODULE_MARKER),
    `src/env.ts still holds the marker check:routes looks for (${ENV_MODULE_MARKER})`,
  );
  const names = new Set();
  for (const [, name] of text.matchAll(/process\.env\.([A-Z][A-Z0-9_]*)/g)) {
    if (!name.startsWith("NEXT_PUBLIC_")) names.add(name);
  }
  return [...names].sort();
}

/** The fixture traces' names, `fit-run` for `tests/fixtures/fit-run.json`. */
function fixtureNames() {
  const dir = path.join(repoRoot, "tests", "fixtures");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.slice(0, -".json".length))
    .sort();
}

function grepFiles(dir, needles) {
  const hits = [];
  for (const file of walk(dir)) {
    const text = readFileSync(file, "latin1");
    for (const needle of needles) {
      if (text.includes(needle)) hits.push(`${path.relative(repoRoot, file)} holds ${needle}`);
    }
  }
  return hits;
}

async function serves(routes) {
  const base = `http://127.0.0.1:${port}`;
  // Something already answering on the port would be checked in place of this build: an earlier
  // run's `next start` that survived a Ctrl-C, or another server. Refuse rather than pass for a
  // build that was never served (review of batch b-2).
  const stale = await fetch(base).then(
    () => true,
    () => false,
  );
  if (stale) throw new Error(`${base} already answers; stop that server and run again`);
  const server = spawn(next, ["start", "--port", String(port)], {
    cwd: repoRoot,
    env: { ...process.env, NEXT_PUBLIC_E2E: undefined },
    stdio: ["ignore", "ignore", "inherit"],
  });
  // A crash is reported at once instead of after the full wait below.
  let exited = null;
  server.on("exit", (code, signal) => {
    exited = signal ?? `code ${code}`;
  });
  try {
    const deadline = Date.now() + 60_000;
    for (;;) {
      if (exited !== null) throw new Error(`next start exited (${exited}) before it answered`);
      if (Date.now() > deadline) throw new Error(`next start did not answer on ${base}`);
      try {
        await fetch(base);
        break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
    // The control: if `/` is not 200 the server is wrong and every 404 below would be vacuous.
    const home = await fetch(base);
    const homeBody = await home.text();
    check(home.status === 200, "GET / answers 200 (the build is being served)");
    // `/` is prerendered, so the state route either serves the same document or it does not:
    // without the flag, a query string must change nothing a visitor receives.
    const state = await fetch(`${base}/?state=answer`);
    const stateBody = await state.text();
    check(
      state.status === 200 && stateBody === homeBody,
      `GET /?state=answer serves the same page as / (was ${state.status}, ${
        stateBody === homeBody ? "same" : "different"
      } body)`,
    );
    // Y-2 (spec 03 section 9.4, D-077): `?live=on` turns the ask box's live mode on only where the
    // server told the island the build has the state route. The island's props are serialized
    // into the page, so the unflagged page must say `testSwitch` is false, and must say it (a
    // renamed prop would otherwise pass unseen); and the address changes nothing served.
    const switches = [...homeBody.matchAll(/testSwitch\\?":(true|false)/g)].map(
      (match) => match[1],
    );
    check(
      switches.length > 0 && switches.every((value) => value === "false"),
      `the page tells the ask box it has no ?live=on switch (testSwitch ${
        switches.length === 0 ? "not found" : switches.join(", ")
      })`,
    );
    const liveOn = await fetch(`${base}/?live=on`);
    const liveOnBody = await liveOn.text();
    check(
      liveOn.status === 200 && liveOnBody === homeBody,
      `GET /?live=on serves the same page as / (was ${liveOn.status}, ${
        liveOnBody === homeBody ? "same" : "different"
      } body)`,
    );
    for (const route of routes) {
      const response = await fetch(`${base}${route}`);
      const body = await response.text();
      check(response.status === 404, `GET ${route} answers 404 (was ${response.status})`);
      check(
        !PAGE_MARKERS.some((marker) => body.includes(marker)),
        `GET ${route} serves none of the page's own markers`,
      );
    }
  } finally {
    server.kill("SIGTERM");
  }
}

if (process.env.NEXT_PUBLIC_E2E !== undefined) {
  console.error(
    `check:routes: NEXT_PUBLIC_E2E is set to ${JSON.stringify(process.env.NEXT_PUBLIC_E2E)} in this process. ` +
      "This check only means something over a build made without it; unset it and run again.",
  );
  process.exit(2);
}

if (build) {
  console.log("check:routes: next build, without NEXT_PUBLIC_E2E");
  const env = { ...process.env };
  delete env.NEXT_PUBLIC_E2E;
  // `pnpm build` writes the version module first (D-048); this builds with the binary, so it does too.
  const version = spawnSync(process.execPath, ["scripts/write-version.mjs"], {
    cwd: repoRoot,
    env,
    stdio: "inherit",
  });
  const run =
    version.status === 0
      ? spawnSync(next, ["build"], { cwd: repoRoot, env, stdio: "inherit" })
      : version;
  if (run.status !== 0) {
    console.error("check:routes: the build failed, so nothing below was checked.");
    process.exit(1);
  }
} else if (!existsSync(nextDir)) {
  console.error("check:routes: no .next/ to check. Run `pnpm build` first, or pass --build.");
  process.exit(2);
}

const fixtures = fixtureNames();
const routes = testOnlyRoutes(fixtures[0]);
console.log(`check:routes: ${routes.length} test-only route(s): ${routes.join(", ") || "none"}`);

check(
  grepFiles(path.join(nextDir, "static"), [FLAG_ON]).length === 0 &&
    grepFiles(path.join(nextDir, "server"), [FLAG_ON]).length === 0,
  `NEXT_PUBLIC_E2E is not inlined as on (no ${FLAG_ON} in .next/)`,
);

for (const route of routes) {
  const meta = path.join(nextDir, "server", "app", `${route.replace(/^\//, "")}.meta`);
  if (!existsSync(meta)) {
    // A dynamic route has no prerender metadata to read, so there is no artefact-level claim to
    // make about it: the fixture route is `force-dynamic` because its name is a request
    // parameter. Its 404 is asserted against the running server below, which is the behaviour
    // this check is really about; the metadata is only the cheaper way to see it for a page.
    console.log(`  note  ${route} is dynamic: no prerender metadata, checked by its response`);
    continue;
  }
  const status = JSON.parse(readFileSync(meta, "utf8")).status;
  check(status === 404, `${route} is prerendered with status 404 (was ${JSON.stringify(status)})`);
}

const leaked = grepFiles(path.join(nextDir, "static"), [...PAGE_MARKERS, ...fixtures]);
check(
  leaked.length === 0,
  `no test-only page marker, fixture path or fixture name (${fixtures.length}) in .next/static/ (${leaked.join("; ")})`,
);

const serverNames = serverVariableNames();
const exposed = serverNameLeaksIn(path.join(nextDir, "static"), serverNames, repoRoot);
check(
  serverNames.length > 0 && exposed.length === 0,
  `no server variable (${serverNames.length} read by src/env.ts) read, keyed or inlined in .next/static/, and not the env module (${exposed.join("; ")})`,
);

// Finding R2's build half (review of batch b-19, finding M5): the built agent route bundles no
// mail client and no contact sender, read from its chunks' source maps and traced files. This
// rides here because CI's `browser` job runs this script over its unflagged build, and the scripts
// of spec 00 section 2 keep their names; the check is not rule 19's (scripts/agent-route-build.mjs).
{
  const agent = agentRouteBuild(nextDir);
  check(
    agent.failures.length === 0,
    `POST /api/agent's build loads no resend and no contact sender (${agent.chunks} chunk(s), ${agent.sources} source(s)${
      agent.failures.length > 0 ? `: ${agent.failures.join("; ")}` : ""
    })`,
  );
  // The MCP server's route (W-1, D-069) is public everywhere and only reads: the same holds for it.
  const mcp = agentRouteBuild(nextDir, "app/api/mcp/route");
  check(
    mcp.failures.length === 0,
    `/api/mcp's build loads no resend and no contact sender (${mcp.chunks} chunk(s), ${mcp.sources} source(s)${
      mcp.failures.length > 0 ? `: ${mcp.failures.join("; ")}` : ""
    })`,
  );
}

await serves(routes);

if (failures.length > 0) {
  console.error(`\ncheck:routes: ${failures.length} failure(s).`);
  process.exit(1);
}

console.log(
  "\ncheck:routes: the test-only routes answer 404, /?state=answer and /?live=on serve the plain page, the ask box has no live switch, the flag is not inlined as on, no page marker, fixture or server variable reaches .next/static/, and neither the agent route's build nor the MCP route's holds a mail client or sender.",
);
