// pnpm check:content — spec 00 section 2, spec 01 section 5, rule 20. Parses agent.config.ts,
// every file under content/ and every file in traces/ against the schemas, runs the registry's
// cross-reference checks and the registry-aware trace checks, so a content error is caught without
// a build.
//
// Why it imports TypeScript: the schemas and the registry are the one source (rule 12), and this
// script must use them rather than restate them. Node 24 strips the types itself; the resolve hook
// below only turns the extensionless and `@/`-prefixed specifiers the application uses into file
// paths, which bundlers do and Node does not.
//
// It is also the release gate (D-016, spec 01 section 5): it exits non-zero while any content item
// carries `sample: true` or `identity.sample` is true, which it is meant to do until W-6.
// `--allow-samples` runs the validation without the gate. It is never wired into `pnpm check` or
// into CI per push, because it is designed to fail until the owner's content is in.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as z from "zod";

const repoRoot = path.resolve(import.meta.dirname, "..");

const args = process.argv.slice(2);
const allowSamples = args.includes("--allow-samples");
const unknown = args.filter((arg) => arg !== "--allow-samples");
if (unknown.length > 0) {
  console.error(`check:content: unknown argument(s): ${unknown.join(", ")}`);
  console.error("check:content: usage: pnpm check:content [--allow-samples]");
  process.exit(2);
}

function firstThatExists(...candidates) {
  return candidates.find((candidate) => existsSync(candidate));
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const base = path.join(repoRoot, "src", specifier.slice(2));
      const file = firstThatExists(`${base}.ts`, path.join(base, "index.ts"), base);
      if (file === undefined) throw new Error(`cannot resolve '${specifier}'`);
      return { url: pathToFileURL(file).href, shortCircuit: true };
    }
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (!specifier.startsWith(".")) throw error;
      const base = path.join(path.dirname(fileURLToPath(context.parentURL)), specifier);
      const file = firstThatExists(`${base}.ts`, path.join(base, "index.ts"));
      if (file === undefined) throw error;
      return { url: pathToFileURL(file).href, shortCircuit: true };
    }
  },
});

function fail(message) {
  console.error(`check:content: ${message}`);
  process.exit(1);
}

function moduleUrl(...parts) {
  return pathToFileURL(path.join(repoRoot, ...parts)).href;
}

function contentFiles(dir, found = []) {
  if (!existsSync(dir)) return found;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) contentFiles(full, found);
    else if (entry.isFile() && entry.name.endsWith(".ts")) found.push(full);
  }
  return found;
}

const { TraceSchema } = await import(moduleUrl("src/lib/schema/index.ts"));
const { parseContentEntries } = await import(moduleUrl("src/lib/content/load.ts"));
const { buildRegistry } = await import(moduleUrl("src/lib/content/build.ts"));
const { traceProblems } = await import(moduleUrl("src/lib/content/traces.ts"));

let config;
try {
  config = (await import(moduleUrl("agent.config.ts"))).default;
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

// The same keys Turbopack's glob produces, so a message from this script and one from a build name
// the same path (src/lib/content/modules.ts).
const modules = {};
for (const file of contentFiles(path.join(repoRoot, "content"))) {
  const key = `/${path.relative(repoRoot, file).split(path.sep).join("/")}`;
  try {
    modules[key] = await import(pathToFileURL(file).href);
  } catch (error) {
    fail(`${key}: could not be imported\n${error instanceof Error ? error.message : error}`);
  }
}

let registry;
try {
  registry = buildRegistry(config, parseContentEntries(modules));
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

const tracesDir = path.join(repoRoot, "traces");
const traceFiles = existsSync(tracesDir)
  ? readdirSync(tracesDir)
      .filter((name) => name.endsWith(".json"))
      .toSorted()
  : [];

for (const name of traceFiles) {
  const file = `traces/${name}`;
  let data;
  try {
    data = JSON.parse(readFileSync(path.join(tracesDir, name), "utf8"));
  } catch (error) {
    fail(`${file}: is not valid JSON\n${error instanceof Error ? error.message : error}`);
  }
  const parsed = TraceSchema.safeParse(data);
  if (!parsed.success) {
    fail(`${file}: does not match TraceSchema\n${z.prettifyError(parsed.error)}`);
  }
  if (`${parsed.data.queryId}.json` !== name) {
    fail(`${file}: holds queryId '${parsed.data.queryId}'; the file must be named after it`);
  }
  const problems = traceProblems(parsed.data, registry);
  if (problems.length > 0) {
    fail(`${file}: is stale against the registry\n${problems.map((p) => `  ${p}`).join("\n")}`);
  }
}

console.log(
  `check:content: agent.config.ts, ${registry.items.length} content item(s) and ${traceFiles.length} trace file(s) validate; cross-references resolve.`,
);

// Step 2 of spec 01 section 5: the release gate. Deliberately fails while the content is samples.
const samples = registry.items.filter((item) => item.sample).map((item) => item.id);
const identityIsSample = registry.config.identity.sample;

if (allowSamples) {
  console.log(
    `check:content: --allow-samples, so the release gate did not run. ${samples.length} sample item(s); identity.sample is ${identityIsSample}.`,
  );
  process.exit(0);
}

if (samples.length > 0 || identityIsSample) {
  for (const id of samples) {
    console.error(`check:content: ${id} carries sample: true`);
  }
  if (identityIsSample) {
    console.error("check:content: agent.config.ts identity.sample is true");
  }
  fail(
    `${samples.length} sample content item(s)${identityIsSample ? " and a sample identity" : ""} remain (D-016). ` +
      "This is expected until W-6 replaces them: the gate is the release's, not a per-push check. " +
      "Use --allow-samples to validate without it.",
  );
}

console.log(
  "check:content: no sample content remains and identity.sample is false. The release gate passes.",
);
