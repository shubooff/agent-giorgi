// pnpm check:content — spec 00 section 2, spec 01 section 5, rule 20. Parses agent.config.ts,
// every file under content/ and every file in traces/ against the schemas, runs the registry's
// cross-reference checks and the registry-aware trace checks, so a content error is caught without
// a build.
//
// Why it imports TypeScript: the schemas and the registry are the one source (rule 12), and this
// script must use them rather than restate them (scripts/node-registry.mjs, which
// `pnpm trace:record` shares).
//
// It is also the release gate (D-016, spec 01 section 5): it exits non-zero while any content item
// carries `sample: true` or `identity.sample` is true, which it is meant to do until W-6.
// `--allow-samples` runs the validation without the gate. It is never wired into `pnpm check` or
// into CI per push, because it is designed to fail until the owner's content is in.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import * as z from "zod";
import { loadRegistry, moduleUrl, registerTsHooks, repoRoot } from "./node-registry.mjs";

const args = process.argv.slice(2);
const allowSamples = args.includes("--allow-samples");
const unknown = args.filter((arg) => arg !== "--allow-samples");
if (unknown.length > 0) {
  console.error(`check:content: unknown argument(s): ${unknown.join(", ")}`);
  console.error("check:content: usage: pnpm check:content [--allow-samples]");
  process.exit(2);
}

function fail(message) {
  console.error(`check:content: ${message}`);
  process.exit(1);
}

registerTsHooks();
const { TraceSchema } = await import(moduleUrl("src/lib/schema/index.ts"));
const { traceProblems } = await import(moduleUrl("src/lib/content/traces.ts"));

let registry;
try {
  registry = await loadRegistry();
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
