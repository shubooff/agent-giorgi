// pnpm trace:record <queryId> | --all — S-6, spec 04 section 9, D-005. Records a featured query
// against the local live endpoint and writes `traces/<queryId>.json`, so a chip plays a run that
// really happened, with its measured durations and token counts.
//
// - The target is `TARGET` in scripts/record-trace-core.mjs, `http://127.0.0.1:3000`, and nothing
//   changes it. Start `corepack pnpm dev` first, with `LIVE_AGENT=on` and the model key in
//   `.env.local`: the script refuses to start without either and names which is missing, never a
//   value.
// - A web query costs one model run; the MCP query (`mcp-skills`) runs no model.
// - A refused gate, a `run-error`, a verdict other than `verified`, an MCP error or a trace that
//   fails `TraceSchema` or the registry-aware checks writes nothing: the old file stays and the
//   reason is printed. `--all` records every featured query but the contact one in config order,
//   writes those that worked and exits 1 if any did not.
// - The contact query is never recorded: the page plays the scripted sequence for it (#174), and
//   its live run fails the grounding check (#248). Asked for by id, it exits 2 saying so (D-074).
// - The text is formatted by the project's formatter before it is written, so a commit's
//   pre-commit hook has nothing to change in it. A formatter that fails writes nothing and says
//   why. Nothing else edits it.
//
// Exit 0 when every requested query was written, 1 when one was not or the gate refused, 2 on a
// bad argument, an unknown query id or the contact query's id.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import {
  describeTrace,
  envGate,
  formatTrace,
  localEnv,
  parseRecordArgs,
  queriesToRecord,
  recordAndWrite,
  TARGET,
} from "./record-trace-core.mjs";
import { loadRegistry, moduleUrl, registerTsHooks, repoRoot } from "./node-registry.mjs";

const args = parseRecordArgs(process.argv.slice(2));
if (!args.ok) {
  console.error(`trace:record: ${args.error}`);
  process.exit(2);
}

registerTsHooks();
const { AgentEventSchema, AgentRefusalSchema, TraceSchema } = await import(
  moduleUrl("src/lib/schema/index.ts")
);
const { traceProblems } = await import(moduleUrl("src/lib/content/traces.ts"));
const { resultFacts } = await import(moduleUrl("src/lib/agent/results.ts"));
const { contactQuery } = await import(moduleUrl("src/lib/replay/contact-query.ts"));
const registry = await loadRegistry();

const picked = queriesToRecord(args, registry.featured, contactQuery(registry.config).id);
if (!picked.ok) {
  console.error(`trace:record: ${picked.error}`);
  process.exit(2);
}
const { queries } = picked;

const missing = envGate(localEnv(process.env, repoRoot));
if (missing.length > 0) {
  for (const line of missing) console.error(`trace:record: ${line}`);
  console.error(
    "trace:record: live mode needs both, in .env.local, before `corepack pnpm dev` starts. Nothing was recorded.",
  );
  process.exit(1);
}

const dir = path.join(repoRoot, "traces");
mkdirSync(dir, { recursive: true });
const oxfmt = path.join(repoRoot, "node_modules", ".bin", "oxfmt");
const deps = {
  AgentEventSchema,
  AgentRefusalSchema,
  TraceSchema,
  traceProblems,
  resultFacts,
  registry,
};
const io = {
  fetch: globalThis.fetch,
  now: () => performance.now(),
  today: () => new Date(),
  newRunId: () => crypto.randomUUID(),
  dir,
  format: (file, text) =>
    formatTrace(file, text, (formatArgs, input) =>
      spawnSync(oxfmt, formatArgs, { input, encoding: "utf8", cwd: repoRoot }),
    ),
  writeFile: (file, text) => writeFileSync(file, text),
};

console.log(`trace:record: target ${TARGET}`);
let failed = 0;
for (const query of queries) {
  const result = await recordAndWrite(query, deps, io);
  if (result.ok) {
    console.log(
      `trace:record: wrote ${path.relative(repoRoot, result.file)} (${describeTrace(result.trace)})`,
    );
  } else {
    failed += 1;
    console.error(`trace:record: ${query.id}: nothing written\n${result.message}`);
  }
}
process.exit(failed > 0 ? 1 : 0);
