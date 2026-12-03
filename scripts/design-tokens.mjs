// pnpm design:tokens — spec 08 section 3, spec 07 section 2. Reads
// design/source/design-system/tokens.json through a Zod schema and writes src/app/tokens.css and
// src/lib/motion/tokens.ts in full; `--check` regenerates both into memory and fails on any
// difference from the committed files.
//
// Ported from archive/batch-m1 by U-1 and adapted to the v19 design system ("Agent Giorgi v19",
// pinned by B-6) and spec 07 section 2: the graph build's sizes, springs, packet and memory signal
// are gone; every signal, `hitl` included, has a literal `-dim` partner; there is no
// `signal-error` (D-037); the four large shadows stay as tokens (D-037); delays are derived from
// durations and never read from the source. The file's shape is the Design System artifact
// type's: every family but `type` is `{ tokens: [{ name, value, usage }] }`, each name the custom
// property's name without `--`.
//
// The generation is a pure function, `generate(json)`, exported for tests/unit/design-tokens.test.ts;
// the command line around it reads and writes files. `--root <dir>` reads the source from and
// writes or compares the generated files under another tree, which is how the test proves that
// `--check` fails on drift without touching the repository. An unknown argument, or `--root`
// without a directory, exits 2 before anything is read or written.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import * as z from "zod";

export const SOURCE_FILE = "design/source/design-system/tokens.json";
export const CSS_FILE = "src/app/tokens.css";
export const TS_FILE = "src/lib/motion/tokens.ts";

// ---- The shape of the pinned file -----------------------------------------------------------

const TokenSchema = z.strictObject({
  name: z.string().min(1),
  value: z.string().min(1),
  usage: z.string().min(1),
});

const PlainFamilySchema = z.strictObject({ tokens: z.array(TokenSchema).min(1) });

const PX = /^\d+(?:\.\d+)?px$/;

const StyleSchema = z.strictObject({
  name: z.string().regex(/^[a-z][a-z0-9-]*$/),
  fontSize: z.string().regex(PX),
  lineHeight: z.string().regex(PX),
  fontWeight: z.number().int().min(100).max(900),
  letterSpacing: z.string().regex(/^(?:0|-?\d*\.?\d+em)$/),
  usage: z.string().min(1),
  sample: z.string().min(1),
});

export const TokensFileSchema = z.strictObject({
  name: z.string().min(1),
  version: z.number().int().positive(),
  color: z.strictObject({
    themes: z.array(z.strictObject({ id: z.string().min(1), name: z.string().min(1) })).min(1),
    tokens: z.array(TokenSchema).min(1),
  }),
  type: z.strictObject({
    fonts: z.array(
      z.strictObject({
        family: z.string().min(1),
        file: z.string().min(1),
        weight: z.string().min(1),
      }),
    ),
    families: z.record(z.string().min(1), z.string().min(1)),
    groups: z
      .array(
        z.strictObject({
          name: z.string().min(1),
          family: z.string().min(1),
          styles: z.array(StyleSchema).min(1),
        }),
      )
      .min(1),
  }),
  spacing: PlainFamilySchema,
  radius: PlainFamilySchema,
  shadow: PlainFamilySchema,
  border: PlainFamilySchema,
  size: PlainFamilySchema,
  duration: PlainFamilySchema,
  ease: PlainFamilySchema,
  motion: PlainFamilySchema,
});

// ---- What must be there: every token spec 07 section 2 names (section 2.8, second bullet) ----

const SIGNALS = ["agent", "context", "tool", "eval", "hitl"];

