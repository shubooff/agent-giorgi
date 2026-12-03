import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  CSS_FILE,
  REQUIRED_TYPE_STYLES,
  SOURCE_FILE,
  TS_FILE,
  drift,
  generate,
  parseArgs,
} from "../../scripts/design-tokens.mjs";
import { tokens } from "@/lib/motion/tokens";

// Spec 08 section 3 and spec 07 section 2.8: `pnpm design:tokens` generates src/app/tokens.css and
// src/lib/motion/tokens.ts from the pinned tokens.json, refuses a source that breaks section 2.8,
// and `--check` fails on any difference between the committed files and what the source generates.

const repoRoot = path.resolve(import.meta.dirname, "..", "..");
const script = path.join(repoRoot, "scripts", "design-tokens.mjs");

type Token = { name: string; value: string; usage: string };
type Family = { tokens: Token[] };
type Source = {
  color: Family;
  duration: Family;
  ease: Family;
  type: {
    families: Record<string, string>;
    groups: { name: string; family: string; styles: { name: string }[] }[];
  };
} & Record<string, unknown>;

function pinned(): Source {
  return JSON.parse(readFileSync(path.join(repoRoot, SOURCE_FILE), "utf8")) as Source;
}

function setValue(family: Family, name: string, value: string): void {
  const token = family.tokens.find((t) => t.name === name);
  if (token === undefined) throw new Error(`no token ${name} in the pinned source`);
  token.value = value;
}

function remove(family: Family, name: string): void {
  family.tokens = family.tokens.filter((t) => t.name !== name);
}

function add(family: Family, name: string, value: string): void {
  family.tokens.push({ name, value, usage: "added by a test" });
}

function refusalsOf(source: unknown): string {
  const result = generate(source);
  expect(result.css).toBeNull();
  expect(result.ts).toBeNull();
  return result.refusals.join("\n");
}

describe("design:tokens generation", () => {
  it("accepts the pinned v19 design system", () => {
    const result = generate(pinned());
    expect(result.refusals).toEqual([]);
    expect(result.css).not.toBeNull();
    expect(result.ts).not.toBeNull();
  });

  it("matches the committed generated files byte for byte", () => {
    const { css, ts } = generate(pinned());
    expect(drift(repoRoot, { [CSS_FILE]: css, [TS_FILE]: ts })).toEqual([]);
  });

  it("derives one delay per duration and never reads one from the source", () => {
    const { css } = generate(pinned());
    expect(css).toContain("--delay-none: 0ms;");
    expect(css).toContain("--delay-after-ticket-call: var(--duration-ticket-call);");
    const durations = Object.keys(tokens.duration);
    expect(Object.keys(tokens.delay)).toEqual(["none", ...durations.map((d) => `after-${d}`)]);
    for (const name of durations) {
      expect(tokens.delay[`after-${name}` as keyof typeof tokens.delay]).toBe(
        tokens.duration[name as keyof typeof tokens.duration],
      );
    }
  });

  it("emits the motion object spec 07 section 2 describes", () => {
    expect(tokens.duration["ticket-call"]).toBe(950);
    expect(tokens.duration.blink).toBe(700);
    expect(tokens.easing.standard).toBe("cubic-bezier(0.2, 0, 0, 1)");
    expect(tokens.value.quiet).toBe(0.38);
    expect(tokens.value["behind-drawer"]).toBe(0.5);
    expect(tokens.value["ticket-dot-r"]).toBe(4.5);
    expect(tokens.value["ticket-lane"]).toBe(44);
    expect(Object.isFrozen(tokens)).toBe(true);
    expect(Object.isFrozen(tokens.duration)).toBe(true);
  });

  it("puts each self-hosted font variable first and makes mono-badge upper case", () => {
    const { css } = generate(pinned());
    expect(css).toMatch(/--font-sans: var\(--font-geist-sans\), Geist,/);
    expect(css).toMatch(/--font-mono: var\(--font-geist-mono\), "Geist Mono",/);
    expect(css).toMatch(/\.type-mono-badge \{[^}]*text-transform: uppercase;/);
    expect(css).toContain("color-scheme: dark;");
  });

  // Spec 08 section 3: a utility overrides design CSS, so `type-body text-xs` is 12px. The custom
  // properties stay outside every layer, so they still beat Tailwind's `@layer theme`.
  it("puts the type classes in the components layer and the custom properties outside every layer", () => {
    const { css } = generate(pinned());
    if (css === null) throw new Error("the pinned source was refused");
    expect(css.match(/@layer\b/g)).toEqual(["@layer"]);
    const layer = css.indexOf("@layer components {");
    expect(layer).toBeGreaterThan(css.indexOf(":root {"));
    expect(css.slice(0, layer)).not.toMatch(/^\s*\.type-/m);
    for (const name of REQUIRED_TYPE_STYLES) {
      expect(css.slice(layer)).toContain(`\n  .type-${name} {\n`);
    }
    expect(css.endsWith("  }\n}\n")).toBe(true);
  });
});

