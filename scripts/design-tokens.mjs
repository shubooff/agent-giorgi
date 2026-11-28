// pnpm design:tokens — spec 08 section 3, spec 07 section 2. Reads
// design/source/design-system/tokens.json through a Zod schema and writes src/app/tokens.css and
// src/lib/motion/tokens.ts; `--check` fails when either generated file has drifted.
//
// The pinned file uses the Design System artifact type's shape, not the nested shape spec 08
// first imagined: every family but `type` is `{ tokens: [{ name, value, usage }] }`, and each
// name is already the custom property's name without the leading `--`. The pinned file is the
// source of truth, so this script reads that shape (spec 07 section 2, amended by G-1).
//
// Both files are generated in full rather than between markers: neither has a hand-written part,
// so `--check` compares the whole text and an edit of any line is caught.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import * as z from "zod";

const repoRoot = path.resolve(import.meta.dirname, "..");
const sourceFile = path.join(repoRoot, "design", "source", "design-system", "tokens.json");
const cssFile = path.join(repoRoot, "src", "app", "tokens.css");
const tsFile = path.join(repoRoot, "src", "lib", "motion", "tokens.ts");

// ---- The shape of the pinned file -----------------------------------------------------------

const TokenSchema = z.strictObject({
  name: z.string().min(1),
  value: z.string().min(1),
  usage: z.string().min(1),
});

const PlainFamilySchema = z.strictObject({ tokens: z.array(TokenSchema).min(1) });

const StyleSchema = z.strictObject({
  name: z.string().min(1),
  fontSize: z.string().min(1),
  lineHeight: z.string().min(1),
  fontWeight: z.number().int().positive(),
  letterSpacing: z.string().min(1),
  usage: z.string().min(1),
  sample: z.string().min(1),
});

