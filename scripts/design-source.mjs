// pnpm design:source — spec 08 section 2. `--record` (the default) writes the sha256 of every file
// under design/source/ into design/source/source.json; `--check` fails when a pinned file no longer
// matches its recorded hash, or a file has been added or removed.
//
// The script fetches nothing. The artifacts are private claude.ai pages that only a Claude session
// can read, so pulling is a session step: the session reads the artifact into design/source/… and
// then runs `--record` (spec 08 sections 2 and 7).
//
// Ported from archive/batch-m1 by B-2 and generalised from the graph design's one folder to the
// whole of design/source/ (the design system and the canvas). `--record` rewrites only the `files`
// key of source.json, so the artifact URLs, the design system's version and the pull date that B-6
// records beside it survive a re-record. B-6 added the manifest checks: the board set of
// design/source/canvas/canvas.json against `design/manifest.ts` (ids, file names and sizes), an
// `expected-fail` region without an issue, and incomplete waivers or waivers that name a region the
// board does not have. The review of batch b-7 added the status rule of spec 08 section 4: a
// `pending` board enforces no region and an `active` one enforces at least one. They run in both
// modes. Whether a waiver still matches an element can only
// be told by the extractor (spec 08 section 5.1), so that part waits for `pnpm test:design`.
// Until design/ is pinned at all, `--check` says so and passes, because the commit hook runs it on
// every commit.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const repoRoot = path.resolve(import.meta.dirname, "..");
const sourceDir = path.join(repoRoot, "design", "source");
const recordFile = path.join(sourceDir, "source.json");
const check = process.argv.includes("--check");

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : 1,
  )) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (entry.isFile() && full !== recordFile && entry.name !== ".DS_Store") files.push(full);
  }
  return files;
}

function hashes(dir) {
  const result = {};
  for (const file of walk(dir)) {
    const key = path.relative(sourceDir, file).split(path.sep).join("/");
    result[key] = createHash("sha256").update(readFileSync(file)).digest("hex");
  }
  return result;
}

const manifestFile = path.join(repoRoot, "design", "manifest.ts");
const canvasFile = path.join(sourceDir, "canvas", "canvas.json");
const STATES = ["boot", "idle", "welcome", "running", "answer", "trace", "mcp", "colophon"];
const WIDTHS = [1440, 820, 390];