describe("design:tokens refusals (spec 07 section 2.8)", () => {
  it("refuses a file that does not validate against the schema", () => {
    const source = pinned();
    source["spacing"] = { tokens: [] };
    expect(refusalsOf(source)).toMatch(/does not validate/);
  });

  it("refuses a missing named token", () => {
    const source = pinned();
    remove(source.duration, "duration-ticket-call");
    expect(refusalsOf(source)).toContain("the token duration-ticket-call is missing");
  });

  it("refuses a signal without its -dim partner", () => {
    const source = pinned();
    remove(source.color, "color-signal-tool-dim");
    expect(refusalsOf(source)).toContain("color-signal-tool has no -dim partner");
  });

  it("refuses a -dim that is not a literal colour", () => {
    const source = pinned();
    setValue(
      source.color,
      "color-signal-hitl-dim",
      "color-mix(in srgb, var(--color-signal-hitl) 38%, var(--color-bg-surface))",
    );
    expect(refusalsOf(source)).toContain("color-signal-hitl-dim is not a literal colour");
  });

  it("holds a hyphenated signal name to both -dim rules", () => {
    const alone = pinned();
    add(alone.color, "color-signal-tool-call", "#22d3ee");
    expect(refusalsOf(alone)).toContain("color-signal-tool-call has no -dim partner");

    const mixed = pinned();
    add(mixed.color, "color-signal-tool-call", "#22d3ee");
    add(
      mixed.color,
      "color-signal-tool-call-dim",
      "color-mix(in srgb, var(--color-signal-tool-call) 38%, var(--color-bg-surface))",
    );
    expect(refusalsOf(mixed)).toContain("color-signal-tool-call-dim is not a literal colour");

    const paired = pinned();
    add(paired.color, "color-signal-tool-call", "#22d3ee");
    add(paired.color, "color-signal-tool-call-dim", "#164e5a");
    expect(generate(paired).refusals).toEqual([]);
  });

  it("refuses a colour that does not parse", () => {
    const source = pinned();
    setValue(source.color, "color-text-muted", "grey-ish");
    expect(refusalsOf(source)).toContain("color-text-muted is not a parseable colour");
  });

  it("refuses a signal-error token (D-037)", () => {
    const source = pinned();
    add(source.color, "color-signal-error", "#f43f5e");
    add(source.color, "color-signal-error-dim", "#672432");
    expect(refusalsOf(source)).toContain("errors and refusals use color-signal-hitl (D-037)");
  });

  it.each([["0.12s"], ["120.5ms"], ["fast"]])(
    "refuses a duration that is not an integer number of milliseconds (%s)",
    (value) => {
      const source = pinned();
      setValue(source.duration, "duration-fast", value);
      expect(refusalsOf(source)).toContain(
        "duration-fast is not an integer number of milliseconds",
      );
    },
  );

  it("refuses a motion value that is not a number", () => {
    const source = pinned();
    setValue(source["motion"] as Family, "opacity-quiet", "quiet");
    expect(refusalsOf(source)).toContain("opacity-quiet is not a number");
  });

  it("refuses two motion values that lose their prefixes to the same key", () => {
    const source = pinned();
    add(source["motion"] as Family, "value-quiet", "0.5");
    expect(refusalsOf(source)).toContain(
      'motion: opacity-quiet and value-quiet both become the key "quiet"',
    );
  });

  it("refuses an easing that does not parse", () => {
    const source = pinned();
    setValue(source.ease, "ease-standard", "springy");
    expect(refusalsOf(source)).toContain("ease-standard is not a CSS easing function");
  });

  it("refuses a delay written by hand", () => {
    const source = pinned();
    add(source.duration, "delay-after-fast", "120ms");
    expect(refusalsOf(source)).toContain("delay-after-fast is a delay written by hand");
  });

  it("refuses a missing type style", () => {
    const source = pinned();
    for (const group of source.type.groups) {
      group.styles = group.styles.filter((style) => style.name !== "mono-badge");
    }
    expect(refusalsOf(source)).toContain("the style mono-badge is missing");
  });

  it("refuses a style that names an undefined family", () => {
    const source = pinned();
    const group = source.type.groups.find((g) => g.family === "mono");
    if (group === undefined) throw new Error("no mono group in the pinned source");
    group.family = "serif";
    expect(refusalsOf(source)).toContain("names the undefined family serif");
  });

  it("refuses a family with no self-hosted next/font variable", () => {
    const source = pinned();
    source.type.families["serif"] = "Georgia, serif";
    expect(refusalsOf(source)).toContain("the family serif has no self-hosted next/font variable");
  });
});

