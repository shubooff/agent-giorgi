import { readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import agentConfig from "../../../agent.config";
import { buildRegistry } from "../../../src/lib/content/build";
import { parseContentEntries } from "../../../src/lib/content/load";
import { type GraphLayout, layout } from "../../../src/lib/graph/layout";

// The world a browser test expects, built from the same configuration and the same content files
// the page renders from, so a world that grows needs no edit to a spec file.
//
// `src/lib/content/registry.ts` cannot be imported here: it reads the content through
// `import.meta.glob`, which is Turbopack's and does not exist in Playwright's runtime. So the files
// are walked and imported the way `scripts/check-content.mjs` does under plain Node, and handed to
// the same `buildRegistry`, which is what makes the item order — and so every chip's place — the
// page's own.

function walk(dir: URL, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const child = new URL(`${entry.name}${entry.isDirectory() ? "/" : ""}`, dir);
    if (entry.isDirectory()) walk(child, out);
    else if (entry.name.endsWith(".ts")) out.push(child.pathname);
  }
  return out;
}

export async function expectedWorld(): Promise<GraphLayout> {
  const root = new URL("../../../content/", import.meta.url);
  const files = walk(root).toSorted();
  const modules: Record<string, unknown> = {};
  for (const file of files) {
    modules[`/content/${file.slice(root.pathname.length)}`] = await import(
      pathToFileURL(file).href
    );
  }
  const registry = buildRegistry(agentConfig, parseContentEntries(modules));
  return layout(registry.config, registry.items);
}
