// pnpm check:rules — the rules script of docs/specs/00-conventions.md section 4.
//
// The full script parses source with oxc-parser and enforces the whole table. It arrives with the
// code each rule guards: rules 1, 12, 13 and 15 with C-1 (schemas), rules 3, 7, 8 and 9 with G-1
// and G-4, rules 4, 5 and 18 with A-1 to A-5. Rule 2 arrived with G-3 and rule 19 with R-1, each
// at the text level its own section describes. The fixtures under tests/fixtures/rules/<slug>/ and tests/unit/rules.test.ts arrive
// with them, so that each check is proven to still report.
//
// What is here is what can be decided today, from file names and file text alone, with no parser
// and nothing that must exist yet:
//   rule  2  nothing but src/lib/graph/store.ts writes the store, and nothing outside
//            src/lib/graph/ imports the reducer (G-3)
//   rule  7  no colour literal, gradient or glow blur in CSS or TSX under src/ (G-1)
//   rule 19  NEXT_PUBLIC_E2E is read in src/env.ts alone, and tests/fixtures/ is imported
//            by src/lib/replay/fixture-hook.ts alone (R-1)
//   rule  9  package.json depends on no graph library
//   rule 10  no .env* file in the repository other than .env.example;
//            every variable src/env.ts reads has a row in .env.example
//   rule 11  every docs/log/ entry says "How it was verified" and names a method
//   rule 16  no loading.tsx under src/app/, no proxy.ts at the root
//   rule 22  no TODO or FIXME without a #<number>
//
// Reports are one line each, `<file>: R<n> <what>`, and the exit code is 1 when there is any.
//
// `--root <dir>` scans another tree instead of the repository, which is how
// tests/unit/rules.test.ts runs this script over the fixtures of tests/fixtures/rules/. The two
// checks that read the repository itself — rule 9's package.json and rule 10's tracked files and
// .env.example — only run at the repository root.

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const repoRoot = path.resolve(import.meta.dirname, "..");
const rootFlag = process.argv.indexOf("--root");
const scanRoot = rootFlag === -1 ? repoRoot : path.resolve(process.argv[rootFlag + 1]);
const atRepoRoot = scanRoot === repoRoot;
const reports = [];