export const REQUIRED = Object.freeze({
  color: [
    "color-bg-canvas",
    "color-bg-surface",
    "color-bg-elevated",
    "color-bg-sunken",
    "color-border-subtle",
    "color-border-active",
    "color-text-primary",
    "color-text-muted",
    "color-text-faint",
    "color-focus-ring",
    ...SIGNALS.flatMap((name) => [`color-signal-${name}`, `color-signal-${name}-dim`]),
  ],
  spacing: [1, 2, 3, 4, 5, 6, 7].map((step) => `space-${step}`),
  radius: ["node", "card", "chip", "badge", "pill", "input"].map((name) => `radius-${name}`),
  border: ["border-hairline", "border-post", "stroke-wire", "stroke-wire-lit"],
  shadow: ["inset-top", "drawer", "drawer-open", "popover", "ticket"].map(
    (name) => `shadow-${name}`,
  ),
  size: ["size-bar-h", "size-top-h"],
  duration: [
    "fast",
    "tip",
    "status",
    "dim",
    "drawer",
    "assemble",
    "assemble-stagger",
    "boot-lead",
    "boot-line",
    "boot-result",
    "boot-bar",
    "boot-hold",
    "boot-fade",
    "wire-draw",
    "wire-stagger",
    "gate-scan",
    "tool-scan",
    "sweep",
    "pulse",
    "pulse-offset",
    "blink",
    "card-land",
    "stagger",
    "ticket-short",
    "ticket-call",
    "ticket-result",
    "ticket-answer",
    "hold",
    "trail-fade",
    "heartbeat",
    "heartbeat-interval",
    "type-char",
  ].map((name) => `duration-${name}`),
  ease: ["standard", "exit", "packet", "linear", "pulse", "blink"].map((name) => `ease-${name}`),
  motion: [
    "opacity-quiet",
    "opacity-behind-drawer",
    "opacity-trail",
    "opacity-heartbeat",
    "value-ticket-dot-r",
    "value-ticket-lane",
  ],
});

// The design system's eight styles (spec 07 section 2.2) and the fifteen B-6 added for the sizes
// v18 used that mapped to none (section 2.9).
export const REQUIRED_TYPE_STYLES = Object.freeze([
  "display",
  "title",
  "body",
  "label",
  "mono-uri",
  "mono-telemetry",
  "mono-badge",
  "mono-code",
  "body-answer",
  "label-tool",
  "chip",
  "caption",
  "think",
  "card-title",
  "card-text",
  "figure",
  "rule",
  "input",
  "mono-tool",
  "mono-tag",
  "mono-tag-mcp",
  "mono-json",
  "mono-ticket",
]);

// Styles the design system marks "always upper case" in prose rather than in a field (spec 07
// section 2.2, the design system's README). The generator is where that becomes a declaration.
const UPPER_CASE_STYLES = new Set(["mono-badge"]);

// The prefix every token of a family carries; the generated TypeScript keys strip it.
const PREFIX = Object.freeze({
  color: ["color-"],
  spacing: ["space-"],
  radius: ["radius-"],
  border: ["border-", "stroke-"],
  shadow: ["shadow-"],
  size: ["size-"],
  duration: ["duration-"],
  ease: ["ease-"],
  motion: ["opacity-", "value-"],
});

// The self-hosted families come from the `geist` package through next/font, which publishes each
// one as a CSS variable on <html> (src/app/layout.tsx). The generated --font-* stack puts that
// variable first and keeps the design system's own stack behind it as the fallback, so a family
// the app does not self-host is refused rather than silently falling back (spec 07 section 2).
export const FONT_VARIABLE = Object.freeze({
  sans: "--font-geist-sans",
  mono: "--font-geist-mono",
});

/** The key a token has in the generated TypeScript: its name without its family's prefix. */
function keyOf(family, name) {
  const prefix = PREFIX[family].find((candidate) => name.startsWith(candidate)) ?? "";
  return name.slice(prefix.length);
}

// The families src/lib/motion/tokens.ts carries, by the key of the `tokens` object they fill.
const TS_FAMILIES = Object.freeze({ duration: "duration", easing: "ease", value: "motion" });

// ---- Parsing values --------------------------------------------------------------------------

const LITERAL_COLOUR = [
  /^#[0-9a-f]{3}$/i,
  /^#[0-9a-f]{4}$/i,
  /^#[0-9a-f]{6}$/i,
  /^#[0-9a-f]{8}$/i,
  /^rgba?\(\s*[\d.%\s,/]+\)$/i,
  /^hsla?\(\s*[\d.%\sdeg,/]+\)$/i,
  /^oklch\(\s*[\d.%\s/]+\)$/i,
  /^oklab\(\s*[-\d.%\s/]+\)$/i,
];

/** A colour written out, not computed: a `-dim` must be one (spec 07 section 2.8). */
export function isLiteralColour(value) {
  return LITERAL_COLOUR.some((pattern) => pattern.test(value.trim()));
}

/** A literal, or a `color-mix()` the browser computes. */
function parsesAsColour(value) {
  return isLiteralColour(value) || /^color-mix\(.+\)$/i.test(value.trim());
}

/** `"44px"` and `"0.38"` and `"1.25"` to a number; null when the value is not one. */
function numberOf(value) {
  const match = /^(-?\d+(?:\.\d+)?)(px)?$/.exec(value.trim());
  return match === null ? null : Number(match[1]);
}

