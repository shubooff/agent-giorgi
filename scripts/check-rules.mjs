// pnpm check:rules — the rules script of docs/specs/00-conventions.md section 4.
//
// Ported from archive/batch-m1 by B-2, with the changes spec 00 section 4.3 lists for the agent-v18
// restart. The parser-backed checks arrive with the code each one guards: rules 12 and 13 came with
// the schemas (B-3), read from comment-stripped text; rule 8 and rule 9's island list with the
// board (U-2); rule 4 with the runtime (S-1); rules 1, 5 and 18, and rule 4's client-reachability
// half, with S-2 (#116), which fixed the old runtime review's findings L1 and R2; rule 17 with
// #233, once W-3 had added the file it allows. Rule 3 comes with the board's later tasks. There is
// no parser package: `oxc-parser` is not a dependency and the installed TypeScript 7 has no
// compiler API a script can call, so S-2's checks read code through scripts/source-scan.mjs, a
// lexer that blanks comments, literal text and regular expressions and reads every import form
// (spec 00 section 4.1). Each check arrives with its fixture under tests/fixtures/rules/<slug>/,
// and tests/unit/rules.test.ts proves each still reports. Rule 24 is enforced by tests, not here.
//
// What is here is what can be decided from file names, file text and the import graph:
//   rule  1  no `as any`, `as unknown as`, `<any>` or `satisfies any` in TypeScript under src/;
//            a route handler that reads its request body parses it with a schema exported from
//            src/lib/schema/ (guards that read no body may come first)
//   rule  2  nothing but src/lib/run/store.ts and the UI store (src/lib/ui/store.ts) calls
//            .setState(, nothing outside src/lib/run/ imports the reducer, and the UI store
//            imports nothing from src/lib/run/ and no event schema
//   rule  4  `ai` and `@ai-sdk/*` are imported only under src/lib/agent/ and by
//            src/app/api/agent/route.ts, and by no module a 'use client' file reaches through
//            a value import; `useRunMode` is read only by ReplayBadge.tsx (S-1); an import the
//            source scanner missed and its backstop found is reported (b-19, correctness 7)
//   rule  5  `resend` is imported by src/lib/agent/dispatch.ts alone; the sender's module is
//            imported and dispatchContact named by src/app/api/contact/route.ts alone; no
//            absolute URL literal under src/ but URL_ALLOWED's, by file and value; no fetch(
//            or new Request( of a value that is not a literal (or a template of a path on this
//            origin), and the global fetch passed as a value only by
//            src/lib/contact/endpoint.ts; no load the scanner cannot read; the sender never
//            takes a recipient from a parsed request
//   rule  7  no colour literal, gradient, blur, drop-shadow or glow-sized box-shadow in CSS or
//            TS/TSX under src/, with one carve-out: the generated src/app/tokens.css; the colour
//            checks skip comments, where `#142` is an issue reference (rule 22)
//   rule  8  outside src/lib/motion/ and the generated src/app/tokens.css, no duration or easing
//            literal in a transition or animation declaration (CSS, or a style property in
//            TS/TSX); no Tailwind duration-<n>, delay-<n>, duration-[…], delay-[…] or ease-[…];
//            no numeric duration, delay or easing in an animate( options argument; no <animate,
//            <animateMotion or <set element in TSX; no requestAnimationFrame under src/components/
//   rule  9  package.json depends on no graph, canvas or chart library; no <canvas element in
//            TSX and no getContext( under src/; 'use client' only in the island files of spec 02
//            section 4.2, which CLIENT_FILES below repeats
//   rule 10  no .env* file in the repository other than .env.example;
//            every variable src/env.ts reads has a row in .env.example;
//            in every code file under src/ (.js and .mjs too): no process.env outside
//            src/env.ts; process, globalThis and global used only as `<name>.<member>` (or
//            `typeof`, `declare global`), never `[…]`, `globalThis.process` or a value (an
//            alias, a destructuring, an argument such as Reflect.get's, an array); nothing
//            imports process or node:process
//   rule 11  every docs/log/ entry says "How it was verified" and names a method
//   rule 12  no interface X or type X = { under src/ when XSchema is exported from src/lib/schema/
//   rule 13  under src/lib/schema/ and in src/lib/agent/tools.ts, every z.object( is closed by
//            .strict(); no z.looseObject(, .passthrough(, .catchall( or z.any(; no z.unknown(
//            except ToolCallInputSchema in src/lib/schema/event.ts
//   rule 15  no agent:// or eval:// literal under src/ outside src/lib/content/registry.ts
//   rule 16  no loading.tsx under src/app/, no proxy.ts at the root
//   rule 17  dangerouslySetInnerHTML (the word in code, a literal holding it, or its `__html`
//            value) in src/components/shell/JsonLd.tsx alone
//   rule 18  at module scope under src/lib/ and in route handler files, no `let` or `var` and no
//            `const` holding an empty mutable collection unless typed read-only; the replay
//            player's play count is exempt while no route handler reaches it, and the `let
//            current` of src/lib/agent/limits.ts by name (D-076); a file the source scanner
//            cannot read is reported, because its module scope is then unknown
//   rule 19  NEXT_PUBLIC_E2E is read in src/env.ts alone, and tests/fixtures/ is imported
//            by src/lib/replay/fixture-states.ts alone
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
import {
  globFiles,
  importsOf,
  isJsxFile,
  lineAt,
  maskSource,
  moduleGraph,
  readAliases,
  resolveImport,
  tokensOf,
} from "./source-scan.mjs";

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
// .claude/worktrees/ holds other checkouts of this repository, with their own work in progress.
const SKIP_PATHS = new Set([
  "design/source",
  "design/reference",
  "tests/fixtures/rules",
  ".claude/worktrees",
]);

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
// One carve-out, and it is the whole list: `src/app/tokens.css` is generated from the design
// source and is where the colour literals of the design system legitimately land.
// `pnpm design:tokens --check` proves it still equals the pinned `tokens.json`, so a literal there
// cannot be a hand-written colour. It is exempt from the colour-literal and shadow-radius checks
// and from nothing else. The graph design's dot-grid gradient and the dock's backdrop blur were
// carve-outs too; v18 has no dock, and a dot grid, if the pinned design keeps one, is drawn
// without a gradient (spec 00 section 4.3), so both now fail like any other gradient or blur.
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

    // Comments are blanked first, newlines kept so the line numbers stay right: rule 22 requires a
    // `#<issue>` on every TODO, and `// TODO #142` is an issue reference, not a hex colour.
    withoutCommentsKeepingLines(readFileSync(file, "utf8"))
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
        if (/gradient\(/.test(line)) {
          report(file, 7, `${at}: a gradient; rule 7 allows none`);
        }
        // Not a member call: `element.blur()` is the DOM method that drops focus, not a CSS
        // filter. Rule 7 is about CSS, and the table says so — "no `blur(` … in a string,
        // template literal, CSS file or `style` attribute" (spec 00 section 4).
        if (/(?<![.\w])blur\(/.test(line)) {
          report(file, 7, `${at}: a blur reads as a glow`);
        }
        // `filter: drop-shadow(0 0 16px …)` is the other way a glow is drawn, and the one the
        // `blur(` check above never sees.
        if (/\bdrop-shadow\(/.test(line)) {
          report(file, 7, `${at}: a drop-shadow reads as a glow`);
        }
      });
  }
}

