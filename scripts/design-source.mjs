// pnpm design:source — spec 08 section 2. `--record` pins the approved design source into
// design/source/ with a sha256 per file; `--check` fails when a pinned file no longer matches the
// hash recorded for it, when a file has been added or removed, or when source.json is missing.
//
// The script fetches nothing. The artifacts are private claude.ai pages that only a Claude
// session can read, so pulling is a session step: the session reads the artifact into
// design/source/… and then runs `--record` (spec 08 section 2 and section 7).
//
// What is here covers the design system, pinned by G-1. The canvas is not pinned yet: the board
// index, the manifest comparison, the expected-fail-needs-an-issue check and the waiver check
// belong to the boards and arrive with F-7 (#7), which is why this script prints that they are
// not running rather than passing silently.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const repoRoot = path.resolve(import.meta.dirname, "..");
const sourceDir = path.join(repoRoot, "design", "source");
const recordFile = path.join(sourceDir, "source.json");
const designSystemDir = path.join(sourceDir, "design-system");

const ARTIFACT = "https://claude.ai/artifact/37L9Qo3uyUnAAQpC4cVsSR";
const PULLED_AT = "2026-11-28";

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : 1,
  )) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (entry.isFile()) files.push(full);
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

if (!existsSync(designSystemDir) || !statSync(designSystemDir).isDirectory()) {
  console.error(
    "design:source: design/source/design-system/ is not there. Read the design system artifact into it first (spec 08 section 2).",
  );
  process.exit(1);
}

const onDisk = hashes(designSystemDir);
const check = process.argv.includes("--check");

if (!check) {
  const record = {
    designSystem: { artifact: ARTIFACT, pulledAt: PULLED_AT },
    files: onDisk,
  };
  writeFileSync(recordFile, `${JSON.stringify(record, null, 2)}\n`);
  console.log(
    `design:source --record: pinned ${Object.keys(onDisk).length} file(s) in design/source/source.json`,
  );
  console.log(
    "design:source: the canvas is not pinned yet, so the board index, the manifest comparison and the waiver checks do not run (F-7, #7).",
  );
  process.exit(0);
}

if (!existsSync(recordFile)) {
  console.error("design:source --check: design/source/source.json is missing. Run `--record`.");
  process.exit(1);
}

const record = JSON.parse(readFileSync(recordFile, "utf8"));
const recorded = record.files ?? {};
const problems = [];

for (const [file, hash] of Object.entries(recorded)) {
  if (!(file in onDisk)) problems.push(`${file} is recorded but not on disk`);
  else if (onDisk[file] !== hash) problems.push(`${file} no longer matches its recorded sha256`);
}
for (const file of Object.keys(onDisk)) {
  if (!(file in recorded)) problems.push(`${file} is on disk but not recorded`);
}
if (record.designSystem?.artifact !== ARTIFACT) {
  problems.push("source.json records a different artifact URL than this script expects");
}

if (problems.length > 0) {
  console.error("design:source --check: the pinned design source has drifted.");
  for (const line of problems) console.error(`  ${line}`);
  console.error(
    "\nThe pinned copies are byte for byte what the artifact holds. Re-read the artifact and run `corepack pnpm design:source` (spec 08 section 7).",
  );
  process.exit(1);
}

console.log(
  `design:source --check: ${Object.keys(recorded).length} pinned file(s) match their recorded sha256.`,
);
console.log(
  "design:source: the canvas is not pinned yet, so the board index, the manifest comparison and the waiver checks do not run (F-7, #7).",
);