// The manifest is TypeScript with erasable syntax only, which Node 24 imports directly.
async function manifestProblems() {
  const problems = [];
  if (!existsSync(canvasFile)) return ["design/source/canvas/canvas.json is missing"];
  if (!existsSync(manifestFile)) return ["design/manifest.ts is missing"];
  const canvas = JSON.parse(readFileSync(canvasFile, "utf8"));
  const { boards, ROLES_THE_PAGE_ADDS } = await import(manifestFile);
  const want = new Set(STATES.flatMap((s) => WIDTHS.map((w) => `${s}@${w}`)));
  const seen = new Set();
  for (const b of boards) {
    if (seen.has(b.id)) problems.push(`manifest: ${b.id} is listed twice`);
    seen.add(b.id);
    if (!want.has(b.id)) problems.push(`manifest: ${b.id} is not one of the 24 boards of D-032`);
    const frame = canvas.boards?.[b.board];
    if (!frame) {
      problems.push(`manifest: ${b.id} names ${b.board}, which canvas.json does not list`);
      continue;
    }
    if (frame.w !== b.width || frame.h !== b.height)
      problems.push(
        `manifest: ${b.id} is ${b.width} x ${b.height}, canvas.json says ${frame.w} x ${frame.h}`,
      );
    if (b.viewport.width !== frame.w || b.viewport.height !== frame.h)
      problems.push(`manifest: ${b.id}'s viewport is not its board's size`);
    if (`${b.id}`.split("@")[1] !== String(frame.w))
      problems.push(`manifest: ${b.id}'s id and its board's width disagree`);
    if (b.status === "pending" && !b.reason)
      problems.push(`manifest: ${b.id} is pending with no reason`);
    // Spec 08 section 4: `pending` runs nothing and `active` runs its regions, so a pending board
    // with an enforced region would never check it, and an active board without one checks nothing.
    const enforcedRegions = b.regions.filter((r) => r.status === "enforced").length;
    if (b.status === "pending" && enforcedRegions > 0)
      problems.push(
        `manifest: ${b.id} is pending but enforces ${enforcedRegions} region(s), which would never run`,
      );
    if (b.status === "active" && enforcedRegions === 0)
      problems.push(`manifest: ${b.id} is active but enforces no region`);
    const names = new Set(b.regions.map((r) => r.region));
    for (const r of b.regions) {
      if (r.status === "expected-fail" && !Number.isInteger(r.issue))
        problems.push(`manifest: ${b.id} · ${r.region} is expected-fail and names no issue`);
      if (
        r.axeExpectedFail !== undefined &&
        (r.status !== "enforced" || !Number.isInteger(r.axeExpectedFail))
      )
        problems.push(
          `manifest: ${b.id} · ${r.region}'s axeExpectedFail must be an issue number on an enforced region`,
        );
      if (r.pageSelector !== `[data-region="${r.region}"]`)
        problems.push(`manifest: ${b.id} · ${r.region}'s page selector is not its data-region`);
    }
    for (const w of b.waived) {
      for (const key of ["region", "element", "property", "reason", "approvedBy", "approvedOn"])
        if (!w[key]) problems.push(`manifest: ${b.id} has a waiver without ${key}`);
      if (w.region && !names.has(w.region))
        problems.push(`manifest: ${b.id} waives ${w.region}, a region the board does not list`);
    }
  }
  // The roles the page adds (spec 08 section 4.3, D-059): each names a region some board lists, a
  // selector, a role and the decision that settles it. Whether it still matches is the suite's.
  const regionNames = new Set(boards.flatMap((b) => b.regions.map((r) => r.region)));
  for (const [i, entry] of (ROLES_THE_PAGE_ADDS ?? []).entries()) {
    for (const key of ["region", "selector", "role", "reason"])
      if (!entry[key]) problems.push(`manifest: added role ${i} has no ${key}`);
    if (entry.region && !regionNames.has(entry.region))
      problems.push(`manifest: added role ${i} names ${entry.region}, a region no board lists`);
  }
  for (const id of want) if (!seen.has(id)) problems.push(`manifest: ${id} is missing`);
  for (const file of Object.keys(canvas.boards ?? {}))
    if (!boards.some((b) => b.board === file))
      problems.push(`canvas.json lists ${file}, which the manifest does not`);
  return problems;
}

if (!existsSync(sourceDir) || !statSync(sourceDir).isDirectory()) {
  if (check) {
    console.log(
      "design:source --check: design/source/ is not pinned yet (B-6), so nothing can drift.",
    );
    process.exit(0);
  }
  console.error(
    "design:source: design/source/ is not there. Read the artifacts into it first (spec 08 section 2).",
  );
  process.exit(1);
}

const onDisk = hashes(sourceDir);
const existing = existsSync(recordFile) ? JSON.parse(readFileSync(recordFile, "utf8")) : {};

if (!check) {
  writeFileSync(recordFile, `${JSON.stringify({ ...existing, files: onDisk }, null, 2)}\n`);
  console.log(
    `design:source --record: pinned ${Object.keys(onDisk).length} file(s) in design/source/source.json`,
  );
  const problems = await manifestProblems();
  for (const line of problems) console.error(`  ${line}`);
  process.exit(problems.length > 0 ? 1 : 0);
}

if (!existsSync(recordFile)) {
  console.error("design:source --check: design/source/source.json is missing. Run `--record`.");
  process.exit(1);
}

const recorded = existing.files ?? {};
const problems = [];
for (const [file, hash] of Object.entries(recorded)) {
  if (!(file in onDisk)) problems.push(`${file} is recorded but not on disk`);
  else if (onDisk[file] !== hash) problems.push(`${file} no longer matches its recorded sha256`);
}
for (const file of Object.keys(onDisk)) {
  if (!(file in recorded)) problems.push(`${file} is on disk but not recorded`);
}
problems.push(...(await manifestProblems()));

if (problems.length > 0) {
  console.error(
    "design:source --check: the pinned design source has drifted, or the manifest disagrees with it.",
  );
  for (const line of problems) console.error(`  ${line}`);
  console.error(
    "\nThe pinned copies are byte for byte what the artifacts hold. Re-read the artifact and run `corepack pnpm design:source` (spec 08 section 7).",
  );
  process.exit(1);
}

console.log(
  `design:source --check: ${Object.keys(recorded).length} pinned file(s) match their recorded sha256; the manifest lists the canvas's boards.`,
);
