import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { moduleGraph, readAliases } from "../../scripts/source-scan.mjs";

// Finding R2 of the old runtime review (spec 04 section 11, S-2 #116): POST /api/agent cannot reach
// the mail function. The archived test walked imports with a regular expression that needed `from`
// or `import(`, so a bare `import "…"` — the review's plant, a route importing a relay that imports
// `dispatchContact` — passed it, as did `require`, a template-literal specifier and any alias other
// than `@/`. The walk is now scripts/source-scan.mjs, which reads every import form from the code
// with comments and literals blanked, resolves through tsconfig.json's own `paths`, and returns what
// it could not follow instead of skipping it. Each plant below is one form, written into a scratch
// tree, and each must fail the same check the real route passes.

const repoRoot = path.resolve(import.meta.dirname, "..", "..");
const ROUTE = "src/app/api/agent/route.ts";

// The packages the agent route's graph may reach. A new one is a decision, made here on purpose:
// `resend` or any other mail client is never on this list, and an alias the walk does not know
// shows up as a package that is not on it either.
//
// Y-1 (D-076) added two: `botid`, whose `checkBotId()` runs first on the route as it does on
// `/api/contact` (spec 06 section 5), and `@upstash/redis`, the shared limit store's client
// (src/lib/agent/limits.ts). Neither sends mail.
//
// The review of batch b-24 (finding 1) added `next`: `after()` from `next/server`, which settles a
// run's reservation of the daily budget once the response has finished (src/lib/agent/limits.ts).
// It is the framework the route already runs in, and it sends no mail.
const ALLOWED_PACKAGES = [
  "@ai-sdk/anthropic",
  "@upstash/redis",
  "ai",
  "botid",
  "next",
  "server-only",
  "zod",
];

type Graph = ReturnType<typeof moduleGraph>;

/** What makes a graph unsafe: everything the review's fix asks the walk to refuse. */
function violations(graph: Graph, root: string): string[] {
  const found: string[] = [];
  for (const file of graph.files.keys()) {
    const relative = path.relative(root, file).split(path.sep).join("/");
    if (/(?:^|\/)dispatch\.[cm]?[jt]sx?$/.test(relative)) found.push(`reaches ${relative}`);
    if (relative.startsWith("src/app/api/contact/")) found.push(`reaches ${relative}`);
  }
  for (const name of graph.packages.keys()) {
    if (!ALLOWED_PACKAGES.includes(name)) found.push(`reaches the package ${name}`);
  }
  for (const miss of graph.unresolved) found.push(`cannot resolve ${miss.specifier}`);
  for (const dynamic of graph.nonLiteral) found.push(`cannot follow a ${dynamic.form} import`);
  for (const miss of graph.missed) found.push(`the scanner missed ${miss.specifier}`);
  return found;
}

function walk(root: string): Graph {
  return moduleGraph([path.join(root, ROUTE)], { aliases: readAliases(root), root });
}

describe("the agent route's module graph (finding R2)", () => {
  it("never reaches the mail function, the contact route or a mail package", () => {
    const graph = walk(repoRoot);
    expect(violations(graph, repoRoot)).toEqual([]);
  });

  it("is a real walk: it reaches the adapter, the live tools, the ledger and the content", () => {
    const reached = [...walk(repoRoot).files.keys()].map((file) =>
      path.relative(repoRoot, file).split(path.sep).join("/"),
    );
    expect(reached).toEqual(
      expect.arrayContaining([
        "src/lib/agent/live-adapter.ts",
        "src/lib/agent/live-tools.ts",
        "src/lib/agent/ledger.ts",
        "src/lib/agent/tools.ts",
        "src/lib/schema/index.ts",
        // Through `import.meta.glob("/content/**/*.ts")` in src/lib/content/modules.ts, which the
        // walk did not expand before the review of batch b-19 (finding M5).
        "src/lib/content/modules.ts",
        "content/about.ts",
      ]),
    );
  });
});

// The scratch tree: a tsconfig with the project's `@/` alias and a second one, `~/`, because the
// archived walk resolved `@/` alone; a sender that imports a mail package; a contact route that
// calls it; and a relay that imports the sender. Each plant replaces the agent route.
const scratch = mkdtempSync(path.join(tmpdir(), "agent-graph-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const BASE: Record<string, string> = {
  "tsconfig.json": JSON.stringify({
    compilerOptions: { paths: { "@/*": ["./src/*"], "~/*": ["./src/*"] } },
  }),
  "src/lib/agent/dispatch.ts": [
    'import { Resend } from "resend";',
    "export async function dispatchContact(message: string): Promise<void> {",
    '  await new Resend("key").emails.send({ text: message });',
    "}",
  ].join("\n"),
  "src/lib/agent/relay.ts": [
    'import { dispatchContact } from "./dispatch";',
    "export const relay = dispatchContact;",
  ].join("\n"),
  "src/lib/agent/types.ts": "export type Draft = { readonly message: string };\n",
  "src/app/api/contact/route.ts":
    'import { dispatchContact } from "@/lib/agent/dispatch";\nvoid dispatchContact;\n',
  "src/lib/agent/mailer.ts": 'export const load = () => import("resend");\n',
};

let tree = 0;
function plant(route: string, extra: Record<string, string> = {}): string {
  tree += 1;
  const root = path.join(scratch, String(tree));
  for (const [file, text] of Object.entries({ ...BASE, ...extra, [ROUTE]: route })) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  }
  return root;
}

