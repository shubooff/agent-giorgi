// node scripts/perf-budget.mjs — the performance budgets of spec 09 §9 (W-4, D-071), checked at the
// milestone level: the deep pass's step 3 runs it, and so does any session that sets or lowers a
// budget. Not a package script: spec 00 §2's eighteen names are the whole set. CI's `browser` job
// runs the byte form, with no arguments, after its unflagged build (#239, D-073, spec 10 §4), so
// that form must stay offline and must not write to `.next/`.
//
// Two measurements, which it keeps apart and labels:
//
// 1. Always: the JavaScript bytes of `/` on a local production build. It reads the prerendered
//    document `.next/server/app/index.html`, takes the scripts a module-capable browser loads from
//    it (every `<script src>` but the `noModule` polyfills), and sums their files under
//    `.next/static/`: uncompressed (the budget), and gzip and brotli at their highest levels (for
//    the record, not budgeted). The build must be unflagged: a build made with NEXT_PUBLIC_E2E=1
//    carries test-only code and is refused, as `check:routes` refuses it. `--build` makes the
//    unflagged build first, the version module included; without it the existing `.next` is used.
//    A chunk loaded later by a dynamic import is not in the document and is not counted here; the
//    Lighthouse run below counts what the page really loaded, so a gap between the two shows it.
// 2. With `--url <origin>` or `--serve`: Lighthouse, pinned as a dev dependency (13.6.0), its
//    default mobile preset with simulated throttling — the lab mobile run the budgets mean — run
//    `--runs` times (default 3) against `<origin>/`, and the median of each figure: LCP, CLS, and
//    the scripts' bytes transferred and uncompressed. A run that did not load the app fails, and
//    its figures are not judged: no script loaded, a main document or final page on another origin
//    (a sign-in redirect, a wrong `--url`), or a main document that is not 2xx. When `.next/` was
//    measured too, a Lighthouse median of uncompressed bytes more than SCRIPT_BYTES_TOLERANCE
//    (2,048 bytes) from it fails: one of the two is not the page or the build the other is. `--url` is the deployment (the preview, or
//    the production alias when the preview is behind Vercel Authentication; spec 09 §8). `--serve`
//    starts `next start` on `--port` (default 3160) over the local build and measures that: a
//    local number, printed as one, never the deployment's. It refuses a port that already answers,
//    before it builds or measures anything, so it never measures a server it did not start. Chromium is CHROME_PATH, or
//    Playwright's when it is unset. `--out <dir>` keeps every report (the deep pass uses `qa/`).
//
// It exits 0 when every measured figure is within its budget, 1 when one is over or a measurement
// failed, and 2 on an unknown or malformed argument, before it builds or starts anything.

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import {
  documentScripts,
  judge,
  median,
  originAnswers,
  parsePerfArgs,
  readLighthouse,
  runProblems,
  SCRIPT_BYTES_TOLERANCE,
  scriptBytesAgree,
} from "./perf-budget-core.mjs";
import { walk } from "./server-name-leaks.mjs";

const repoRoot = path.resolve(import.meta.dirname, "..");
const nextDir = path.join(repoRoot, ".next");
const bin = (/** @type {string} */ name) => path.join(repoRoot, "node_modules", ".bin", name);
const FLAG_ON = 'NEXT_PUBLIC_E2E:"1"';

const parsed = parsePerfArgs(process.argv.slice(2));
if (!parsed.ok) {
  console.error(parsed.error);
  process.exit(2);
}
const { build, url, serve, port, runs, out } = parsed;
const serveOrigin = `http://127.0.0.1:${port}`;

let failed = false;
let judged = 0;
const fmt = (/** @type {number} */ n) => n.toLocaleString("en-US");
const show = {
  lcpMs: (/** @type {number} */ v) => `${(v / 1000).toFixed(2)} s`,
  cls: (/** @type {number} */ v) => v.toFixed(3),
  scriptBytes: (/** @type {number} */ v) => `${fmt(v)} B`,
  scriptTransferBytes: (/** @type {number} */ v) => `${fmt(v)} B`,
};
const label = {
  lcpMs: "LCP (lab mobile)",
  cls: "CLS (lab mobile)",
  scriptBytes: "JavaScript for /, uncompressed",
  scriptTransferBytes: "JavaScript for /, transferred",
};

