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
const ALLOWED_PACKAGES = ["@ai-sdk/anthropic", "ai", "server-only", "zod"];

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
  return found;
}

function walk(root: string): Graph {
  return moduleGraph([path.join(root, ROUTE)], { aliases: readAliases(root) });
}

describe("the agent route's module graph (finding R2)", () => {
  it("never reaches the mail function, the contact route or a mail package", () => {
    const graph = walk(repoRoot);
    expect(violations(graph, repoRoot)).toEqual([]);
  });

  it("is a real walk: it reaches the adapter, the live tools and the ledger", () => {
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