const TokensFileSchema = z.strictObject({
  name: z.string().min(1),
  version: z.number().int().positive(),
  color: z.strictObject({
    themes: z.array(z.strictObject({ id: z.string().min(1), name: z.string().min(1) })).min(1),
    tokens: z.array(TokenSchema).min(1),
  }),
  type: z.strictObject({
    fonts: z.array(z.looseObject({})),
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

// ---- What must be there (spec 07 section 2.5, first bullet) ---------------------------------

const SIGNALS_WITH_DIM = ["agent", "memory", "tool", "eval"];
// The two corals are one signal each and take no -dim partner (spec 07 section 3.7, R15).
const SIGNALS_WITHOUT_DIM = ["hitl", "error"];

const REQUIRED = {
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
    "color-grid-dot",
    "color-grid-crosshair",
    "color-focus-ring",
    ...SIGNALS_WITH_DIM.flatMap((name) => [`color-signal-${name}`, `color-signal-${name}-dim`]),
    ...SIGNALS_WITHOUT_DIM.map((name) => `color-signal-${name}`),
  ],
  spacing: [1, 2, 3, 4, 5, 6, 7].map((step) => `space-${step}`),
  radius: ["node", "card", "chip", "badge", "pill"].map((name) => `radius-${name}`),
  border: ["border-hairline", "border-accent"],
  shadow: ["shadow-inset-top", "shadow-stage"],
  size: [
    "size-stage-w",
    "size-contact-panel-h",
    "size-node-agent-w",
    "size-node-agent-h",
    "size-node-memory-w",
    "size-node-memory-h",
    "size-node-tool-w",
    "size-node-tool-h",
    "size-node-eval-w",
    "size-node-eval-h",
    "size-strip-h",
    "size-strip-h-mobile",
    "size-dock-w",
    // The version 2 world (G-2): the kinds the larger graph added, and the two strips that are
    // always reserved below a body (spec 07 section 2.2).
    "size-agent-rail-h",
    "size-node-chip-w",
    "size-node-chip-h",
    "size-tool-io-h",
    "size-node-check-w",
    "size-node-check-h",
    "size-node-output-w",
    "size-node-output-h",
    "size-node-registry-w",
    "size-node-registry-h",
    "size-node-protocol-w",
    "size-node-protocol-h",
  ],
  duration: [
    "fast",
    "pill",
    "status",
    "dim",
    "packet",
    "eval-flash",
    "graph-shift",
    "heartbeat",
    "stage-settle-cap",
    "camera",
    "camera-settle-cap",
    "hold",
    "stagger",
    "peek-delay",
  ].map((name) => `duration-${name}`),
  ease: ["ease-standard", "ease-exit", "ease-packet"],
  motion: [
    "opacity-dim",
    "opacity-heartbeat",
    "scale-active",
    "packet-radius",
    "spring-stage-stiffness",
    "spring-stage-damping",
    "spring-stage-mass",
    "spring-camera-stiffness",
    "spring-camera-damping",
    "spring-camera-mass",
    "heartbeat-interval-min",
    "heartbeat-interval-max",
  ],
};

const REQUIRED_TYPE_STYLES = [
  "display",
  "title",
  "body",
  "label",
  "mono-uri",
  "mono-telemetry",
  "mono-badge",
  "mono-code",
];

// The self-hosted families come from the `geist` package through next/font, which publishes each
// one as a CSS variable on <html> (src/app/layout.tsx). The generated --font-* stack puts that
// variable first and keeps the design system's own stack behind it as the fallback, so a family
// the app does not self-host is a deliberate decision rather than a silent fallback.
const FONT_VARIABLE = { sans: "--font-geist-sans", mono: "--font-geist-mono" };

// ---- Refusals --------------------------------------------------------------------------------

const refusals = [];

function refuse(message) {
  refusals.push(message);
}

const COLOUR = [
  /^#[0-9a-f]{3}$/i,
  /^#[0-9a-f]{4}$/i,
  /^#[0-9a-f]{6}$/i,
  /^#[0-9a-f]{8}$/i,
  /^rgba?\([^()]*\)$/i,
  /^hsla?\([^()]*\)$/i,
  /^oklch\([^()]*\)$/i,
  /^oklab\([^()]*\)$/i,
  /^color-mix\(.*\)$/i,
];

function parsesAsColour(value) {
  return COLOUR.some((pattern) => pattern.test(value.trim()));
}

/** `"120ms"` and `"520px"` and `"0.22"` to a number; null when the value is not one. */
function numberOf(value) {
  const match = /^(-?\d+(?:\.\d+)?)(ms|s|px|%)?$/.exec(value.trim());
  return match === null ? null : Number(match[1]);
}

function byName(family) {
  return new Map(family.tokens.map((token) => [token.name, token.value]));
}

// ---- Reading ---------------------------------------------------------------------------------

const parsed = TokensFileSchema.safeParse(JSON.parse(readFileSync(sourceFile, "utf8")));
if (!parsed.success) {
  console.error(`design:tokens: ${path.relative(repoRoot, sourceFile)} does not validate.`);
  console.error(z.prettifyError(parsed.error));
  process.exit(1);
}
const source = parsed.data;

const families = {
  color: byName(source.color),
  spacing: byName(source.spacing),
  radius: byName(source.radius),
  border: byName(source.border),
  shadow: byName(source.shadow),
  size: byName(source.size),
  duration: byName(source.duration),
  ease: byName(source.ease),
  motion: byName(source.motion),
};

for (const [family, names] of Object.entries(REQUIRED)) {
  for (const name of names) {
    if (!families[family].has(name)) refuse(`${family}: the token ${name} is missing`);
  }
}

for (const name of SIGNALS_WITH_DIM) {
  if (
    families.color.has(`color-signal-${name}`) &&
    !families.color.has(`color-signal-${name}-dim`)
  ) {
    refuse(`color: color-signal-${name} has no -dim partner`);
  }
}

for (const [name, value] of families.color) {
  if (!parsesAsColour(value)) refuse(`color: ${name} is not a parseable colour (${value})`);
}

for (const family of ["duration", "size"]) {
  for (const [name, value] of families[family]) {
    const amount = numberOf(value);
    if (amount === null || !Number.isInteger(amount)) {
      refuse(`${family}: ${name} is not an integer (${value})`);
    }
  }
}

for (const [name, value] of families.motion) {
  if (numberOf(value) === null) refuse(`motion: ${name} is not a number (${value})`);
}

const styles = source.type.groups.flatMap((group) =>
  group.styles.map((style) => ({ ...style, family: group.family })),
);
for (const name of REQUIRED_TYPE_STYLES) {
  if (!styles.some((style) => style.name === name)) refuse(`type: the style ${name} is missing`);
}
for (const family of Object.keys(source.type.families)) {
  if (!(family in FONT_VARIABLE)) {
    refuse(
      `type: the family ${family} has no self-hosted font variable; add it to FONT_VARIABLE in this script and load it in src/app/layout.tsx`,
    );
  }
}
for (const style of styles) {
  if (!(style.family in source.type.families)) {
    refuse(`type: the style ${style.name} names the unknown family ${style.family}`);
  }
}

// A delay written by hand rather than derived (spec 07 section 2.5, last bullet).
for (const family of Object.values(families)) {
  for (const name of family.keys()) {
    if (name.startsWith("delay-")) {
      refuse(`${name} is written by hand; the generator derives every delay from its duration`);
    }
  }
}

if (refusals.length > 0) {
  console.error("design:tokens: the design source was refused (spec 07 section 2.5).");
  for (const line of refusals) console.error(`  ${line}`);
  process.exit(1);
}

// ---- Generating ------------------------------------------------------------------------------

const GENERATED =
  "/* Generated by `pnpm design:tokens` from design/source/design-system/tokens.json.\n" +
  "   Do not edit: `pnpm design:tokens --check` fails on any difference. Spec 07 section 2. */";

function declarations(family, comment) {
  const lines = [`\n  /* ${comment} */`];
  for (const [name, value] of families[family]) lines.push(`  --${name}: ${value};`);
  return lines;
}

function cssText() {
  const lines = [GENERATED, "", ":root {", "  color-scheme: dark;"];

  lines.push(...declarations("color", "Colour. Signal colours mark live states only (rule 7)."));

  lines.push("\n  /* Type: the families, each behind its self-hosted next/font variable. */");
  for (const [family, stack] of Object.entries(source.type.families)) {
    lines.push(`  --font-${family}: var(${FONT_VARIABLE[family]}), ${stack};`);
  }

  lines.push("\n  /* Type: the eight styles. */");
  for (const style of styles) {
    lines.push(`  --type-${style.name}-font-family: var(--font-${style.family});`);
    lines.push(`  --type-${style.name}-font-size: ${style.fontSize};`);
    lines.push(`  --type-${style.name}-line-height: ${style.lineHeight};`);
    lines.push(`  --type-${style.name}-font-weight: ${style.fontWeight};`);
    lines.push(`  --type-${style.name}-letter-spacing: ${style.letterSpacing};`);
  }

  lines.push(...declarations("spacing", "Space."));
  lines.push(...declarations("radius", "Radius."));
  lines.push(...declarations("border", "Border widths."));
  lines.push(...declarations("shadow", "Shadows. Static, never animated."));
  lines.push(
    ...declarations("size", "Sizes. layout.ts reads these from src/lib/motion/tokens.ts."),
  );
  lines.push(...declarations("duration", "Durations."));

  lines.push(
    "\n  /* Delays, derived: one per duration, so no delay value is typed twice (spec 07 section 2.4). */",
  );
  lines.push("  --delay-none: 0ms;");
  for (const name of families.duration.keys()) {
    lines.push(`  --delay-after-${name.slice("duration-".length)}: var(--${name});`);
  }

  lines.push(...declarations("ease", "Easings."));

  lines.push(
    "\n  /* Motion values. A spring's parameters are its source of truth, so neither the stage's nor",
    "     the camera's is emitted here; both live in src/lib/motion/tokens.ts (spec 07 section 2.5). */",
  );
  for (const [name, value] of families.motion) {
    if (name.startsWith("spring-")) continue;
    lines.push(`  --${name}: ${value};`);
  }

  lines.push("}", "");

  for (const style of styles) {
    lines.push(
      `.type-${style.name} {`,
      `  font-family: var(--type-${style.name}-font-family);`,
      `  font-size: var(--type-${style.name}-font-size);`,
      `  line-height: var(--type-${style.name}-line-height);`,
      `  font-weight: var(--type-${style.name}-font-weight);`,
      `  letter-spacing: var(--type-${style.name}-letter-spacing);`,
      "}",
      "",
    );
  }

  return `${lines.join("\n").trimEnd()}\n`;
}

function entries(pairs, indent) {
  return pairs.map(([key, value]) => `${indent}${JSON.stringify(key)}: ${value},`).join("\n");
}

function tsText() {
  const durations = [...families.duration].map(([name, value]) => [
    name.slice("duration-".length),
    String(numberOf(value)),
  ]);
  const delays = [["none", "0"], ...durations.map(([name, value]) => [`after-${name}`, value])];
  const easings = [...families.ease].map(([name, value]) => [
    name.slice("ease-".length),
    JSON.stringify(value),
  ]);
  const sizes = [...families.size].map(([name, value]) => [
    name.slice("size-".length),
    String(numberOf(value)),
  ]);
  const springOf = (which) =>
    ["stiffness", "damping", "mass"].map((name) => [
      name,
      String(numberOf(families.motion.get(`spring-${which}-${name}`))),
    ]);
  const spring = springOf("stage");
  const springCamera = springOf("camera");
  const values = [...families.motion]
    .filter(([name]) => !name.startsWith("spring-"))
    .map(([name, value]) => [name, String(numberOf(value))]);

  return `${GENERATED.replace("Spec 07 section 2.", "Spec 07 section 2, spec 08 section 3.")}
//
// Durations and delays are milliseconds, sizes are pixels, easings are CSS easing functions, and
// the two springs hold the parameters the motion library and the camera read. The checks read
// their expected values from here and from nowhere else (spec 08 section 3), and src/lib/graph/
// layout.ts reads \`tokens.size\` rather than holding constants of its own.

export const tokens = Object.freeze({
  duration: Object.freeze({
${entries(durations, "    ")}
  }),
  delay: Object.freeze({
${entries(delays, "    ")}
  }),
  easing: Object.freeze({
${entries(easings, "    ")}
  }),
  spring: Object.freeze({
    stage: Object.freeze({
${entries(spring, "      ")}
    }),
    camera: Object.freeze({
${entries(springCamera, "      ")}
    }),
  }),
  size: Object.freeze({
${entries(sizes, "    ")}
  }),
  value: Object.freeze({
${entries(values, "    ")}
  }),
});

export type Tokens = typeof tokens;
`;
}

// ---- Writing, or checking --------------------------------------------------------------------

const wanted = [
  { file: cssFile, text: cssText() },
  { file: tsFile, text: tsText() },
];

if (process.argv.includes("--check")) {
  const drifted = [];
  for (const { file, text } of wanted) {
    let committed = null;
    try {
      committed = readFileSync(file, "utf8");
    } catch {
      drifted.push(`${path.relative(repoRoot, file)} is missing`);
      continue;
    }
    if (committed !== text) drifted.push(`${path.relative(repoRoot, file)} differs`);
  }
  if (drifted.length > 0) {
    console.error("design:tokens --check: the generated token files have drifted.");
    for (const line of drifted) console.error(`  ${line}`);
    console.error("\nRun `corepack pnpm design:tokens` and commit the result.");
    process.exit(1);
  }
  console.log(
    "design:tokens --check: src/app/tokens.css and src/lib/motion/tokens.ts are current.",
  );
  process.exit(0);
}

for (const { file, text } of wanted) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
  console.log(`design:tokens: wrote ${path.relative(repoRoot, file)}`);
}
