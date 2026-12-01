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
// records beside it survive a re-record. Still to come with B-6's manifest: the board index against
// `design/manifest.ts`, the expected-fail-needs-an-issue check and the waiver checks. Until design/
// is pinned at all, `--check` says so and passes, because the commit hook runs it on every commit.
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

const NOT_YET =
  "design:source: the manifest checks (board index, expected-fail issues, waivers) arrive with B-6's design/manifest.ts and do not run yet.";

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
  console.log(NOT_YET);
  process.exit(0);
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

if (problems.length > 0) {
  console.error("design:source --check: the pinned design source has drifted.");
  for (const line of problems) console.error(`  ${line}`);
  console.error(
    "\nThe pinned copies are byte for byte what the artifacts hold. Re-read the artifact and run `corepack pnpm design:source` (spec 08 section 7).",
  );
  process.exit(1);
}

console.log(
  `design:source --check: ${Object.keys(recorded).length} pinned file(s) match their recorded sha256.`,
);
console.log(NOT_YET);