describe("a planted path from the agent route to the sender fails the walk (R2)", () => {
  it.each([
    [
      "a named import",
      'import { dispatchContact } from "@/lib/agent/dispatch";\nvoid dispatchContact;',
    ],
    // The review's own plant: a bare side-effect import of a relay that imports the sender.
    ["a bare import of a relay", 'import "@/lib/agent/relay";'],
    ["a relative bare import", "import '../../../lib/agent/relay';"],
    ["export … from", 'export { relay } from "../../../lib/agent/relay";'],
    ["export * from", 'export * from "@/lib/agent/relay";'],
    ["a dynamic import", 'export const go = () => import("@/lib/agent/relay");'],
    [
      "a dynamic import of a template literal",
      "export const go = () => import(`@/lib/agent/relay`);",
    ],
    ["require", 'export const go = () => require("@/lib/agent/relay");'],
    ["TypeScript's import-equals", 'import relay = require("@/lib/agent/relay");\nvoid relay;'],
    ["another tsconfig alias", 'import "~/lib/agent/relay";'],
    ["the contact route", 'import "@/app/api/contact/route";'],
    ["a mail package directly", 'import { Resend } from "resend";\nvoid Resend;'],
    ["a mail package by dynamic import, one module away", 'import "@/lib/agent/mailer";'],
    [
      "a dynamic import the walk cannot follow",
      "const target = '@/lib/agent/relay';\nexport const go = () => import(target);",
    ],
    [
      "a require the walk cannot follow",
      'export const go = (name: string) => require("@/lib/agent/" + name);',
    ],
    ["a specifier that resolves to nothing", 'import "./relay-moved";'],
    ["an alias the tsconfig does not define", 'import "#agent/relay";'],
    // Erased at runtime, but the walk follows it on purpose: the sender's module has no business
    // in this graph at all, and a type import is one edit away from a value import.
    [
      "a type-only import of the sender's module",
      'import type { Draft } from "@/lib/agent/types";\nimport type {} from "@/lib/agent/dispatch";',
    ],
  ])("%s", (_name, route) => {
    const root = plant(route);
    expect(violations(walk(root), root)).not.toEqual([]);
  });

  // The review of batch b-19 (finding M5): forms the walk did not read. Each was a path from the
  // route to the sender that passed; each now fails, followed or reported as unreadable.
  it.each([
    [
      "an import.meta.glob of the relay",
      'export const mods = import.meta.glob("/src/lib/agent/relay.ts", { eager: true });',
    ],
    [
      "a relative import.meta.glob",
      'export const mods = import.meta.glob("../../../lib/agent/*.ts", { eager: true });',
    ],
    [
      "a glob whose negative pattern names the sender (a negation is not applied)",
      'export const mods = import.meta.glob(["/src/lib/agent/*.ts", "!/src/lib/agent/dispatch.ts"]);',
    ],
    [
      "a glob of a pattern the walk cannot read",
      'const where = "/src/lib/agent/relay.ts";\nexport const mods = import.meta.glob(where);',
    ],
    [
      "a division after a property hiding a dynamic import (x.of / 2)",
      'const x = { of: 4 };\nexport const h = x.of / 2; import("@/lib/agent/relay"); export const q = 1 / 1;',
    ],
    [
      "a division after a postfix ++ hiding a require",
      'export function f(i: number) { return [i++ / 2, require("@/lib/agent/relay"), 4 / 2]; }',
    ],
    [
      "a division after a postfix -- hiding an import",
      'export function f(i: number) { return [i-- / 2, import("@/lib/agent/relay"), 4 / 2]; }',
    ],
    [
      "a division after a name called of",
      'const of = 4;\nexport const y = [of / 2, import("@/lib/agent/relay"), 1 / 1];',
    ],
    [
      "require through an alias",
      'const load = require;\nexport const go = () => load("@/lib/agent/relay");',
    ],
    ["module.require", 'export const go = () => module.require("@/lib/agent/relay");'],
    [
      "createRequire",
      'import { createRequire } from "node:module";\nexport const go = () => createRequire(import.meta.url)("resend");',
    ],
    ["eval", 'export const go = () => eval("require")("resend");'],
    ["new Function", "export const go = new Function(\"return import('resend')\");"],
    ["Function called", "export const go = Function(\"return import('resend')\");"],
  ])("%s", (_name, route) => {
    const root = plant(route);
    expect(violations(walk(root), root)).not.toEqual([]);
  });

  it("follows a glob into content/, whose file imports the relay (the review's tree)", () => {
    const root = plant('import "@/lib/content/registry";', {
      "src/lib/content/registry.ts":
        'export const modules = import.meta.glob("/content/**/*.ts", { eager: true });\n',
      "content/about.ts": 'import "@/lib/agent/relay";\nexport default { id: "about" };\n',
    });
    const found = violations(walk(root), root);
    expect(found).toContain("reaches src/lib/agent/dispatch.ts");
    expect(found).toContain("reaches the package resend");
  });

  // Correctness finding 7: JSX is not code. The route imports a .tsx module whose JSX hid an import
  // of the relay from a scanner that read `</` as a regular expression, `https://` in JSX text as
  // a comment, and an apostrophe in it as a string.
  it.each([
    [
      "a closing tag",
      'export const pair = [<b key="a">a</b>, import("@/lib/agent/relay"), 1 / 2];',
    ],
    [
      "https:// in JSX text",
      'export const D = () => <p>docs: https://example.com {String(import("@/lib/agent/relay"))}</p>;',
    ],
    [
      "an apostrophe in JSX text",
      'export const D = () => <p>Don\'t {require("@/lib/agent/relay")}</p>;',
    ],
    ["/* in JSX text", 'export const D = () => <p>a /* {require("@/lib/agent/relay")} */</p>;'],
  ])("JSX: %s", (_name, label) => {
    const root = plant('import "@/lib/agent/label";', { "src/lib/agent/label.tsx": label });
    expect(violations(walk(root), root)).not.toEqual([]);
  });

  it("reads JSX text, attributes and nested elements as JSX, not as code", () => {
    const root = plant('import "@/lib/agent/label";', {
      "src/lib/agent/label.tsx": [
        'import type { Draft } from "@/lib/agent/types";',
        "export const D = (d: Draft) => (",
        '  <p title="it\'s // not /* code" data-x={d.message}>',
        '    Don\'t read https://example.com/a/b or a /* here: import("@/lib/agent/relay")',
        "    <>{d.message ? <b>yes</b> : <i>no</i>}</>",
        "  </p>",
        ");",
        "export const first = <T,>(items: readonly T[]): T | undefined => items[0];",
      ].join("\n"),
    });
    expect(violations(walk(root), root)).toEqual([]);
  });

  // The backstop: an import the lexer still misses is found by a plain regular expression and
  // fails the walk. `function () {} / 2` divides, but the lexer reads a `/` after a block's `}` as
  // a regular expression, which here runs over the import.
  it("fails on an import the lexer misses and its backstop finds", () => {
    const root = plant(
      'export const v = [function () {} / 2, import("@/lib/agent/relay"), 1 / 1];',
    );
    const graph = walk(root);
    expect(graph.missed.map((miss) => miss.specifier)).toEqual(["@/lib/agent/relay"]);
    expect(violations(graph, root)).toContain("reaches src/lib/agent/dispatch.ts");
  });

  it("reads a regular expression where the language does", () => {
    const root = plant(
      [
        "export function f(a: string) {",
        '  for (const m of /import "x"/g.exec(a) ?? []) void m;',
        '  if (a) /require("y")/.test(a);',
        "  return a;",
        "}",
        "export const g = (b: string) => { return b; } ;",
        'export const h = (c: string[]) => c.map((d) => /import("z")/.test(d));',
      ].join("\n"),
    );
    expect(violations(walk(root), root)).toEqual([]);
  });

  it("reads a field called eval as a name, and globalThis.eval as the global", () => {
    const fields = [
      "type Run = { readonly eval: string | null; readonly other?: number };",
      "export const run: Run = { eval: null };",
      "export const verdict = (r: Run) => r.eval ?? run.eval;",
    ].join("\n");
    const named = plant(fields);
    expect(violations(walk(named), named)).toEqual([]);
    const root = plant('export const go = () => globalThis.eval("1");');
    expect(walk(root).nonLiteral.map((load) => load.form)).toEqual(["eval"]);
  });

  it("is not fooled by an import in a comment, a string or a regular expression", () => {
    const root = plant(
      [
        '// import "@/lib/agent/dispatch";',
        '/* export * from "@/lib/agent/relay"; */',
        "export const note = 'import \"@/lib/agent/relay\"';",
        'export const pattern = /import "\\.\\/dispatch"/;',
        'import type { Draft } from "@/lib/agent/types";',
        "export const shape: Draft = { message: '' };",
      ].join("\n"),
    );
    expect(violations(walk(root), root)).toEqual([]);
  });
});