/** `"120ms"` to 120; null unless it is an integer number of milliseconds. */
function millisecondsOf(value) {
  const match = /^(\d+)ms$/.exec(value.trim());
  return match === null ? null : Number(match[1]);
}

const EASING = [
  /^linear$/,
  /^ease(?:-in|-out|-in-out)?$/,
  /^cubic-bezier\(\s*-?[\d.]+\s*,\s*-?[\d.]+\s*,\s*-?[\d.]+\s*,\s*-?[\d.]+\s*\)$/,
  /^steps\(\s*\d+\s*(?:,\s*(?:jump-start|jump-end|jump-none|jump-both|start|end)\s*)?\)$/,
];

function parsesAsEasing(value) {
  return EASING.some((pattern) => pattern.test(value.trim()));
}

// ---- Generating ------------------------------------------------------------------------------

const HEADER =
  "Generated by `pnpm design:tokens` from design/source/design-system/tokens.json.\n" +
  "   Do not edit: `pnpm design:tokens --check` fails on any difference. Spec 07 section 2, spec 08 section 3.";

/**
 * Validates the pinned `tokens.json` and generates the two files from it.
 *
 * @param {unknown} json the parsed `tokens.json`
 * @returns {{ refusals: string[], css: string | null, ts: string | null }} `refusals` lists every
 *   reason spec 07 section 2.8 gives for refusing the source; when it is non-empty nothing is
 *   generated.
 */
export function generate(json) {
  const parsed = TokensFileSchema.safeParse(json);
  if (!parsed.success) {
    return {
      refusals: [`tokens.json does not validate:\n${z.prettifyError(parsed.error)}`],
      css: null,
      ts: null,
    };
  }
  const source = parsed.data;
  const refusals = [];
  const refuse = (message) => refusals.push(message);

  const families = {};
  for (const family of Object.keys(PREFIX)) {
    const map = new Map();
    for (const token of source[family].tokens) {
      if (map.has(token.name)) refuse(`${family}: ${token.name} is listed twice`);
      map.set(token.name, token.value);
    }
    families[family] = map;
  }

  // A delay written by hand rather than derived (section 2.8, last bullet). Checked before the
  // prefixes, so a hand-written delay is named as what it is.
  for (const [family, map] of Object.entries(families)) {
    for (const name of map.keys()) {
      if (/^delay-|^duration-delay-|-delay$/.test(name)) {
        refuse(
          `${family}: ${name} is a delay written by hand; every delay is derived from its duration`,
        );
      } else if (!PREFIX[family].some((prefix) => name.startsWith(prefix))) {
        refuse(`${family}: ${name} does not start with ${PREFIX[family].join(" or ")}`);
      }
    }
  }

  // Two names that lose different prefixes to the same key (`opacity-x` and `value-x`) would be one
  // key in the generated TypeScript.
  for (const family of Object.values(TS_FAMILIES)) {
    const seen = new Map();
    for (const name of families[family].keys()) {
      const key = keyOf(family, name);
      if (seen.has(key)) {
        refuse(`${family}: ${seen.get(key)} and ${name} both become the key "${key}"`);
      }
      seen.set(key, name);
    }
  }

  for (const [family, names] of Object.entries(REQUIRED)) {
    for (const name of names) {
      if (!families[family].has(name)) refuse(`${family}: the token ${name} is missing`);
    }
  }

  // Colour: every value parses; every signal has a literal -dim partner; no signal-error (D-037).
  for (const [name, value] of families.color) {
    if (!parsesAsColour(value)) refuse(`color: ${name} is not a parseable colour (${value})`);
    // Any signal name, hyphenated ones included (`color-signal-tool-call`): a name ending in `-dim`
    // is a partner and must be literal, and every other signal must have one.
    if (name.startsWith("color-signal-")) {
      if (/^color-signal-.+-dim$/.test(name)) {
        if (!isLiteralColour(value)) refuse(`color: ${name} is not a literal colour (${value})`);
      } else if (!families.color.has(`${name}-dim`)) {
        refuse(`color: ${name} has no -dim partner`);
      }
    }
    if (name === "color-signal-error" || name === "color-signal-error-dim") {
      refuse(`color: ${name} exists; errors and refusals use color-signal-hitl (D-037)`);
    }
  }

  for (const [name, value] of families.duration) {
    if (millisecondsOf(value) === null) {
      refuse(`duration: ${name} is not an integer number of milliseconds (${value})`);
    }
  }
  for (const [name, value] of families.ease) {
    if (!parsesAsEasing(value)) refuse(`ease: ${name} is not a CSS easing function (${value})`);
  }
  for (const family of ["motion", "border", "size", "spacing", "radius"]) {
    for (const [name, value] of families[family]) {
      if (numberOf(value) === null) refuse(`${family}: ${name} is not a number (${value})`);
    }
  }

  // Type: the styles, their families, and a self-hosted font for every family.
  const styles = source.type.groups.flatMap((group) =>
    group.styles.map((style) => ({ ...style, family: group.family })),
  );
  const styleNames = new Set();
  for (const style of styles) {
    if (styleNames.has(style.name)) refuse(`type: the style ${style.name} is listed twice`);
    styleNames.add(style.name);
    if (!(style.family in source.type.families)) {
      refuse(`type: the style ${style.name} names the undefined family ${style.family}`);
    }
  }
  for (const name of REQUIRED_TYPE_STYLES) {
    if (!styleNames.has(name)) refuse(`type: the style ${name} is missing`);
  }
  for (const family of Object.keys(source.type.families)) {
    if (!(family in FONT_VARIABLE)) {
      refuse(
        `type: the family ${family} has no self-hosted next/font variable; add it to FONT_VARIABLE in scripts/design-tokens.mjs and load it in src/app/layout.tsx`,
      );
    }
  }

  if (refusals.length > 0) return { refusals, css: null, ts: null };
  return {
    refusals,
    css: cssText(source, families, styles),
    ts: tsText(families),
  };
}

