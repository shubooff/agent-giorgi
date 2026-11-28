// pnpm check:rules — the rules script of docs/specs/00-conventions.md section 4.
//
// The full script parses source with oxc-parser and enforces the whole table. It arrives with the
// code each rule guards: rules 1, 12, 13 and 15 with C-1 (schemas), rule 2 with G-3 (reducer and
// store), rules 3, 7, 8 and 9 with G-1 and G-4, rules 4, 5 and 18 with A-1 to A-5, and rule 19
// with R-1. The fixtures under tests/fixtures/rules/<slug>/ and tests/unit/rules.test.ts arrive
// with them, so that each check is proven to still report.
//
// What is here is what can be decided today, from file names and file text alone, with no parser
// and nothing that must exist yet:
//   rule  9  package.json depends on no graph library
//   rule 10  no .env* file in the repository other than .env.example;
//            every variable src/env.ts reads has a row in .env.example
//   rule 11  every docs/log/ entry says "How it was verified" and names a method
//   rule 16  no loading.tsx under src/app/, no proxy.ts at the root
//   rule 22  no TODO or FIXME without a #<number>
//
// Reports are one line each, `<file>: R<n> <what>`, and the exit code is 1 when there is any.

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const repoRoot = path.resolve(import.meta.dirname, "..");
const reports = [];

function report(file, rule, message) {
  reports.push(`${path.relative(repoRoot, file)}: R${rule} ${message}`);
}

const SKIP = new Set([
  "node_modules",
  ".git",
  ".next",
  ".cache",
  "out",
  "qa",
  "coverage",
  "test-results",
  "playwright-report",
]);

function walk(dir, files = []) {
  if (!existsSync(dir)) return files;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

const allFiles = walk(repoRoot);

// Rule 9 — no graph library.
const GRAPH_LIBRARIES = ["@xyflow/react", "reactflow", "d3", "cytoscape", "elkjs", "dagre"];
{
  const manifestPath = path.join(repoRoot, "package.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const declared = Object.keys({
    ...manifest.dependencies,
    ...manifest.devDependencies,
    ...manifest.optionalDependencies,
  });
  for (const name of declared) {
    if (GRAPH_LIBRARIES.includes(name) || name.startsWith("d3-")) {
      report(manifestPath, 9, `depends on the graph library ${name} (D-012)`);
    }
  }
}

// Rule 10 — .env* files, and .env.example covering src/env.ts. Tracked files only: an untracked
// .env.local in a working tree is exactly what the rule asks for, and is never read here.
{
  const tracked = spawnSync("git", ["ls-files", "-z"], { cwd: repoRoot, encoding: "utf8" });
  if (tracked.status !== 0) {
    console.error("check:rules: git ls-files failed, so rule 10 could not list tracked files.");
    process.exit(1);
  }
  for (const relative of tracked.stdout.split("\0").filter(Boolean)) {
    const base = path.basename(relative);
    if (base.startsWith(".env") && base !== ".env.example") {
      report(path.join(repoRoot, relative), 10, "a tracked .env* file other than .env.example");
    }
  }
}
{
  const envTs = path.join(repoRoot, "src", "env.ts");
  const example = path.join(repoRoot, ".env.example");
  if (existsSync(envTs) && existsSync(example)) {
    const source = readFileSync(envTs, "utf8");
    const exampleText = readFileSync(example, "utf8");
    const read = new Set(
      [...source.matchAll(/process\.env\.([A-Z0-9_]+)/g)].map((match) => match[1]),
    );
    for (const name of [...read].sort()) {
      if (!new RegExp(`^${name}=`, "m").test(exampleText)) {
        report(example, 10, `src/env.ts reads ${name}, which has no row here`);
      }
    }
  }
  for (const file of allFiles) {
    if (!/\.(ts|tsx|mts|cts)$/.test(file)) continue;
    const relative = path.relative(repoRoot, file);
    if (relative === "src/env.ts") continue;
    if (!relative.startsWith("src/")) continue;
    if (readFileSync(file, "utf8").includes("process.env")) {
      report(file, 10, "reads process.env outside src/env.ts");
    }
  }
}

// Rule 11 — every log entry names how it was verified.
const METHODS = [
  "unit test",
  "browser test",
  "deployed preview",
  "by hand in the browser",
  "read only",
  "not verified",
];
{
  const logDir = path.join(repoRoot, "docs", "log");
  if (existsSync(logDir) && statSync(logDir).isDirectory()) {
    for (const entry of readdirSync(logDir)) {
      if (!entry.endsWith(".md") || entry === "README.md") continue;
      const file = path.join(logDir, entry);
      const text = readFileSync(file, "utf8");
      if (!text.includes("How it was verified")) {
        report(file, 11, 'no "How it was verified" heading');
      }
      if (!METHODS.some((method) => text.toLowerCase().includes(method))) {
        report(file, 11, `names no method from: ${METHODS.join(", ")}`);
      }
    }
  }
}

// Rule 16 — no loading.tsx, no proxy.ts (D-009).
for (const file of allFiles) {
  const relative = path.relative(repoRoot, file);
  if (relative.startsWith("src/app/") && path.basename(file) === "loading.tsx") {
    report(file, 16, "loading.tsx is not used in this project (D-009)");
  }
  if (relative === "proxy.ts") {
    report(file, 16, "proxy.ts is not used in this project (D-009)");
  }
}

// Rule 22 — a TODO or FIXME carries an issue number.
const SELF = path.relative(repoRoot, import.meta.filename);
for (const file of allFiles) {
  if (!/\.(ts|tsx|mts|cts|mjs|cjs|js|jsx|css)$/.test(file)) continue;
  // This file names both markers, in the pattern that looks for them.
  if (path.relative(repoRoot, file) === SELF) continue;
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, index) => {
    const marker = /\b(TODO|FIXME)\b/.exec(line);
    if (marker !== null && !/#\d+/.test(line)) {
      report(file, 22, `line ${index + 1}: ${marker[1]} without a #<number>`);
    }
  });
}

if (reports.length > 0) {
  for (const line of reports.sort()) console.error(line);
  console.error(`\ncheck:rules: ${reports.length} report(s).`);
  process.exit(1);
}

console.log(
  "check:rules: rules 9, 10, 11, 16 and 22 pass. The parser-backed rules (1, 2, 3, 4, 5, 7, 8, 12, 13, 15, 18, 19) and their fixtures arrive with the code they guard — see the header of this file.",
);