/** @param {Parameters<typeof judge>[0]} measured */
function report(measured) {
  for (const verdict of judge(measured)) {
    judged += 1;
    const line = `${label[verdict.name]}: ${show[verdict.name](verdict.value)} (budget ${show[verdict.name](verdict.budget)})`;
    if (verdict.ok) console.log(`  ok    ${line}`);
    else {
      console.error(`  OVER  ${line}`);
      failed = true;
    }
  }
}

function fail(/** @type {string} */ message) {
  console.error(`  FAIL  ${message}`);
  failed = true;
}

// --- 1. The local production build -------------------------------------------------------------

if (process.env.NEXT_PUBLIC_E2E !== undefined) {
  console.error(
    "perf-budget: NEXT_PUBLIC_E2E is set in this shell; the budgets are about the unflagged build.",
  );
  process.exit(1);
}
if (serve && (await originAnswers(serveOrigin))) {
  console.error(
    `perf-budget: ${serveOrigin.slice("http://".length)} already answers; --serve measures only the next start it launches. Stop that server or give another --port.`,
  );
  process.exit(1);
}
if (build) {
  console.log("perf-budget: building without NEXT_PUBLIC_E2E (node --run build)");
  const made = spawnSync(process.execPath, ["--run", "build"], {
    cwd: repoRoot,
    env: { ...process.env, NEXT_PUBLIC_E2E: undefined },
    stdio: "inherit",
  });
  if (made.status !== 0) {
    console.error(`perf-budget: the build failed (${made.status ?? made.signal})`);
    process.exit(1);
  }
}

console.log("\nLocal production build (.next/), the document of / and the scripts it loads:");
const documentPath = path.join(nextDir, "server", "app", "index.html");
/** The `.next/` figure, when it was measured: Lighthouse's uncompressed bytes are compared with it. */
/** @type {number | null} */
let nextBytes = null;
if (!existsSync(documentPath)) {
  fail(
    `${path.relative(repoRoot, documentPath)} is missing: build first (--build), / must prerender`,
  );
} else if (
  walk(path.join(nextDir, "static")).some((file) =>
    readFileSync(file, "latin1").includes(FLAG_ON),
  ) ||
  walk(path.join(nextDir, "server")).some((file) => readFileSync(file, "latin1").includes(FLAG_ON))
) {
  fail(`.next/ is a flagged build (${FLAG_ON} is inlined): rebuild with --build`);
} else {
  const sources = documentScripts(readFileSync(documentPath, "utf8"));
  let raw = 0;
  let gzip = 0;
  let brotli = 0;
  for (const src of sources) {
    const relative = src.startsWith("/_next/") ? src.slice("/_next/".length) : null;
    const file = relative === null ? null : path.join(nextDir, relative);
    if (file === null || !existsSync(file)) {
      fail(`the document loads ${src}, which is not a file of this build`);
      continue;
    }
    const bytes = readFileSync(file);
    raw += bytes.length;
    gzip += gzipSync(bytes, { level: 9 }).length;
    brotli += brotliCompressSync(bytes, {
      params: { [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY },
    }).length;
  }
  console.log(
    `  ${sources.length} scripts: ${fmt(raw)} B uncompressed, ${fmt(gzip)} B gzip -9, ${fmt(brotli)} B brotli 11 (compressed sizes are for the record)`,
  );
  if (sources.length === 0) fail("the document of / loads no script: not the page this measures");
  else {
    report({ scriptBytes: raw });
    nextBytes = raw;
  }
}

// --- 2. Lighthouse, lab mobile -----------------------------------------------------------------

async function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const { chromium } = await import("@playwright/test");
  return chromium.executablePath();
}