describe("design:tokens arguments", () => {
  function run(args: string[]): { status: number | null; output: string } {
    const result = spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
    return { status: result.status, output: `${result.stdout}${result.stderr}` };
  }

  it("reads --check and --root <dir> in either order", () => {
    expect(parseArgs([])).toEqual({ ok: true, check: false, root: null });
    expect(parseArgs(["--check", "--root", "x"])).toEqual({ ok: true, check: true, root: "x" });
    expect(parseArgs(["--root", "x", "--check"])).toEqual({ ok: true, check: true, root: "x" });
  });

  it.each([
    [["--root"], "--root needs a directory after it"],
    [["--root", "--check"], "--root needs a directory after it"],
    [["--root", ""], "--root needs a directory after it"],
    [["--chek"], "unknown argument: --chek"],
    [["--check", "extra"], "unknown argument: extra"],
    [["--check", "--check"], "--check is given twice"],
    [["--root", "a", "--root", "b"], "--root is given twice"],
  ])("refuses %j", (args, error) => {
    expect(parseArgs(args)).toEqual({ ok: false, error });
  });

  // Exit 2 before anything is read or written, so a mistyped flag cannot write the files instead
  // of checking them, and cannot look like a pass.
  it.each([[["--root"]], [["--root", "--check"]], [["--chek"]]])(
    "exits 2 with the usage line on %j",
    (args) => {
      const result = run(args);
      expect(result.status).toBe(2);
      expect(result.output).toContain("usage: pnpm design:tokens [--check] [--root <dir>]");
      expect(result.output).not.toContain("wrote");
    },
  );
});

describe("design:tokens --check (drift)", () => {
  let dir = "";

  afterEach(() => {
    if (dir !== "") rmSync(dir, { recursive: true, force: true });
    dir = "";
  });

  function tree(): string {
    dir = mkdtempSync(path.join(tmpdir(), "design-tokens-"));
    for (const file of [SOURCE_FILE, CSS_FILE, TS_FILE]) {
      cpSync(path.join(repoRoot, file), path.join(dir, file), { recursive: true });
    }
    return dir;
  }

  function check(root: string): { status: number | null; output: string } {
    const run = spawnSync(process.execPath, [script, "--check", "--root", root], {
      encoding: "utf8",
    });
    return { status: run.status, output: `${run.stdout}${run.stderr}` };
  }

  it("passes on an untouched copy of the repository's files", () => {
    expect(check(tree()).status).toBe(0);
  });

  it("fails when a generated file was edited by hand", () => {
    const root = tree();
    const css = path.join(root, CSS_FILE);
    writeFileSync(
      css,
      readFileSync(css, "utf8").replace(
        "--color-text-faint: #7d8590;",
        "--color-text-faint: #5a626e;",
      ),
    );
    const result = check(root);
    expect(result.status).toBe(1);
    expect(result.output).toContain(`${CSS_FILE} differs`);
  });

  it("fails when the pinned source changed and the files were not regenerated", () => {
    const root = tree();
    const sourceFile = path.join(root, SOURCE_FILE);
    const source = JSON.parse(readFileSync(sourceFile, "utf8")) as Source;
    setValue(source.duration, "duration-fast", "100ms");
    writeFileSync(sourceFile, JSON.stringify(source));
    const result = check(root);
    expect(result.status).toBe(1);
    expect(result.output).toContain(`${CSS_FILE} differs`);
    expect(result.output).toContain(`${TS_FILE} differs`);
  });

  it("fails when a generated file is missing", () => {
    const root = tree();
    rmSync(path.join(root, TS_FILE));
    const result = check(root);
    expect(result.status).toBe(1);
    expect(result.output).toContain(`${TS_FILE} is missing`);
  });

  it("fails, and generates nothing, when the source is refused", () => {
    const root = tree();
    const sourceFile = path.join(root, SOURCE_FILE);
    const source = JSON.parse(readFileSync(sourceFile, "utf8")) as Source;
    remove(source.color, "color-signal-agent-dim");
    writeFileSync(sourceFile, JSON.stringify(source));
    const result = check(root);
    expect(result.status).toBe(1);
    expect(result.output).toContain("color-signal-agent has no -dim partner");
  });
});