// Rule 9 — no graph, canvas or chart library; the page is server-rendered HTML and SVG (D-027).
// The list is spec 00 section 4.2's, and a trailing `/*` or `-*` is a scope or a family.
const VISUAL_LIBRARIES = [
  "@xyflow/react",
  "reactflow",
  "d3",
  "d3-*",
  "cytoscape",
  "elkjs",
  "dagre",
  "three",
  "@react-three/*",
  "pixi.js",
  "konva",
  "react-konva",
  "fabric",
  "chart.js",
  "react-chartjs-2",
  "recharts",
  "echarts",
  "@visx/*",
  "victory",
  "@nivo/*",
  "plotly.js",
  "vega",
  "vega-lite",
];

function isVisualLibrary(name) {
  return VISUAL_LIBRARIES.some((entry) =>
    entry.endsWith("*") ? name.startsWith(entry.slice(0, -1)) : name === entry,
  );
}

if (atRepoRoot) {
  const manifestPath = path.join(repoRoot, "package.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const declared = Object.keys({
    ...manifest.dependencies,
    ...manifest.devDependencies,
    ...manifest.optionalDependencies,
  });
  for (const name of declared) {
    if (isVisualLibrary(name)) {
      report(manifestPath, 9, `depends on the graph, canvas or chart library ${name} (D-027)`);
    }
  }
}

