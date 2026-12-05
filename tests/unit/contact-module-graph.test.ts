import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { moduleGraph, readAliases } from "../../scripts/source-scan.mjs";

// S-5's "done when", second half (spec 04 sections 8 and 11, rule 5): nothing but POST /api/contact
// can reach the send function. Rule 5's script says who may import the sender and name
// `dispatchContact` file by file; this suite walks the module graph, every import form through
// scripts/source-scan.mjs, from every code file under src/ other than the contact route and the
// sender, and asserts none of them reaches `src/lib/agent/dispatch.ts` or the `resend` package.
// tests/unit/agent-module-graph.test.ts proves the same for `/api/agent` alone, with a planted tree
// for each import form, and `pnpm check:routes` for its build.

const repoRoot = path.resolve(import.meta.dirname, "..", "..");
const CONTACT_ROUTE = "src/app/api/contact/route.ts";
const SENDER = "src/lib/agent/dispatch.ts";
const CODE = /\.[cm]?[jt]sx?$/;

const relative = (file: string) => path.relative(repoRoot, file).split(path.sep).join("/");

function codeFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) codeFiles(full, found);
    else if (CODE.test(entry.name) && !entry.name.endsWith(".d.ts")) found.push(full);
  }
  return found;
}

const aliases = readAliases(repoRoot);
const walk = (entries: string[]) => moduleGraph(entries, { aliases, root: repoRoot });

describe("only POST /api/contact reaches the sender (rule 5)", () => {
  const entries = codeFiles(path.join(repoRoot, "src")).filter(
    (file) => ![CONTACT_ROUTE, SENDER].includes(relative(file)),
  );

  it("walks every other code file under src/, the instrumentation and the agent route among them", () => {
    const names = entries.map(relative);
    expect(names).toEqual(
      expect.arrayContaining([
        "src/app/api/agent/route.ts",
        "src/app/api/mcp/route.ts",
        "src/app/page.tsx",
        "src/instrumentation-client.ts",
        "src/components/drawer/DraftCard.tsx",
        "src/lib/contact/endpoint.ts",
        "src/lib/agent/contact-guard.ts",
      ]),
    );
  });

  it("finds no path from any of them to the sender or the mail client, and none it cannot read", () => {
    const graph = walk(entries);
    const reached = [...graph.files.keys()].map(relative);
    expect(reached.filter((file) => file === SENDER || file === CONTACT_ROUTE)).toEqual([]);
    expect([...graph.packages.keys()].filter((name) => name === "resend")).toEqual([]);
    expect(graph.nonLiteral).toEqual([]);
    expect(graph.missed).toEqual([]);
  });

  it("is a real walk: from the contact route it reaches the sender, resend and botid", () => {
    const graph = walk([path.join(repoRoot, CONTACT_ROUTE)]);
    expect([...graph.files.keys()].map(relative)).toContain(SENDER);
    expect([...graph.packages.keys()]).toEqual(expect.arrayContaining(["resend", "botid"]));
  });
});