function cssText(source, families, styles) {
  const lines = [`/* ${HEADER} */`, "", ":root {", "  color-scheme: dark;"];
  const block = (family, comment) => {
    lines.push("", `  /* ${comment} */`);
    for (const [name, value] of families[family]) lines.push(`  --${name}: ${value};`);
  };

  block(
    "color",
    "Colour. A signal colour marks a live state of the run, never decoration (rule 7).",
  );

  lines.push("", "  /* Type: each family behind its self-hosted next/font variable. */");
  for (const [family, stack] of Object.entries(source.type.families)) {
    lines.push(`  --font-${family}: var(${FONT_VARIABLE[family]}), ${stack};`);
  }

  lines.push("", "  /* Type: the styles. */");
  for (const style of styles) {
    lines.push(
      `  --type-${style.name}-font-family: var(--font-${style.family});`,
      `  --type-${style.name}-font-size: ${style.fontSize};`,
      `  --type-${style.name}-line-height: ${style.lineHeight};`,
      `  --type-${style.name}-font-weight: ${style.fontWeight};`,
      `  --type-${style.name}-letter-spacing: ${style.letterSpacing};`,
    );
  }

  block("spacing", "Space.");
  block("radius", "Radius.");
  block("border", "Borders and wire strokes.");
  block("shadow", "Shadows: black elevation only, never coloured, never animated (D-037).");
  block("size", "Fixed sizes.");
  block("duration", "Durations.");

  lines.push(
    "",
    "  /* Delays, derived: one per duration, so no delay is typed twice (spec 07 section 2.7). */",
    "  --delay-none: 0ms;",
  );
  for (const name of families.duration.keys()) {
    lines.push(`  --delay-after-${name.slice("duration-".length)}: var(--${name});`);
  }

  block("ease", "Easings.");
  block("motion", "Motion values.");
  lines.push("}", "");

  // The custom properties above stay outside every layer, so they beat Tailwind's `@layer theme`;
  // the classes go into its `components` layer, so a utility on the same element still overrides
  // them (`type-body text-xs` is 12px), as spec 08 section 3 asks of design CSS.
  lines.push(
    "/* The type classes, in Tailwind's components layer so a utility still overrides them. */",
    "@layer components {",
  );
  styles.forEach((style, index) => {
    if (index > 0) lines.push("");
    lines.push(
      `  .type-${style.name} {`,
      `    font-family: var(--type-${style.name}-font-family);`,
      `    font-size: var(--type-${style.name}-font-size);`,
      `    line-height: var(--type-${style.name}-line-height);`,
      `    font-weight: var(--type-${style.name}-font-weight);`,
      `    letter-spacing: var(--type-${style.name}-letter-spacing);`,
    );
    if (UPPER_CASE_STYLES.has(style.name)) lines.push("    text-transform: uppercase;");
    lines.push("  }");
  });
  lines.push("}", "");

  return `${lines.join("\n").trimEnd()}\n`;
}

function entries(pairs) {
  return pairs.map(([key, value]) => `    ${JSON.stringify(key)}: ${value},`).join("\n");
}