// Rule 9's file half: no `<canvas` element in TSX and no `getContext(` under src/. Matched with
// comments removed, so a header explaining the rule does not report itself.
{
  for (const file of allFiles) {
    if (!/\.(ts|tsx|mts|cts)$/.test(file)) continue;
    const relative = path.relative(scanRoot, file).split(path.sep).join("/");
    if (!relative.startsWith("src/")) continue;
    const code = withoutComments(readFileSync(file, "utf8"));
    code.split("\n").forEach((line, index) => {
      if (relative.endsWith(".tsx") && /<canvas\b/.test(line)) {
        report(file, 9, `line ${index + 1}: a <canvas> element; the board is HTML and SVG (D-027)`);
      }
      if (/\bgetContext\s*\(/.test(line)) {
        report(
          file,
          9,
          `line ${index + 1}: getContext( draws on a canvas; the board is HTML and SVG`,
        );
      }
    });
  }
}

// Rule 9's island half: `'use client'` appears only in the files spec 02 section 4.2 lists, so
// client code stays the run's islands and everything else renders on the server. The list is the
// spec's File column, repeated here because a test cannot read a spec; a new island changes both.
const CLIENT_FILES = new Set([
  "src/lib/run/store.ts",
  "src/lib/ui/store.ts",
  "src/lib/run/answer.ts",
  "src/components/board/RunAttributes.tsx",
  "src/components/shell/RunStateLabel.tsx",
  "src/components/shell/ReplayBadge.tsx",
  "src/components/board/ContextCardState.tsx",
  "src/components/board/GateState.tsx",
  "src/components/board/LoopState.tsx",
  "src/components/board/ToolCardState.tsx",
  "src/components/board/RunTimeline.tsx",
  "src/components/board/Wires.tsx",
  "src/components/board/LiveRegion.tsx",
  "src/components/drawer/AnswerPane.tsx",
  "src/components/drawer/TracePane.tsx",
  "src/components/drawer/DrawerTabs.tsx",
  "src/components/drawer/CopyButton.tsx",
  "src/components/drawer/McpReplay.tsx",
  "src/components/ask/AskBox.tsx",
  "src/components/shell/BootOverlay.tsx",
  "src/components/shell/BootReplay.tsx",
  "src/components/replay/RunPlayer.tsx",
  "src/components/replay/FixtureRunner.tsx",
  "src/components/shell/trace-meta.ts",
  "src/lib/replay/stage-store.ts",
]);
const USE_CLIENT = /^\s*["']use client["']/m;
{
  for (const file of allFiles) {
    if (!/\.(ts|tsx|mts|cts|js|jsx|mjs)$/.test(file)) continue;
    const relative = path.relative(scanRoot, file).split(path.sep).join("/");
    if (!relative.startsWith("src/") || CLIENT_FILES.has(relative)) continue;
    if (USE_CLIENT.test(withoutComments(readFileSync(file, "utf8")))) {
      report(file, 9, "'use client' outside the island files of spec 02 section 4.2");
    }
  }
}

// Rule 8 — durations and easings come from the motion tokens (spec 00 section 4).
//
// A token is a custom property (`var(--duration-fast)`, `var(--ease-standard)`) in CSS, the
// Tailwind form `duration-(--duration-fast)` in a class, or `tokens.duration.fast` from
// src/lib/motion/tokens.ts in code. What this catches is the literal written instead: `200ms` or
// `ease-in-out` in a transition or in a custom property a transition could read, `duration-300` or
// `ease-[cubic-bezier(…)]` in a class name or a stylesheet's `@apply`, and `{ duration: 300 }` in an
// animate( call. A template literal's `${…}` is code, not a literal, so
// `` `opacity ${tokens.duration.fast}ms ${tokens.ease.standard}` `` is the token form. `transition: none` and `animation: none` are not
// literals, which is how globals.css's reduced-motion rule is written. Read from text with
// comments removed, so a header naming `duration-300` does not report itself.
const MOTION_EXEMPT = (relative) =>
  relative.startsWith("src/lib/motion/") || relative === "src/app/tokens.css";
const MOTION_PROPERTY = /(?:^|[\s;{])((?:transition|animation)(?:-[a-z-]+)?)\s*:([^;}]*)/g;
const CUSTOM_PROPERTY = /(?:^|[\s;{])(--[\w-]+)\s*:([^;}]*)/g;
const APPLY = /@apply\s+([^;}]*)/g;
const STYLE_PROPERTY = /\b((?:transition|animation)(?:[A-Z]\w*)?)\s*:\s*(["'`])([^"'`]*)\2/g;
const DURATION_LITERAL = /(?<![\w.-])(?:\d+\.?\d*|\.\d+)m?s\b/;
const EASING_LITERAL =
  /\b(?:cubic-bezier|steps|linear)\(|(?<![\w.-])(?:ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end)(?![\w-])/;
const TAILWIND_MOTION = /(?<![\w-])(?:(?:duration|delay)-(?:\d|\[)|ease-\[)/;
const SMIL = /<(?:animate|animateMotion|animateTransform|set)\b/;

/**
 * A declaration's value with its plain var(--name) calls and its template literal's `${…}`
 * interpolations removed: a token's name, and code that reads one, are not literals.
 * A fallback is kept and tested, so `var(--duration-fast, 120ms)` still reports its 120ms.
 */
function withoutVars(value) {
  return value.replace(/var\(\s*--[\w-]+\s*\)/g, " ").replace(/\$\{[^}]*\}/g, " ");
}

function motionLiteral(value) {
  const bare = withoutVars(value);
  if (DURATION_LITERAL.test(bare)) return "a duration literal";
  if (EASING_LITERAL.test(bare)) return "an easing literal";
  return null;
}

{
  for (const file of allFiles) {
    if (!/\.(css|ts|tsx|mts|cts)$/.test(file)) continue;
    const relative = path.relative(scanRoot, file).split(path.sep).join("/");
    if (!relative.startsWith("src/") || MOTION_EXEMPT(relative)) continue;
    const code = withoutCommentsKeepingLines(readFileSync(file, "utf8"));

    if (file.endsWith(".css")) {
      // A custom property holding a literal is checked like a transition: a transition that reads
      // it through var() would otherwise carry the literal past the check.
      for (const pattern of [MOTION_PROPERTY, CUSTOM_PROPERTY]) {
        for (const match of code.matchAll(pattern)) {
          const why = motionLiteral(match[2]);
          if (why !== null) {
            report(
              file,
              8,
              `line ${lineOf(code, match.index)}: ${why} in ${match[1]}; use a motion token (var(--duration-…), var(--ease-…))`,
            );
          }
        }
      }
      for (const match of code.matchAll(APPLY)) {
        if (TAILWIND_MOTION.test(match[1])) {
          report(
            file,
            8,
            `line ${lineOf(code, match.index)}: a Tailwind duration, delay or easing literal in @apply; use duration-(--duration-…) or ease-(--ease-…)`,
          );
        }
      }
      continue;
    }

    code.split("\n").forEach((line, index) => {
      const at = `line ${index + 1}`;
      for (const match of line.matchAll(STYLE_PROPERTY)) {
        const why = motionLiteral(match[3]);
        if (why !== null) report(file, 8, `${at}: ${why} in ${match[1]}; use a motion token`);
      }
      if (TAILWIND_MOTION.test(line)) {
        report(
          file,
          8,
          `${at}: a Tailwind duration, delay or easing literal; use duration-(--duration-…) or ease-(--ease-…)`,
        );
      }
      if (relative.endsWith(".tsx") && SMIL.test(line)) {
        report(
          file,
          8,
          `${at}: an SVG animation element; animate with CSS or the Web Animations API (D-010)`,
        );
      }
      if (relative.startsWith("src/components/") && /\brequestAnimationFrame\b/.test(line)) {
        report(
          file,
          8,
          `${at}: requestAnimationFrame in a component; use CSS or the Web Animations API`,
        );
      }
    });

    // animate( and .animate( — the options object (or a bare number) after the keyframes.
    for (const match of code.matchAll(/\banimate\s*\(/g)) {
      const open = match.index + match[0].length - 1;
      const end = closingParen(code, open);
      const args = code.slice(open, end === -1 ? undefined : end);
      if (
        /\b(?:duration|delay|endDelay)\s*:\s*[\d.]/.test(args) ||
        /\beasing\s*:\s*["'`]/.test(args) ||
        /,\s*\d[\d.]*\s*\)$/.test(args)
      ) {
        report(
          file,
          8,
          `line ${lineOf(code, match.index)}: a numeric duration, delay or easing in animate(; read it from src/lib/motion/tokens.ts`,
        );
      }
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
  // The code half — process.env read in src/env.ts alone — reads code through the source scanner,
  // so it is below, after the scanner's helpers.
}

// Rule 2 — run state changes only through the reducer, from AgentEvents; UI state is separate.
//
// The parts decidable from file text are the real failure modes: a component reaching past
// `apply` into the run store's own setter, a file outside src/lib/run/ importing `reduce` to run
// its own transitions, and the UI store (spec 02 section 9.2) reaching into run state, which is
// how telemetry would leak into state that is not derived from events. The UI store is written
// directly by components, so it is the one other file that may call `.setState(`. That store.ts
// exports exactly **one** mutator needs the parser to tell a mutator from a selector, so it stays a
// review item rather than a check that fires on correct code; the reference assertion that
// `text-delta` and `block` change nothing lives in tests/unit/reducer.test.ts (U-3).
const RUN_STORE_FILE = "src/lib/run/store.ts";
const UI_STORE_FILE = "src/lib/ui/store.ts";
const REDUCER_IMPORT = /from\s+["'](?:@\/lib\/run\/reducer|\.\.?\/(?:[\w.-]+\/)*reducer)["']/;
const RUN_IMPORT =
  /from\s+["'](?:@\/lib\/run(?:\/[^"']*)?|(?:\.\.\/)+(?:lib\/)?run(?:\/[^"']*)?)["']/;
const EVENT_SCHEMA_IMPORT =
  /from\s+["'](?:@\/lib\/schema\/event|(?:\.\.\/)+(?:lib\/)?schema\/event)["']|\bAgentEvent(?:Schema)?\b/;
{
  for (const file of allFiles) {
    if (!/\.(ts|tsx|mts|cts)$/.test(file)) continue;
    const relative = path.relative(scanRoot, file).split(path.sep).join("/");
    if (!relative.startsWith("src/")) continue;
    const code = withoutComments(readFileSync(file, "utf8"));

    if (relative !== RUN_STORE_FILE && relative !== UI_STORE_FILE) {
      code.split("\n").forEach((line, index) => {
        if (/\.setState\s*\(/.test(line)) {
          report(
            file,
            2,
            `line ${index + 1}: writes a store directly; ${RUN_STORE_FILE}'s apply(event) is the only run mutator`,
          );
        }
      });
    }

    if (!relative.startsWith("src/lib/run/") && REDUCER_IMPORT.test(code)) {
      report(file, 2, "imports reduce outside src/lib/run/; apply(event) is the way in");
    }

    if (relative === UI_STORE_FILE) {
      if (RUN_IMPORT.test(code)) {
        report(file, 2, "the UI store imports from src/lib/run/; it holds no run state");
      }
      if (EVENT_SCHEMA_IMPORT.test(code)) {
        report(file, 2, "the UI store names the event schema; it never holds telemetry");
      }
    }
  }
}

// Rule 19 — the test-only state route and /e2e/states never reach a build without the flag
// (D-032, spec 03 section 9).
//
// Two file-text facts carry it. `NEXT_PUBLIC_E2E` is read in src/env.ts and nowhere else, which is
// what keeps the question "do the test routes exist" a build-time constant rather than a read of
// the whole public environment; and `tests/fixtures/` is imported by the state module alone, which
// is what makes the fixture names dead code in a build without the flag. That the module's body
// sits inside the flag check needs the parser and is a review item until it arrives. The build
// half — the flag not inlined as on, the routes answering 404, `/?state=answer` serving the idle
// page — needs a build, so it is `pnpm check:routes` (scripts/check-no-test-routes.mjs).
// Both patterns are matched against the file with its comments removed, and the flag only where it
// is actually read — `<something>.NEXT_PUBLIC_E2E`. A spec, a header or an explanation naming the
// variable is how this rule is documented, and a check that fired on the documentation would be
// tuned away within a week.
const FIXTURE_HOOK = "src/lib/replay/fixture-states.ts";
const FIXTURE_IMPORT = /(?:from|import)\s*\(?\s*["'`][^"'`]*tests\/fixtures\//;
const E2E_READ = /[.[]\s*["']?NEXT_PUBLIC_E2E/;

function withoutComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
}

/** withoutComments, but a block comment keeps its newlines so per-line reports keep their numbers. */
function withoutCommentsKeepingLines(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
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

// Rule 15 — the URI strings shown on screen live in the config and the registry (spec 00 section 4).
//
// `agent://` and `eval://` appear in `agent.config.ts` and `src/lib/content/registry.ts` only; code
// elsewhere reads them from the registry. `memory://` and `tool://` belonged to the graph's nodes
// and are no longer the rule's (spec 00 section 4.3). Matched against the file with its comments
// removed, for the same reason as rule 19: the headers that document this rule name the schemes,
// and a check that fired on its own documentation would be tuned away.
//
// The rule's other clause — no literal tool name under src/components/ or src/app/ — needs the six
// names from B-5's registry, so it arrives with B-5.
const URI_SCHEME = /\b(?:agent|eval):\/\//;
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

// Rule 12 — one schema source (spec 00 section 4). Every shared type is `z.infer` of a schema in
// src/lib/schema/, so a declared `interface X` or `type X = {` under src/ fails when `XSchema` is
// exported from there: it restates the schema's shape and drifts from it. A type that names no
// schema, such as a component's props, is not the rule's.
//
// Read from the text with comments removed, which is enough for these two declaration forms; the
// parser-backed version (oxc-parser, spec 00 section 4.1) can replace it without changing a fixture.
const SCHEMA_DIR = "src/lib/schema/";
const EXPORTED_SCHEMA = /\bexport\s+const\s+([A-Z]\w*)Schema\b/g;
const RESTATED_TYPE =
  /^\s*(?:export\s+)?(?:declare\s+)?(?:interface\s+([A-Z]\w*)\b|type\s+([A-Z]\w*)\s*(?:<[^=]*>)?\s*=\s*\{)/;
{
  const schemaNames = new Set();
  for (const file of allFiles) {
    const relative = path.relative(scanRoot, file).split(path.sep).join("/");
    if (!relative.startsWith(SCHEMA_DIR) || !relative.endsWith(".ts")) continue;
    for (const match of withoutComments(readFileSync(file, "utf8")).matchAll(EXPORTED_SCHEMA)) {
      schemaNames.add(match[1]);
    }
  }
  for (const file of allFiles) {
    if (!/\.(ts|tsx|mts|cts)$/.test(file)) continue;
    const relative = path.relative(scanRoot, file).split(path.sep).join("/");
    if (!relative.startsWith("src/")) continue;
    withoutComments(readFileSync(file, "utf8"))
      .split("\n")
      .forEach((line, index) => {
        const match = RESTATED_TYPE.exec(line);
        const name = match?.[1] ?? match?.[2];
        if (name !== undefined && schemaNames.has(name)) {
          report(
            file,
            12,
            `line ${index + 1}: ${name} restates ${name}Schema; use z.infer<typeof ${name}Schema> from ${SCHEMA_DIR}`,
          );
        }
      });
  }
}

// Rule 13 — boundary schemas are strict (spec 00 section 4). Under src/lib/schema/ and in the tool
// definitions, every `z.object(` is closed by `.strict()` (z.strictObject is the spelling this
// project uses), and nothing is loosened with `z.looseObject(`, `.passthrough(`, `.catchall(` or
// `z.any(`. `z.unknown(` is forbidden with one carve-out, known by name: `ToolCallInputSchema` in
// src/lib/schema/event.ts, the tool-call event's `input`, which keeps what the model sent and is
// re-parsed by the tool's own input schema before anything reads it (spec 01 section 1.5).
//
// From the text with comments removed. What needs the parser stays a review item until oxc-parser
// arrives: a schema imported under another name, or built from a variable object.
const STRICT_ROOTS = [SCHEMA_DIR, "src/lib/agent/tools.ts"];
const UNKNOWN_CARVE_OUT = { file: "src/lib/schema/event.ts", name: "ToolCallInputSchema" };
const LOOSENERS = [
  [/\bz\s*\.\s*looseObject\s*\(/, "z.looseObject( lets unknown keys through"],
  [/\.\s*passthrough\s*\(/, ".passthrough( lets unknown keys through"],
  [/\.\s*catchall\s*\(/, ".catchall( lets unknown keys through"],
  [/\bz\s*\.\s*any\s*\(/, "z.any( accepts anything (rule 1)"],
];

/** The index just past the parenthesis that closes the one opened at `open`, or -1. */
function closingParen(code, open) {
  let depth = 0;
  for (let at = open; at < code.length; at += 1) {
    if (code[at] === "(") depth += 1;
    else if (code[at] === ")") {
      depth -= 1;
      if (depth === 0) return at + 1;
    }
  }
  return -1;
}

function lineOf(code, offset) {
  return code.slice(0, offset).split("\n").length;
}

{
  for (const file of allFiles) {
    if (!/\.(ts|mts|cts)$/.test(file)) continue;
    const relative = path.relative(scanRoot, file).split(path.sep).join("/");
    if (!STRICT_ROOTS.some((root) => relative === root || relative.startsWith(root))) continue;
    const code = withoutComments(readFileSync(file, "utf8"));

    for (const match of code.matchAll(/\bz\s*\.\s*object\s*\(/g)) {
      const end = closingParen(code, match.index + match[0].length - 1);
      const strict = end !== -1 && /^\s*\.\s*strict\s*\(\s*\)/.test(code.slice(end));
      if (!strict) {
        report(
          file,
          13,
          `line ${lineOf(code, match.index)}: z.object( is not strict; use z.strictObject(`,
        );
      }
    }
    for (const [pattern, why] of LOOSENERS) {
      for (const match of code.matchAll(new RegExp(pattern, "g"))) {
        report(file, 13, `line ${lineOf(code, match.index)}: ${why}`);
      }
    }
    for (const match of code.matchAll(/\bz\s*\.\s*unknown\s*\(/g)) {
      const lineStart = code.lastIndexOf("\n", match.index) + 1;
      const before = code.slice(lineStart, match.index);
      const carvedOut =
        relative === UNKNOWN_CARVE_OUT.file &&
        new RegExp(`\\b${UNKNOWN_CARVE_OUT.name}\\s*=\\s*$`).test(before);
      if (!carvedOut) {
        report(
          file,
          13,
          `line ${lineOf(code, match.index)}: z.unknown( outside ${UNKNOWN_CARVE_OUT.name}, rule 13's one carve-out`,
        );
      }
    }
  }
}

// The checks below read code through scripts/source-scan.mjs (S-2, #116): comments, literal text
// and regular-expression bodies blanked, so a header or a string naming a pattern is not the
// pattern, and every import form read from what is left. `oxc-parser` is not a dependency and the
// installed TypeScript 7 has no compiler API for a script, so this is the "parser" of spec 00
// section 4.1 until one is added; the fixtures prove what it catches.
const CODE_FILE = /\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;
const TS_FILE = /\.(?:ts|tsx|mts|cts)$/;
const rel = (file) => path.relative(scanRoot, file).split(path.sep).join("/");
const sourceCache = new Map();
function source(file) {
  let entry = sourceCache.get(file);
  if (entry === undefined) {
    const text = readFileSync(file, "utf8");
    entry = { text, masked: maskSource(text, { jsx: isJsxFile(file) }), imports: null };
    sourceCache.set(file, entry);
  }
  return entry;
}
function importsIn(file) {
  const entry = source(file);
  entry.imports ??= importsOf(entry.text, { jsx: isJsxFile(file) });
  return entry.imports;
}
const srcCode = allFiles.filter((file) => CODE_FILE.test(file) && rel(file).startsWith("src/"));
const aliases = readAliases(scanRoot);
const ROUTE_FILE = /^src\/app\/(?:.+\/)?route\.(?:ts|tsx|js|mjs)$/;
const routeFiles = srcCode.filter((file) => ROUTE_FILE.test(rel(file)));
const isSdk = (specifier) =>
  specifier === "ai" || specifier.startsWith("ai/") || specifier.startsWith("@ai-sdk/");

// The offset of each `{` and `}` of code, so a match can be placed at module scope or inside a
// block. Template substitutions keep their braces in the masked text, so they balance.
function depthAt(code) {
  const depth = new Int32Array(code.length + 1);
  let current = 0;
  for (let k = 0; k < code.length; k += 1) {
    depth[k] = current;
    if (code[k] === "{") current += 1;
    else if (code[k] === "}") current = Math.max(0, current - 1);
  }
  depth[code.length] = current;
  return depth;
}

/** The body of a block that starts at or after `from`: [open, close] offsets of its braces. */
function blockAfter(code, from) {
  const open = code.indexOf("{", from);
  if (open === -1) return null;
  let depth = 0;
  for (let k = open; k < code.length; k += 1) {
    if (code[k] === "{") depth += 1;
    else if (code[k] === "}") {
      depth -= 1;
      if (depth === 0) return [open, k];
    }
  }
  return null;
}

/** The offset just after the `)` that closes the `(` at `open`. */
function afterParens(code, open) {
  let depth = 0;
  for (let k = open; k < code.length; k += 1) {
    if (code[k] === "(") depth += 1;
    else if (code[k] === ")") {
      depth -= 1;
      if (depth === 0) return k + 1;
    }
  }
  return code.length;
}

// Rule 1 — zero `any`; every boundary is Zod-validated (spec 00 section 4). The lint half is
// oxlint's `typescript/no-explicit-any`; the script half is what lint does not see: the casts that
// launder a value past the types (`as unknown as`), and the request body of a route handler read
// without a schema.
//
// The handler clause, as the table's "first statement" became (S-2): a handler that reads its
// request body (`.json()`, `.text()`, `.formData()`, `.arrayBuffer()`, `.blob()`, `.bytes()` with
// no argument) parses it with `<Name>Schema.parse(` or `.safeParse(` of a schema exported from
// src/lib/schema/. The statements before it may be guards that read no body — the live switch and
// the deployed guard of spec 04 section 2, `checkBotId()` of section 8 — because those answer to a
// stronger rule than "parse first" (the old runtime's log of 2026-11-28 raised it). That the parsed
// value is the only thing used afterwards is still a review item.
const ANY_CASTS = [
  [/\bas\s+any\b/, "`as any`"],
  [/\bas\s+unknown\s+as\b/, "`as unknown as`"],
  [/<\s*any\s*>/, "`<any>`"],
  [/\bsatisfies\s+any\b/, "`satisfies any`"],
];
const HANDLER =
  /\bexport\s+(?:async\s+function\s+|function\s+|const\s+)(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g;
const BODY_READ = /\.\s*(?:json|text|formData|arrayBuffer|blob|bytes)\s*\(\s*\)/;
const SCHEMA_PARSE =
  /\b([A-Z]\w*Schema)\s*\.\s*(?:safeParse|parse|safeParseAsync|parseAsync)\s*\(/g;
{
  const schemaNames = new Set();
  for (const file of allFiles) {
    const relative = rel(file);
    if (!relative.startsWith("src/lib/schema/") || !TS_FILE.test(relative)) continue;
    for (const match of source(file).masked.code.matchAll(EXPORTED_SCHEMA)) {
      schemaNames.add(match[1]);
    }
  }
  for (const file of srcCode) {
    if (!TS_FILE.test(file)) continue;
    const { text, masked } = source(file);
    for (const [pattern, name] of ANY_CASTS) {
      const match = new RegExp(pattern.source, "g").exec(masked.code);
      if (match !== null) {
        report(
          file,
          1,
          `line ${lineAt(text, match.index)}: ${name} hides a value from the types; parse it with its schema`,
        );
      }
    }
  }
  for (const file of routeFiles) {
    const { text, masked } = source(file);
    const code = masked.code;
    for (const match of code.matchAll(HANDLER)) {
      const paren = code.indexOf("(", match.index + match[0].length);
      const block = paren === -1 ? null : blockAfter(code, afterParens(code, paren));
      if (block === null) continue;
      const body = code.slice(block[0], block[1]);
      if (!BODY_READ.test(body)) continue;
      const parsed = [...body.matchAll(SCHEMA_PARSE)].some((m) =>
        schemaNames.has(m[1].slice(0, -"Schema".length)),
      );
      if (!parsed) {
        report(
          file,
          1,
          `line ${lineAt(text, match.index)}: ${match[1]} reads its request body without parsing it with a schema from src/lib/schema/`,
        );
      }
    }
  }
}

// Rule 4 — replay and live emit the same union, and the SDK stays on the server (spec 00 section 4).
//
// Two facts read through the source scanner: `ai`, `ai/<path>` and `@ai-sdk/<package>` are
// imported only under src/lib/agent/ and by src/app/api/agent/route.ts, so the SDK never reaches a
// client bundle and no component can tell a live run by its source; and the run's mode is read
// through `useRunMode` by src/components/shell/ReplayBadge.tsx alone (its definition in
// src/lib/run/store.ts is not a read). Every import form the scanner reads counts, `import.meta.glob`
// and `module.require` included. It was a regular expression over the text with its comments
// removed, which read `https://` in JSX text as a comment and lost the rest of the line (review of
// batch b-19, finding L1); the scanner reads JSX.
const AI_SDK_HOMES = (relative) =>
  relative.startsWith("src/lib/agent/") || relative === "src/app/api/agent/route.ts";
const MODE_READERS = new Set(["src/components/shell/ReplayBadge.tsx", "src/lib/run/store.ts"]);
{
  for (const file of srcCode) {
    const relative = rel(file);
    if (AI_SDK_HOMES(relative)) continue;
    const sdk = importsIn(file).find((ref) => ref.specifier !== null && isSdk(ref.specifier));
    if (sdk !== undefined) {
      report(
        file,
        4,
        `line ${sdk.line}: imports the AI SDK outside src/lib/agent/ and src/app/api/agent/route.ts`,
      );
    }
  }
  for (const file of srcCode) {
    if (MODE_READERS.has(rel(file))) continue;
    if (/\buseRunMode\b/.test(source(file).masked.code)) {
      report(file, 4, "reads the run's mode; only ReplayBadge.tsx may (useRunMode)");
    }
  }
}

// Rule 4's second half (finding L1 of the old runtime review): the SDK may be imported under
// src/lib/agent/, but not by a module a client island reaches. The archived matcher carved out the
// whole folder, and the folder holds the client half of the live path, `live-source.ts`, so the one
// import rule 4 is about passed it (the review planted `import { streamText } from "ai"` there).
// The walk starts at every file whose first statement is `'use client'` and follows every import
// form but `import type` / `export type`, which TypeScript erases (a `{ type X }` specifier list is
// kept as a bare import under verbatimModuleSyntax, so it is followed).
{
  const islands = srcCode.filter((file) => USE_CLIENT.test(withoutComments(source(file).text)));
  const graph = moduleGraph(islands, { aliases, root: scanRoot, followTypeOnly: false });
  for (const [file, from] of graph.files) {
    if (!CODE_FILE.test(file)) continue;
    const sdk = importsIn(file).find(
      (ref) => !ref.typeOnly && ref.specifier !== null && isSdk(ref.specifier),
    );
    if (sdk !== undefined) {
      let island = file;
      for (let up = from; up !== null && up !== undefined; up = graph.files.get(up)) island = up;
      report(
        file,
        4,
        `line ${sdk.line}: imports ${sdk.specifier} and is reached from the client island ${rel(island)}, so the SDK would ship to the browser`,
      );
    }
  }
}

// The lexer's backstop (review of batch b-19, correctness finding 7). Every import a file of src/
// makes is read by scripts/source-scan.mjs, and compared with a plain regular expression over the
// file with its comments removed. An import the expression finds and the lexer missed means the
// lexer misread the file, so every check above and below that reads its imports or its code is
// reading the wrong thing: it is reported here, under rule 4, whose client walk is built on those
// imports. (The import is still followed and checked as one.)
for (const file of srcCode) {
  for (const ref of importsIn(file)) {
    if (ref.form !== "backstop") continue;
    report(
      file,
      4,
      `line ${ref.line}: the source scanner missed the import of ${ref.specifier}, which its backstop found; the scanner misread this file`,
    );
  }
}

// Rule 5 — write actions go through dispatchContact() only (spec 00 section 4, D-006, D-018).
//
// Read through the source scanner, under src/:
//
// - `resend` is imported, in any form the scanner reads, by the one sender alone;
// - the sender's module is imported (other than `import type`) and `dispatchContact` named by the
//   sender and the contact route alone, so an alias (`import * as d`, `const send = d.dispatch…`)
//   is the import, not a call the check has to recognise;
// - no string or template literal holds an absolute URL (`https://`, `http://`, `wss://`, `ws://`,
//   or a scheme-relative `//`), so a provider cannot be reached by `fetch`, `globalThis.fetch`, a
//   constant, `new Request(` or `new URL(`; the exemptions, by file and exact value, are listed
//   in URL_ALLOWED with their reasons. A URL that is assembled from parts or read from
//   configuration does not get through either: `fetch` and `new Request(` with an argument that
//   is not a literal are reported (`new URL(` only parses, and src/env.ts parses the site origin
//   with it), and the global `fetch` is not passed around as a value, except by the contact
//   card's poster (src/lib/contact/endpoint.ts), which takes it as an option so its test can
//   stub it;
// - no load the scanner cannot read (a `require` not called by name, `module.require`,
//   `createRequire`, `eval`, `Function`, an `import()` or glob of a non-literal), because whether
//   it loads `resend` cannot be known;
// - inside the sender a recipient is never taken from a parsed request.
//
// The archived matcher exempted all of src/lib/agent/ from the fetch clause, which is the folder
// the sender lives in, and the old review's plant (`fetch("https://api.postmarkapp.com/email")` in
// src/lib/agent/results.ts) passed it. The review of batch b-19 (finding L1) passed
// `globalThis.fetch("https://…")`, `fetch(CONST)`, `fetch(new Request("https://…"))`, an aliased
// `require`, `module.require` and `dispatchContact` through a namespace import.
const DISPATCH_FILE = "src/lib/agent/dispatch.ts";
const CONTACT_ROUTE = "src/app/api/contact/route.ts";
const SENDER_MODULE = /^src\/lib\/agent\/dispatch(?:\.[cm]?[jt]sx?|\/index\.[cm]?[jt]sx?)$/;
const ABSOLUTE_URL = /\b(?:https?|wss?):\/\/|^\/\//i;
// The absolute URL literals src/ holds on purpose, by file and exact value (a template by its text
// before the first `${`), each with its reason. A new one anywhere else fails.
const URL_ALLOWED = new Map([
  // The SVG namespace, which nothing fetches.
  ["src/components/board/Wires.tsx", new Set(["http://www.w3.org/2000/svg"])],
  // JSON-LD's vocabulary, the `@context` every crawler reads as a name, never fetched (spec 05
  // section 4).
  ["src/lib/content/json-ld.ts", new Set(["https://schema.org"])],
  // The model provider's base URL, pinned so the environment cannot redirect the key (security M4
  // of the review of batch b-19, D-065); the AI SDK's client sends to it, not a fetch here.
  ["src/lib/agent/provider.ts", new Set(["https://api.anthropic.com/v1"])],
  // The loopback origins a live request may come from (`http://${host}`), compared, never fetched.
  ["src/lib/agent/request-guard.ts", new Set(["http://", "https://"])],
  // The origins a contact request may come from (`https://${host}`), compared, never fetched (D-066).
  ["src/lib/agent/contact-guard.ts", new Set(["http://", "https://"])],
  // The mail provider's base URL, pinned in the one sender so the environment cannot redirect the
  // key (`RESEND_BASE_URL`, D-066); the Resend client sends to it, not a fetch here.
  ["src/lib/agent/dispatch.ts", new Set(["https://api.resend.com"])],
]);
const FETCH_VALUE_ALLOWED = new Set(["src/lib/contact/endpoint.ts"]);
const GLOBAL_NAMES = new Set(["globalThis", "global", "window", "self"]);
// `to:`, `recipient:` or `email:` whose value names a parsed body. `replyTo` is not matched — the
// visitor's own address belongs there (D-015) — because `\bto` cannot match the `To` of `replyTo`.
const RECIPIENT_FROM_INPUT =
  /\b(?:to|recipient|email)\s*:\s*[^,;)}\n]*\b(?:draft|parsed|input|body|request|req|data)\b/;
{
  const senders = new Set([DISPATCH_FILE, CONTACT_ROUTE]);
  for (const file of srcCode) {
    const relative = rel(file);
    const { text, masked } = source(file);
    for (const ref of importsIn(file)) {
      if (ref.specifier === null) {
        report(
          file,
          5,
          `line ${ref.line}: a ${ref.form} load the scanner cannot read, so whether it loads resend is unknown`,
        );
        continue;
      }
      if (
        (ref.specifier === "resend" || ref.specifier.startsWith("resend/")) &&
        relative !== DISPATCH_FILE
      ) {
        report(
          file,
          5,
          `line ${ref.line}: imports resend outside ${DISPATCH_FILE}; one function sends`,
        );
      }
      if (ref.typeOnly || senders.has(relative)) continue;
      const targets =
        ref.form === "glob"
          ? globFiles(file, ref.specifier, scanRoot)
          : [resolveImport(file, ref.specifier, aliases)]
              .filter((target) => target.kind === "file")
              .map((target) => target.file);
      if (targets.some((target) => SENDER_MODULE.test(rel(target)))) {
        report(
          file,
          5,
          `line ${ref.line}: imports the sender's module; only ${CONTACT_ROUTE} calls dispatchContact`,
        );
      }
    }
    if (!senders.has(relative)) {
      const named = /\bdispatchContact\b/.exec(masked.code);
      if (named !== null) {
        report(
          file,
          5,
          `line ${lineAt(text, named.index)}: names dispatchContact outside ${CONTACT_ROUTE}, its one caller`,
        );
      }
    }
    for (const literal of masked.literals) {
      if (ABSOLUTE_URL.test(literal.value) && !URL_ALLOWED.get(relative)?.has(literal.value)) {
        report(
          file,
          5,
          `line ${lineAt(text, literal.start)}: an absolute URL literal; only the sender reaches a provider, through its client`,
        );
      }
    }
    const tokens = tokensOf(masked);
    tokens.forEach((token, k) => {
      if (token.kind !== "word") return;
      const before = tokens[k - 1];
      const owner = before?.text === "." ? tokens[k - 2] : undefined;
      const global =
        before?.text !== "." || (owner?.kind === "word" && GLOBAL_NAMES.has(owner.text));
      const isFetch = token.text === "fetch" && global;
      const isNew = token.text === "Request" && before?.text === "new";
      if (!isFetch && !isNew) return;
      const name = isFetch ? "fetch" : "new Request";
      if (tokens[k + 1]?.text !== "(") {
        // `typeof fetch` is a type; a key `fetch:` or `fetch?:` is a name.
        const key = tokens[k + 1]?.text === ":" || tokens[k + 1]?.text === "?";
        if (isFetch && before?.text !== "typeof" && !key && !FETCH_VALUE_ALLOWED.has(relative)) {
          report(
            file,
            5,
            `line ${lineAt(text, token.start)}: passes fetch around as a value; call it with a relative literal`,
          );
        }
        return;
      }
      // A literal, or a template whose text starts with one `/`, a path on this origin
      // (`/e2e/fixtures/${name}`); `${host}/emails` is assembled, and goes where `host` says.
      const arg = tokens[k + 2];
      const literal =
        arg?.kind === "literal" &&
        (!arg.literal.substitutions || /^\/(?!\/)/.test(arg.literal.value));
      // `fetch(new Request(…))`: the Request's own argument is read where it stands.
      const nested = isFetch && arg?.text === "new" && tokens[k + 3]?.text === "Request";
      if (!literal && !nested) {
        report(
          file,
          5,
          `line ${lineAt(text, token.start)}: ${name}( of a value that is not a literal, so where it goes cannot be read`,
        );
      }
    });
    if (relative === DISPATCH_FILE) {
      masked.code.split("\n").forEach((line, index) => {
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

// Rule 10's code half — the environment is read through `process.env` in src/env.ts and nowhere
// else (spec 00 section 4). Read through the source scanner over every code file under src/,
// `.js` and `.mjs` included (the review of batch b-19, finding L1, planted a `.mjs`):
//
// - `process` is used only as `process.<name>` (or `typeof process`), and `process.env` only in
//   src/env.ts; anything else — `process[…]`, `[process]`, `f(process)`, `const p = process`,
//   `const { env } = process` — puts process in a value the rule cannot follow;
// - `globalThis` and `global` are used only as `globalThis.<name>` (or `typeof`, or
//   `declare global`), never as `globalThis.process`, `globalThis[…]` or a value
//   (`Reflect.get(globalThis, "process")`, an alias, a destructuring);
// - nothing imports `process` or `node:process`.
//
// `eval` and `Function`, the other ways to name process without the word, are rule 5's unreadable
// loads above.
{
  for (const file of srcCode) {
    const relative = rel(file);
    const { text, masked } = source(file);
    for (const ref of importsIn(file)) {
      if (ref.specifier === "process" || ref.specifier === "node:process") {
        report(file, 10, `line ${ref.line}: imports process (${ref.specifier})`);
      }
    }
    const tokens = tokensOf(masked);
    tokens.forEach((token, k) => {
      if (token.kind !== "word") return;
      const word = token.text;
      if (word !== "process" && word !== "globalThis" && word !== "global") return;
      const before = tokens[k - 1];
      if (before?.text === "." || before?.text === "typeof") return;
      let next = k + 1;
      if (tokens[next]?.text === "?" && tokens[next + 1]?.text === ".") next += 1;
      const line = lineAt(text, token.start);
      if (word === "global" && before?.text === "declare" && tokens[k + 1]?.text === "{") return;
      if (word === "global" && tokens[k + 1]?.text === ":" && /^[{,]$/.test(before?.text ?? "")) {
        return; // an object key called global
      }
      if (tokens[next]?.text === "." && tokens[next + 1]?.kind === "word") {
        const member = tokens[next + 1].text;
        if (word === "process" && member === "env" && relative !== "src/env.ts") {
          report(file, 10, `line ${line}: reads process.env outside src/env.ts`);
        }
        if (word !== "process" && member === "process") {
          report(file, 10, `line ${line}: reads ${word}.process; the environment is src/env.ts's`);
        }
        return;
      }
      if (tokens[next]?.text === "[") {
        report(file, 10, `line ${line}: reads ${word}[…], a key the rule cannot read`);
        return;
      }
      report(
        file,
        10,
        `line ${line}: uses ${word} as a value (aliased, destructured, passed or boxed), which the rule cannot follow`,
      );
    });
  }
}

// Rule 18 — no per-request data at module scope (spec 00 section 4). Vercel serves concurrent
// requests from one process, so a value a module holds is shared by every visitor's run.
//
// At module scope (brace depth 0), under src/lib/ and in every route handler file: a `let` or
// `var`, and a `const` that starts as an empty mutable collection — `new Map()`, `new Set()`,
// `new WeakMap()`, `new WeakSet()` or `new Array()` with no argument, or an empty `[]` or `{}` —
// unless its declared type is read-only (`readonly T[]`, `ReadonlySet<…>`, `Readonly<…>`), which
// is how this code writes a shared empty sentinel. An empty collection at module scope exists to
// be filled, which is the cache the rule is about. The archived matcher saw `let` and `var` at
// column 0 only, and the review's plant, `export const PLANTED_CACHE = new Map<string, number>();`,
// passed it (finding L1). A constant table built full (`new Set(["run-finish", "run-error"])`) is
// not reported, and a full collection or an object literal that is changed later is still a
// review item.
//
// One exemption, named with its reason: the replay player's play count (D-043, spec 03 section
// 2) is the browser page's, by design. It holds only while no route handler reaches the file,
// which the module graph checks, so the exemption cannot quietly become server state.
const MODULE_STATE_EXEMPT = new Map([
  ["src/lib/replay/player.ts", "the browser page's play count (D-043)"],
]);
// And one server-side `let`, by file and name (Y-1, spec 06 section 5, D-076): the agent route's
// limiter, built once per process from the environment. On a deployment it holds the store's
// client; on a local development server without a store it holds the in-memory counters, which
// are per process by design. Only that one name is exempt: any other `let` or empty collection in
// the file is still reported.
const MODULE_LET_EXEMPT = new Map([["src/lib/agent/limits.ts", "current"]]);
const MODULE_LET = /^[ \t]*(?:export\s+)?(let|var)\s+([\w$]+)/gm;
const MODULE_COLLECTION =
  /^[ \t]*(?:export\s+)?const\s+([\w$]+)\s*(:[^=\n]*)?=\s*(new\s+(?:Map|Set|WeakMap|WeakSet|Array)\s*(?:<[^()]*>)?\s*\(\s*\)|\[\s*\]|\{\s*\})/gm;
const READONLY_TYPE = /^:\s*(?:readonly\b|Readonly\w*\b)/;
{
  const serverReach = moduleGraph(routeFiles, {
    aliases,
    root: scanRoot,
    followTypeOnly: false,
  }).files;
  for (const file of srcCode) {
    const relative = rel(file);
    if (!relative.startsWith("src/lib/") && !ROUTE_FILE.test(relative)) continue;
    if (/\.(?:tsx|jsx)$/.test(relative)) continue;
    const { text, masked } = source(file);
    const depth = depthAt(masked.code);
    // A misread shifts the depth for the rest of the file, which could put a module-level `let`
    // inside a block: the lexer's problems are reported instead of trusting the depth, and a
    // declaration at column 0 is module scope whatever the depth says, because the formatter puts
    // nothing nested there (correctness finding 7).
    for (const found of masked.problems) {
      report(
        file,
        18,
        `line ${lineAt(text, found.offset)}: the source scanner cannot read this file (${found.message}), so module scope is unknown`,
      );
    }
    const moduleScope = (match) => depth[match.index] === 0 || !/^[ \t]/.test(match[0]);
    const exempt = MODULE_STATE_EXEMPT.get(relative);
    if (exempt !== undefined) {
      if (serverReach.has(file)) {
        report(
          file,
          18,
          `is exempt as ${exempt} only while no route handler reaches it, and one does`,
        );
      }
      continue;
    }
    for (const match of masked.code.matchAll(MODULE_LET)) {
      if (!moduleScope(match)) continue;
      if (match[1] === "let" && MODULE_LET_EXEMPT.get(relative) === match[2]) continue;
      report(
        file,
        18,
        `line ${lineAt(text, match.index)}: module-level ${match[1]} ${match[2]} is shared by every request`,
      );
    }
    for (const match of masked.code.matchAll(MODULE_COLLECTION)) {
      if (!moduleScope(match)) continue;
      if (match[2] !== undefined && READONLY_TYPE.test(match[2])) continue;
      report(
        file,
        18,
        `line ${lineAt(text, match.index)}: module-level ${match[1]} holds a mutable collection shared by every request`,
      );
    }
  }
}

// Rule 17 — `dangerouslySetInnerHTML` appears only in src/components/shell/JsonLd.tsx (spec 00
// section 4, spec 05 section 4). Read through the source scanner over every code file under src/,
// so a comment that names the attribute is not a use, and a string that holds it is:
//
// - the word `dangerouslySetInnerHTML` in code: the JSX attribute, an object key or shorthand in a
//   props object that is spread onto an element or passed to createElement, a member read;
// - a string or template literal whose text holds it: a quoted key, a computed key
//   (`props["dangerouslySetInnerHTML"]`);
// - the word `__html`, or a literal that is exactly `__html`: the value React reads from the
//   attribute and from nothing else, so a name built from pieces (`"dangerously" + "SetInnerHTML"`)
//   is still reported when its value is written out.
//
// What it does not catch: both names built from pieces, a component from a package that renders raw
// HTML itself, and the DOM's own sinks (`innerHTML`, `outerHTML`, `insertAdjacentHTML`,
// `document.write`), which the rule's wording does not name. The head script of spec 02 section 12
// is a script's string child (src/components/shell/BootScript.tsx), not this attribute.
const INNER_HTML_FILES = new Map([
  [
    "src/components/shell/JsonLd.tsx",
    "JSON-LD, serialised with `<` escaped so content cannot close the element (spec 05 section 4)",
  ],
]);
const INNER_HTML = /\b(?:dangerouslySetInnerHTML|__html)\b/g;
{
  for (const file of srcCode) {
    const relative = rel(file);
    if (INNER_HTML_FILES.has(relative)) continue;
    const { text, masked } = source(file);
    const found = new Map();
    const add = (offset, name) => {
      const line = lineAt(text, offset);
      found.set(line, [...(found.get(line) ?? []), name]);
    };
    for (const match of masked.code.matchAll(INNER_HTML)) add(match.index, match[0]);
    for (const literal of masked.literals) {
      if (literal.value.includes("dangerouslySetInnerHTML")) {
        add(literal.start, '"dangerouslySetInnerHTML"');
      } else if (literal.value === "__html") {
        add(literal.start, '"__html"');
      }
    }
    for (const [line, names] of [...found].sort((a, b) => a[0] - b[0])) {
      report(
        file,
        17,
        `line ${line}: ${names.join(", ")}; dangerouslySetInnerHTML appears only in ${[...INNER_HTML_FILES.keys()].join(", ")}`,
      );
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
  "check:rules: rules 1, 2, 4, 5, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 19 and 22 pass. The other parser-backed rule (3) and its fixture arrive with the code it guards; rule 24 is enforced by tests — see the header of this file.",
);