function report(file, rule, message) {
  reports.push(`${path.relative(scanRoot, file)}: R${rule} ${message}`);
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

// Relative paths this script never reads: the pinned design source and the rendered references
// are byte for byte what the artifacts hold (spec 08 section 2), so a check firing on them would
// be a trap — the files cannot be edited to satisfy it.
const SKIP_PATHS = new Set(["design/source", "design/reference"]);

function walk(dir, files = []) {
  if (!existsSync(dir)) return files;
  if (SKIP_PATHS.has(path.relative(scanRoot, dir).split(path.sep).join("/"))) return files;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

const allFiles = walk(scanRoot);

// Rule 7 — colour comes from tokens; no gradients, no glow blurs.
//
// Three carve-outs, and they are the whole list:
//
// 1. `src/app/tokens.css` is generated from the design source and is where the colour literals of
//    the design system legitimately land. `pnpm design:tokens --check` proves it still equals the
//    pinned `tokens.json`, so a literal there cannot be a hand-written colour. It is exempt from
//    the colour-literal and shadow-radius checks and from nothing else.
// 2. The canvas dot grid is a `radial-gradient()` that draws a repeating 1px dot in
//    `--color-grid-dot` (design README, "Shape and space"). A `gradient()` is allowed only on a
//    declaration that names that token, so a decorative gradient fill still fails.
// 3. The dock sits on one static `backdrop-filter: blur()` and nothing else does (spec 07
//    section 1). `blur()` is allowed only in a `backdrop-filter` declaration; in `filter`, which
//    is how a glow is drawn, it still fails.
//
// Still to come with oxc-parser: narrowing the TSX side to string literals and `style` attributes
// rather than the whole line. Until then a `#rgb` in an `href`, `xlinkHref` or `hash` is skipped
// as the fragment it is, which is the one false positive worth spelling out.
const COLOUR_FUNCTIONS = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/;
const HEX = /#[0-9a-fA-F]{3,8}\b/;
const FRAGMENT = /\b(?:href|xlinkHref|hash)\b/;
{
  const roots = ["src/components/", "src/app/", "src/lib/"];
  const GENERATED_TOKENS = "src/app/tokens.css";
  for (const file of allFiles) {
    if (!/\.(css|ts|tsx)$/.test(file)) continue;
    const relative = path.relative(scanRoot, file).split(path.sep).join("/");
    if (!roots.some((root) => relative.startsWith(root))) continue;
    const generated = relative === GENERATED_TOKENS;

    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, index) => {
        const at = `line ${index + 1}`;
        if (!generated) {
          if (COLOUR_FUNCTIONS.test(line)) {
            report(file, 7, `${at}: a colour function; use a token (var(--color-…))`);
          }
          if (HEX.test(line) && !FRAGMENT.test(line)) {
            report(file, 7, `${at}: a hex colour literal; use a token (var(--color-…))`);
          }
          if (/box-shadow\s*:/.test(line)) {
            const radius = /box-shadow\s*:[^;]*/
              .exec(line)[0]
              .match(/-?\d+(?:\.\d+)?px/g)
              ?.slice(2);
            if (radius?.some((length) => Math.abs(Number.parseFloat(length)) > 2) === true) {
              report(file, 7, `${at}: a box-shadow blur over 2px reads as a glow`);
            }
          }
        }
        if (/gradient\(/.test(line) && !line.includes("var(--color-grid-dot)")) {
          report(file, 7, `${at}: a gradient; only the canvas dot grid may use one`);
        }
        // Not a member call: `element.blur()` is the DOM method that drops focus, not a CSS
        // filter. Rule 7 is about CSS, and the table says so — "no `blur(` … in a string,
        // template literal, CSS file or `style` attribute" (spec 00 section 4).
        if (/(?<![.\w])blur\(/.test(line) && !/backdrop-filter\s*:[^;]*\bblur\(/.test(line)) {
          report(file, 7, `${at}: a blur outside backdrop-filter reads as a glow`);
        }
      });
  }
}

// Rule 9 — no graph library.
const GRAPH_LIBRARIES = ["@xyflow/react", "reactflow", "d3", "cytoscape", "elkjs", "dagre"];
if (atRepoRoot) {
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
if (atRepoRoot) {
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
  const envTs = path.join(scanRoot, "src", "env.ts");
  const example = path.join(scanRoot, ".env.example");
  if (atRepoRoot && existsSync(envTs) && existsSync(example)) {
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
    const relative = path.relative(scanRoot, file);
    if (relative === "src/env.ts") continue;
    if (!relative.startsWith("src/")) continue;
    if (readFileSync(file, "utf8").includes("process.env")) {
      report(file, 10, "reads process.env outside src/env.ts");
    }
  }
}

// Rule 2 — the graph store changes only through the reducer, from AgentEvents (G-3).
//
// Two of the rule's three parts are decidable from file text, and they are the two real failure
// modes: a component reaching past `apply` into the store's own setter, and a file outside
// src/lib/graph/ importing `reduce` to run its own transitions. The third part — that store.ts
// exports exactly **one** mutator — needs the parser to tell a mutator from a selector, so it stays
// a review item rather than a check that fires on correct code. The reference assertion that
// `text-delta` and `block`-only state changes nothing lives in tests/unit/reducer.test.ts, which is
// where the rule's table says it belongs.
const STORE_FILE = "src/lib/graph/store.ts";
const REDUCER_IMPORT = /from\s+["'](?:@\/lib\/graph\/reducer|\.\.?\/(?:[\w.-]+\/)*reducer)["']/;
{
  for (const file of allFiles) {
    if (!/\.(ts|tsx|mts|cts)$/.test(file)) continue;
    const relative = path.relative(scanRoot, file).split(path.sep).join("/");
    if (!relative.startsWith("src/")) continue;
    const text = readFileSync(file, "utf8");

    if (relative !== STORE_FILE) {
      text.split("\n").forEach((line, index) => {
        if (/\.setState\s*\(/.test(line)) {
          report(
            file,
            2,
            `line ${index + 1}: writes the store directly; ${STORE_FILE}'s apply(event) is the only mutator`,
          );
        }
      });
    }

    if (!relative.startsWith("src/lib/graph/") && REDUCER_IMPORT.test(text)) {
      report(file, 2, "imports reduce outside src/lib/graph/; apply(event) is the way in");
    }
  }
}

// Rule 19 — the fixture test hook never reaches production (R-1, spec 03 section 7.2).
//
// Two file-text facts carry it. `NEXT_PUBLIC_E2E` is read in src/env.ts and nowhere else, which is
// what keeps the question "do the test routes exist" a build-time constant rather than a read of
// the whole public environment; and `tests/fixtures/` is imported by the hook alone, which is what
// makes the fixture names dead code in a build without the flag. The remaining part of the rule —
// that no fixture name appears in `.next/static/` — needs a build, so it stays the browser suite's
// (tests/e2e/no-fixture-in-prod.spec.ts) and is not pretended to here.
// Both patterns are matched against the file with its comments removed, and the flag only where it
// is actually read — `<something>.NEXT_PUBLIC_E2E`. A spec, a header or an explanation naming the
// variable is how this rule is documented, and a check that fired on the documentation would be
// tuned away within a week.
const FIXTURE_HOOK = "src/lib/replay/fixture-hook.ts";
const FIXTURE_IMPORT = /(?:from|import)\s*\(?\s*["'`][^"'`]*tests\/fixtures\//;
const E2E_READ = /[.[]\s*["']?NEXT_PUBLIC_E2E/;

function withoutComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
}

{
  for (const file of allFiles) {
    if (!/\.(ts|tsx|mts|cts)$/.test(file)) continue;
    const relative = path.relative(scanRoot, file).split(path.sep).join("/");
    if (!relative.startsWith("src/")) continue;
    const code = withoutComments(readFileSync(file, "utf8"));

    if (relative !== "src/env.ts" && E2E_READ.test(code)) {
      report(file, 19, "reads NEXT_PUBLIC_E2E outside src/env.ts; import { e2e } from there");
    }
    if (relative !== FIXTURE_HOOK && FIXTURE_IMPORT.test(code)) {
      report(file, 19, `imports tests/fixtures/ outside ${FIXTURE_HOOK}`);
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
  const logDir = path.join(scanRoot, "docs", "log");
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
  const relative = path.relative(scanRoot, file);
  if (relative.startsWith("src/app/") && path.basename(file) === "loading.tsx") {
    report(file, 16, "loading.tsx is not used in this project (D-009)");
  }
  if (relative === "proxy.ts") {
    report(file, 16, "proxy.ts is not used in this project (D-009)");
  }
}

// Rule 22 — a TODO or FIXME carries an issue number.
const SELF = path.relative(scanRoot, import.meta.filename);
for (const file of allFiles) {
  if (!/\.(ts|tsx|mts|cts|mjs|cjs|js|jsx|css)$/.test(file)) continue;
  // This file names both markers, in the pattern that looks for them.
  if (path.relative(scanRoot, file) === SELF) continue;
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
  "check:rules: rules 2, 7, 9, 10, 11, 16, 19 and 22 pass. The parser-backed rules (1, 3, 4, 5, 8, 12, 13, 15, 18) and their fixtures arrive with the code they guard — see the header of this file.",
);