function tsText(families) {
  const durations = [...families[TS_FAMILIES.duration]].map(([name, value]) => [
    keyOf(TS_FAMILIES.duration, name),
    String(millisecondsOf(value)),
  ]);
  const delays = [["none", "0"], ...durations.map(([name, value]) => [`after-${name}`, value])];
  const easings = [...families[TS_FAMILIES.easing]].map(([name, value]) => [
    keyOf(TS_FAMILIES.easing, name),
    JSON.stringify(value),
  ]);
  const values = [...families[TS_FAMILIES.value]].map(([name, value]) => [
    keyOf(TS_FAMILIES.value, name),
    String(numberOf(value)),
  ]);

  return `/* ${HEADER} */
//
// Durations and delays are milliseconds, easings are CSS easing functions, and the values are
// numbers (opacities, and pixels for the ticket values). Each key is the token's name without its
// family prefix: \`duration-ticket-call\` is \`tokens.duration["ticket-call"]\`, and
// \`opacity-quiet\` is \`tokens.value.quiet\`. The interaction checks read their expected values from
// here and from nowhere else.

export const tokens = Object.freeze({
  duration: Object.freeze({
${entries(durations)}
  }),
  delay: Object.freeze({
${entries(delays)}
  }),
  easing: Object.freeze({
${entries(easings)}
  }),
  value: Object.freeze({
${entries(values)}
  }),
} as const);

export type Tokens = typeof tokens;
`;
}

// ---- Writing, or checking --------------------------------------------------------------------

/** Compares the wanted text of each file with what is on disk under `root`; lists the drift. */
export function drift(root, wanted) {
  const problems = [];
  for (const [file, text] of Object.entries(wanted)) {
    let committed;
    try {
      committed = readFileSync(path.join(root, file), "utf8");
    } catch {
      problems.push(`${file} is missing`);
      continue;
    }
    if (committed !== text) problems.push(`${file} differs from what the pinned tokens generate`);
  }
  return problems;
}

const USAGE = "design:tokens: usage: pnpm design:tokens [--check] [--root <dir>]";

/**
 * Reads the command line. A mistyped flag must not silently write the files instead of checking
 * them, so anything unknown is refused, as `check:content` does.
 *
 * @param {readonly string[]} argv the arguments after the script's path
 * @returns {{ ok: true, check: boolean, root: string | null } | { ok: false, error: string }}
 */
export function parseArgs(argv) {
  let check = false;
  let root = null;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--check" && !check) {
      check = true;
    } else if (arg === "--root" && root === null) {
      const value = argv[i + 1];
      if (value === undefined || value === "" || value.startsWith("--")) {
        return { ok: false, error: "--root needs a directory after it" };
      }
      root = value;
      i += 1;
    } else if (arg === "--check" || arg === "--root") {
      return { ok: false, error: `${arg} is given twice` };
    } else {
      return { ok: false, error: `unknown argument: ${arg}` };
    }
  }
  return { ok: true, check, root };
}

function main(argv) {
  const args = parseArgs(argv);
  if (!args.ok) {
    console.error(`design:tokens: ${args.error}`);
    console.error(USAGE);
    return 2;
  }
  const root =
    args.root === null ? path.resolve(import.meta.dirname, "..") : path.resolve(args.root);
  const check = args.check;

  let json;
  try {
    json = JSON.parse(readFileSync(path.join(root, SOURCE_FILE), "utf8"));
  } catch (error) {
    console.error(`design:tokens: cannot read ${SOURCE_FILE}: ${error.message}`);
    return 1;
  }

  const { refusals, css, ts } = generate(json);
  if (refusals.length > 0 || css === null || ts === null) {
    console.error("design:tokens: the design source was refused (spec 07 section 2.8).");
    for (const line of refusals) console.error(`  ${line}`);
    return 1;
  }
  const wanted = { [CSS_FILE]: css, [TS_FILE]: ts };

  if (check) {
    const problems = drift(root, wanted);
    if (problems.length > 0) {
      console.error("design:tokens --check: the generated token files have drifted.");
      for (const line of problems) console.error(`  ${line}`);
      console.error(
        "\nA generated file is never edited by hand. Run `corepack pnpm design:tokens` and commit the result.",
      );
      return 1;
    }
    console.log(`design:tokens --check: ${CSS_FILE} and ${TS_FILE} are current.`);
    return 0;
  }

  for (const [file, text] of Object.entries(wanted)) {
    const full = path.join(root, file);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, text);
    console.log(`design:tokens: wrote ${file}`);
  }
  return 0;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}