/** @param {string} origin @param {string} where */
async function lighthouse(origin, where) {
  console.log(`\nLighthouse, ${runs} run(s) against ${origin}/ — ${where}:`);
  const dir = out ?? mkdtempSync(path.join(tmpdir(), "perf-budget-"));
  mkdirSync(dir, { recursive: true });
  const chrome = await chromePath();
  const tag = serve ? "local" : "deployed";
  /** @type {ReturnType<typeof readLighthouse>[]} */
  const results = [];
  for (let run = 1; run <= runs; run += 1) {
    const file = path.join(dir, `lighthouse-${tag}-${run}.json`);
    const done = spawnSync(
      bin("lighthouse"),
      [
        `${origin}/`,
        "--output=json",
        `--output-path=${file}`,
        "--only-categories=performance",
        "--quiet",
        "--chrome-flags=--headless=new",
      ],
      {
        cwd: repoRoot,
        env: { ...process.env, CHROME_PATH: chrome },
        stdio: ["ignore", "ignore", "inherit"],
      },
    );
    if (done.status !== 0 || !existsSync(file)) {
      fail(`Lighthouse run ${run} failed (${done.status ?? done.signal})`);
      return;
    }
    /** @type {ReturnType<typeof readLighthouse>} */
    let result;
    try {
      result = readLighthouse(JSON.parse(readFileSync(file, "utf8")));
    } catch (error) {
      fail(
        `Lighthouse run ${run} wrote a report the budgets cannot read (${file}): ${String(error)}`,
      );
      return;
    }
    console.log(
      `  run ${run}: ${result.finalUrl} (${result.documentStatus ?? "no status"}), LCP ${show.lcpMs(result.lcpMs)}, CLS ${show.cls(result.cls)}, ${result.scriptCount} scripts ${fmt(result.scriptTransferBytes)} B transferred, ${fmt(result.scriptBytes)} B uncompressed`,
    );
    const problems = runProblems(result, origin);
    if (problems.length > 0) {
      for (const problem of problems) fail(`run ${run} did not measure the app: ${problem}`);
      console.error(`  its figures are not judged; the report is ${file}`);
      return;
    }
    results.push(result);
  }
  const first = results[0];
  if (first === undefined) return;
  if (first.formFactor !== "mobile" || first.throttling !== "simulate") {
    fail(
      `Lighthouse ran ${first.formFactor} with ${first.throttling} throttling, not the lab mobile preset`,
    );
  }
  console.log(
    `  Lighthouse ${first.version}, ${first.formFactor}, ${first.throttling} throttling; reports in ${dir}`,
  );
  console.log(`  median of ${results.length}:`);
  const scriptBytes = median(results.map((r) => r.scriptBytes));
  report({
    lcpMs: median(results.map((r) => r.lcpMs)),
    cls: median(results.map((r) => r.cls)),
    scriptBytes,
    scriptTransferBytes: median(results.map((r) => r.scriptTransferBytes)),
  });
  if (nextBytes !== null) {
    const line = `Lighthouse's ${fmt(scriptBytes)} B uncompressed against .next/'s ${fmt(nextBytes)} B: ${fmt(Math.abs(scriptBytes - nextBytes))} B apart (at most ${fmt(SCRIPT_BYTES_TOLERANCE)})`;
    if (scriptBytesAgree(scriptBytes, nextBytes)) console.log(`  ok    ${line}`);
    else {
      fail(
        `${line}: Lighthouse measured another build or page, or the page loads a chunk its document does not name`,
      );
    }
  }
}

if (url !== null) {
  await lighthouse(url, "the deployment");
} else if (serve) {
  const origin = serveOrigin;
  const server = spawn(bin("next"), ["start", "--port", String(port), "--hostname", "127.0.0.1"], {
    cwd: repoRoot,
    env: { ...process.env, NEXT_PUBLIC_E2E: undefined },
    stdio: ["ignore", "ignore", "inherit"],
  });
  /** @type {string | null} */
  let exited = null;
  server.on("exit", (code, signal) => {
    exited = signal ?? `code ${code}`;
  });
  try {
    const deadline = Date.now() + 60_000;
    for (;;) {
      if (exited !== null) throw new Error(`next start exited (${exited}) before it answered`);
      if (Date.now() > deadline) throw new Error(`next start did not answer on ${origin}`);
      try {
        await fetch(origin);
        break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
    // The port was free before it started, so the answer is this next start's, unless it died.
    if (exited !== null) throw new Error(`next start exited (${exited}) before it answered`);
    await lighthouse(origin, "the LOCAL production build, not the deployment the lab budgets name");
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  } finally {
    server.kill();
  }
}

console.log(
  failed
    ? "\nperf-budget: over budget or not measured (spec 09 §9)."
    : `\nperf-budget: ${judged} figure(s) measured, each within its budget (spec 09 §9).${
        url === null && !serve ? " LCP and CLS were not measured: give --url <deployment>." : ""
      }`,
);
process.exit(failed ? 1 : 0);
