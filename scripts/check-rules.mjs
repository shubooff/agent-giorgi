// pnpm check:rules — the rules script of docs/specs/00-conventions.md section 4.
//
// The full script parses source with oxc-parser and enforces the whole table. It arrives with the
// code each rule guards: rules 1, 12 and 13 with C-1 (schemas), rules 3, 7, 8 and 9 with G-1
// and G-4. Rule 2 arrived with G-3, rule 19 with R-1, rule 15 with the review of batch m1, and
// rules 4, 5 and 18 with A-1 to A-5, each at the text level its own section describes. The
// fixtures under tests/fixtures/rules/<slug>/ and tests/unit/rules.test.ts arrive with them, so
// that each check is proven to still report.
//
// What is here is what can be decided today, from file names and file text alone, with no parser
// and nothing that must exist yet:
//   rule  2  nothing but src/lib/graph/store.ts writes the store, and nothing outside
//            src/lib/graph/ imports the reducer (G-3)
//   rule  4  the AI SDK is imported by src/lib/agent/ and the agent route alone, and run.source is
//            read by the graph's state and the mode badge alone (A-1, A-2)
//   rule  5  resend is imported by src/lib/agent/dispatch.ts alone, dispatchContact is called by
//            src/app/api/contact/route.ts alone, no absolute-URL fetch outside src/lib/agent/, and
//            no recipient inside dispatch.ts comes from a parsed request (A-5)
//   rule 18  no module-level let under src/lib/ outside the two files allowed process state
//   rule  7  no colour literal, gradient or glow blur in CSS or TSX under src/ (G-1)
//   rule 19  NEXT_PUBLIC_E2E is read in src/env.ts alone, and tests/fixtures/ is imported
//            by src/lib/replay/fixture-hook.ts alone (R-1)
//   rule  9  package.json depends on no graph library
//   rule 10  no .env* file in the repository other than .env.example;
//            every variable src/env.ts reads has a row in .env.example
//   rule 11  every docs/log/ entry says "How it was verified" and names a method
//   rule 15  no agent:// memory:// tool:// or eval:// literal under src/ outside the registry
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

// Relative paths this script never reads. The pinned design source and the rendered references are
// byte for byte what the artifacts hold (spec 08 section 2), so a check firing on them would be a
// trap — the files cannot be edited to satisfy it. tests/fixtures/rules/ is the same shape from the
// other side: every file under it is deliberately wrong, and this script is pointed at each folder
// on purpose with `--root` (tests/unit/rules.test.ts), so a repository-wide scan must not see them.
const SKIP_PATHS = new Set(["design/source", "design/reference", "tests/fixtures/rules"]);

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
//    section 1). `blur()` and `drop-shadow()` are allowed only in a `backdrop-filter` declaration;
//    in `filter`, which is how a glow is drawn, either still fails.
//
// Still to come with oxc-parser: narrowing the TSX side to string literals and `style` attributes
// rather than the whole line. Until then a `#rgb` in an `href`, `xlinkHref` or `hash` is skipped as
// the fragment it is, which is the one false positive worth spelling out — the *value* is removed
// from the line and the rest of the line is still tested, because a `style="color:#ff0000"` beside
// an `href` on one line is exactly the case this rule exists for.
const COLOUR_FUNCTIONS = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/;
const HEX = /#[0-9a-fA-F]{3,8}\b/;
// Rule 7 skips "a `#` value in an `href`, `xlinkHref` or `hash`" — the value, not the line it sits
// on. Skipping the whole line let `style="color:#ff0000"` through whenever an `href` shared it, so
// only the value is removed and the rest of the line is still tested. One value per match, never a
// run to the end of the line: `href: x` must not swallow a `#` that comes after it. The forms are
// the attribute (`href="…"`, `href={…}`), the property (`href: "…"`) and the comparison
// (`hash === "…"`), each taking a quoted string, a braced expression or one bare token.
const FRAGMENT_OWNER = String.raw`\b(?:href|xlinkHref|hash)\b`;
const FRAGMENT_OPERAND = String.raw`(?:"[^"]*"|'[^']*'|\x60[^\x60]*\x60|\{[^{}]*\}|[\w$.?!\[\]]+)`;
const FRAGMENT_VALUE = new RegExp(
  `${FRAGMENT_OWNER}\\s*(?:===|!==|==|!=|[:=])\\s*${FRAGMENT_OPERAND}`,
  "g",
);

function withoutFragments(line) {
  return line.replace(FRAGMENT_VALUE, " ");
}
// A `box-shadow` length: px, rem and em, or a bare `0`, which is how a zero offset is normally
// written. Matching only px-suffixed numbers is what let `0 0 24px …` through — the canonical
// spelling of a glow — because the first two of its three lengths carry no unit.
const SHADOW_LENGTH = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:px|rem|em)?$/;
const GLOW_PX = 2;

/** `var(--x, 0 0 4px)` and `rgb(1 2 3)` hold digits that are not this shadow's lengths. */
function withoutCalls(value) {
  let out = value;
  for (let pass = 0; pass < 6; pass += 1) {
    const next = out.replace(/[\w-]*\([^()]*\)/g, " ");
    if (next === out) break;
    out = next;
  }
  return out;
}

/**
 * The blur and spread of each comma-separated shadow, in px. The first two lengths of a shadow are
 * its x and y offsets, which may be any size; the third is the blur radius and the fourth the
 * spread, and either over 2px reads as a glow (rule 7). `rem` and `em` are taken at the root's
 * 16px, which is what `tokens.css` sets.
 */
function shadowBlurRadii(value) {
  return withoutCalls(value)
    .split(",")
    .flatMap((shadow) => {
      const lengths = shadow
        .trim()
        .split(/\s+/)
        .filter((token) => SHADOW_LENGTH.test(token));
      return lengths.slice(2).map((length) => {
        const scale = /rem|em$/.test(length) ? 16 : 1;
        return Math.abs(Number.parseFloat(length)) * scale;
      });
    });
}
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
          if (HEX.test(withoutFragments(line))) {
            report(file, 7, `${at}: a hex colour literal; use a token (var(--color-…))`);
          }
          const shadow = /box-shadow\s*:([^;]*)/.exec(line);
          if (shadow !== null && shadowBlurRadii(shadow[1]).some((px) => px > GLOW_PX)) {
            report(file, 7, `${at}: a box-shadow blur over ${GLOW_PX}px reads as a glow`);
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
        // `filter: drop-shadow(0 0 16px …)` is the other way a glow is drawn, and the one the
        // `blur(` check above never sees. Same carve-out: a `backdrop-filter` may hold it.
        if (/\bdrop-shadow\(/.test(line) && !/backdrop-filter\s*:[^;]*\bdrop-shadow\(/.test(line)) {
          report(file, 7, `${at}: a drop-shadow outside backdrop-filter reads as a glow`);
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

// Rule 15 — URIs live in the registry (spec 00 section 4).
//
// `agent://`, `memory://`, `tool://` and `eval://` appear in `agent.config.ts` and
// `src/lib/content/registry.ts` only; code elsewhere uses the slug and asks the registry
// (`registry.nodeBySlug(slug).uri`) when it needs the URI itself. Matched against the file with its
// comments removed, for the same reason as rule 19: the headers that document this rule name the
// schemes, and a check that fired on its own documentation would be tuned away.
//
// The rule's second half — that a tool name given to the AI SDK or to MCP matches
// `^[a-z][a-z0-9_]*$` — needs the parser to find the registration call, so it arrives with A-1.
const URI_SCHEME = /\b(?:agent|memory|tool|eval):\/\//;
const URI_FILES = new Set(["src/lib/content/registry.ts"]);
{
  for (const file of allFiles) {
    if (!/\.(ts|tsx|mts|cts)$/.test(file)) continue;
    const relative = path.relative(scanRoot, file).split(path.sep).join("/");
    if (!relative.startsWith("src/") || URI_FILES.has(relative)) continue;
    const code = withoutComments(readFileSync(file, "utf8"));
    code.split("\n").forEach((line, index) => {
      const match = URI_SCHEME.exec(line);
      if (match !== null) {
        report(
          file,
          15,
          `line ${index + 1}: the ${match[0]} literal belongs in agent.config.ts; read it from the registry`,
        );
      }
    });
  }
}

// Rule 4 — replay and live emit the same AgentEvent union (A-1, A-2).
//
// Two file-text facts carry it. The AI SDK is imported by `src/lib/agent/` and the agent route
// alone, which is what keeps `ai` out of every client bundle and out of every component; and
// `run.source` — the one field that says which source is running — is read by the graph's own
// state and by the mode badge alone, which is what keeps every other component blind to it.
//
// The rule's third part, that there is one `AgentEvent` type and it is `z.infer` of one schema, is
// rule 12's and the type-checker's.
const SDK_PACKAGES = ["ai", "@ai-sdk/anthropic", "@ai-sdk/react", "@ai-sdk/provider"];
const SDK_IMPORT = new RegExp(
  String.raw`(?:from|import)\s*\(?\s*["'](${SDK_PACKAGES.map((name) =>
    name.replace("/", "\\/"),
  ).join("|")})(?:\/[\w./-]+)?["']`,
);
const SDK_FILES = ["src/lib/agent/", "src/app/api/agent/"];
const RUN_SOURCE = /\brun\.source\b/;
const RUN_SOURCE_FILES = ["src/lib/graph/", "src/components/telemetry/ModeBadge.tsx"];
{
  for (const file of allFiles) {
    if (!/\.(ts|tsx|mts|cts)$/.test(file)) continue;
    const relative = path.relative(scanRoot, file).split(path.sep).join("/");
    if (!relative.startsWith("src/")) continue;
    const code = withoutComments(readFileSync(file, "utf8"));

    if (SDK_IMPORT.test(code) && !SDK_FILES.some((allowed) => relative.startsWith(allowed))) {
      report(
        file,
        4,
        `imports the AI SDK outside ${SDK_FILES.join(" and ")}; the event union is the seam`,
      );
    }
    if (RUN_SOURCE.test(code) && !RUN_SOURCE_FILES.some((one) => relative.startsWith(one))) {
      report(
        file,
        4,
        "reads run.source; only the mode badge may know which source is running (rule 4)",
      );
    }
  }
}

// Rule 5 — write actions go through dispatchContact() only (A-5, D-006, D-018).
//
// Four facts, all decidable from file text. `resend` is imported by the one sender; that sender is
// called by the one route; no absolute-URL `fetch(` lives outside `src/lib/agent/`, so a second
// path to a provider cannot be opened quietly; and inside the sender a recipient is never taken
// from a parsed request. The last one is the whole security story in one line: there is no
// recipient field, and this is what keeps it that way.
const DISPATCH_FILE = "src/lib/agent/dispatch.ts";
const CONTACT_ROUTE = "src/app/api/contact/route.ts";
const RESEND_IMPORT = /(?:from|import)\s*\(?\s*["']resend(?:\/[\w./-]+)?["']/;
const DISPATCH_CALL = /\bdispatchContact\s*\(/;
const ABSOLUTE_FETCH = /\bfetch\s*\(\s*(?:["'`]https?:\/\/|new\s+URL\s*\(\s*["'`]https?:\/\/)/;
// A recipient taken from the request: `to:`, `recipient:` or `email:` whose value names a parsed
// body. `replyTo` is not matched — the visitor's own address belongs there (D-015) — because `\bto`
// cannot match the `To` of `replyTo`.
const RECIPIENT_FROM_INPUT =
  /\b(?:to|recipient|email)\s*:\s*[^,;)}\n]*\b(?:draft|parsed|input|body|request|req)\b/;
{
  for (const file of allFiles) {
    if (!/\.(ts|tsx|mts|cts)$/.test(file)) continue;
    const relative = path.relative(scanRoot, file).split(path.sep).join("/");
    if (!relative.startsWith("src/")) continue;
    const code = withoutComments(readFileSync(file, "utf8"));

    if (RESEND_IMPORT.test(code) && relative !== DISPATCH_FILE) {
      report(file, 5, `imports resend outside ${DISPATCH_FILE}; one function sends`);
    }
    if (DISPATCH_CALL.test(code) && relative !== DISPATCH_FILE && relative !== CONTACT_ROUTE) {
      report(file, 5, `calls dispatchContact outside ${CONTACT_ROUTE}, its one caller`);
    }
    if (ABSOLUTE_FETCH.test(code) && !relative.startsWith("src/lib/agent/")) {
      report(file, 5, "fetches an absolute URL outside src/lib/agent/");
    }
    if (relative === DISPATCH_FILE) {
      code.split("\n").forEach((line, index) => {
        if (RECIPIENT_FROM_INPUT.test(line)) {
          report(
            file,
            5,
            `line ${index + 1}: a recipient taken from the request; it is env.CONTACT_TO and nothing else`,
          );
        }
      });
    }
  }
}

// Rule 18 — no per-request data at module scope (A-1 to A-5).
//
// Vercel serves concurrent requests from one process, so a module-level `let` is state two
// visitors share. Two files are allowed to hold process-wide state and are named here:
// `src/lib/agent/limits.ts`'s in-memory limiter (spec 06 section 5) and
// `src/lib/agent/github.ts`'s hourly memo (spec 04 section 7).
//
// Decided from indentation, which is what a formatter guarantees here: a declaration at column
// zero is at module scope. A mutable module-level *object* is the failure this cannot see, and the
// rule's table says so — that part is a review item.
const MODULE_STATE_FILES = new Set(["src/lib/agent/limits.ts", "src/lib/agent/github.ts"]);
{
  for (const file of allFiles) {
    if (!/\.(ts|tsx|mts|cts)$/.test(file)) continue;
    const relative = path.relative(scanRoot, file).split(path.sep).join("/");
    if (!relative.startsWith("src/lib/") || MODULE_STATE_FILES.has(relative)) continue;
    withoutComments(readFileSync(file, "utf8"))
      .split("\n")
      .forEach((line, index) => {
        if (/^(?:export\s+)?(?:let|var)\s+[\w{[]/.test(line)) {
          report(
            file,
            18,
            `line ${index + 1}: a module-level let; one process serves concurrent requests`,
          );
        }
      });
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
  "check:rules: rules 2, 4, 5, 7, 9, 10, 11, 15, 16, 18, 19 and 22 pass. The parser-backed rules (1, 3, 8, 12, 13) and their fixtures arrive with the code they guard — see the header of this file.",
);
