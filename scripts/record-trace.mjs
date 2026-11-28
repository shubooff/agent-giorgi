// pnpm trace:record <queryId> — spec 04 section 9, D-005. Records one featured query from the live
// endpoint into traces/, so a chip plays a run that really happened, with the durations and token
// counts the run measured.
//
// It never invents an event and never edits one: every line the endpoint wrote is parsed with
// `AgentEventSchema` and kept as it arrived. If anything fails, nothing is written and the old file
// stays, so a bad run cannot replace a good recording.
//
// It does not read `.env.local` (rule 10). Whether live mode is on and whether a key is present are
// questions the endpoint answers: a 503 `live-off` carries the reason, and this script reports the
// variable to set and stops.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as z from "zod";

const repoRoot = path.resolve(import.meta.dirname, "..");

function firstThatExists(...candidates) {
  return candidates.find((candidate) => existsSync(candidate));
}

// The same resolve hook check-content.mjs uses: Node 24 strips the types itself, and this only
// turns the extensionless and `@/`-prefixed specifiers the application uses into file paths.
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
  console.error(`trace:record: ${message}`);
  process.exit(1);
}

function moduleUrl(...parts) {
  return pathToFileURL(path.join(repoRoot, ...parts)).href;
}

const args = process.argv.slice(2);
let noStart = false;
let port = 3000;
let server_ = null;
let queryId;
for (let at = 0; at < args.length; at += 1) {
  const arg = args[at];
  if (arg === "--no-start") noStart = true;
  else if (arg === "--port") port = Number(args[(at += 1)]);
  else if (arg === "--server") server_ = args[(at += 1)];
  else if (arg.startsWith("--")) {
    console.error(`trace:record: unknown argument '${arg}'`);
    process.exit(2);
  } else if (queryId === undefined) queryId = arg;
  else {
    console.error("trace:record: one query id at a time.");
    process.exit(2);
  }
}
const origin = server_ ?? `http://127.0.0.1:${String(port)}`;

if (queryId === undefined) {
  console.error(
    "trace:record: usage: pnpm trace:record <queryId> [--server <origin>] [--port <n>] [--no-start]",
  );
  process.exit(2);
}

const { AgentEventSchema, TraceSchema } = await import(moduleUrl("src/lib/schema/index.ts"));
const config = (await import(moduleUrl("agent.config.ts"))).default;

const query = config.featuredQueries.find((one) => one.id === queryId);
if (query === undefined) {
  fail(
    `'${queryId}' is not a featured query. The ids are: ${config.featuredQueries
      .map((one) => one.id)
      .join(", ")}`,
  );
}
if (query.kind !== "trace") {
  // The contact chip's sequence is scripted in code, because the message is the visitor's (D-005,
  // D-018). Recording it would record a draft nobody wrote.
  fail(`'${queryId}' is a '${query.kind}' query, and only 'trace' queries are recorded (D-005).`);
}

async function reachable(url) {
  try {
    await fetch(url, { method: "GET" });
    return true;
  } catch {
    return false;
  }
}

let server = null;
if (!(await reachable(origin))) {
  if (noStart) fail(`nothing is listening on ${origin} and --no-start was given.`);
  console.log(`trace:record: nothing on ${origin}; starting next dev on port ${String(port)}.`);
  server = spawn(
    path.join(repoRoot, "node_modules", ".bin", "next"),
    ["dev", "--port", String(port)],
    {
      cwd: repoRoot,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  server.stderr.on("data", (chunk) => process.stderr.write(`[next] ${String(chunk)}`));

  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (await reachable(origin)) break;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (!(await reachable(origin))) {
    server.kill("SIGTERM");
    fail(`next dev did not answer on ${origin} within 90 seconds.`);
  }
}

function stopServer() {
  if (server !== null) {
    server.kill("SIGTERM");
    server = null;
  }
}

const endpoint = new URL("/api/agent", origin).href;
console.log(`trace:record: ${queryId} -> ${endpoint}`);

let response;
try {
  response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: query.prompt }),
  });
} catch (error) {
  stopServer();
  fail(`the request to ${endpoint} failed: ${error instanceof Error ? error.message : error}`);
}

if (!response.ok) {
  const body = await response.text();
  stopServer();
  if (response.status === 503) {
    // The two reasons the endpoint gives, and the variable each one needs. The value is never read
    // from here: the owner sets it in .env.local (spec 06 section 1).
    const reason = body.includes("no-key") ? "ANTHROPIC_API_KEY" : "LIVE_AGENT=on";
    fail(
      `the endpoint answered 503 live-off. Set ${reason} in .env.local and start the server again. Nothing was written.`,
    );
  }
  fail(`the endpoint answered ${String(response.status)}: ${body}. Nothing was written.`);
}

if (response.body === null) {
  stopServer();
  fail("the endpoint answered with no body. Nothing was written.");
}

const events = [];
let buffer = "";
const decoder = new TextDecoder();
for await (const chunk of response.body) {
  buffer += decoder.decode(chunk, { stream: true });
  let newline = buffer.indexOf("\n");
  while (newline !== -1) {
    const line = buffer.slice(0, newline).trim();
    buffer = buffer.slice(newline + 1);
    newline = buffer.indexOf("\n");
    if (line === "") continue;
    let raw;
    try {
      raw = JSON.parse(line);
    } catch {
      stopServer();
      fail(`a response line is not JSON: ${line.slice(0, 120)}. Nothing was written.`);
    }
    const parsed = AgentEventSchema.safeParse(raw);
    if (!parsed.success) {
      stopServer();
      console.error(JSON.stringify(z.treeifyError(parsed.error), null, 2));
      fail("a response line is not an AgentEvent. Nothing was written.");
    }
    events.push(parsed.data);
  }
}
if (buffer.trim() !== "") {
  stopServer();
  fail(`the response ended mid-line: ${buffer.slice(0, 120)}. Nothing was written.`);
}

stopServer();

const trace = {
  queryId,
  // The recording date, which is what the mode badge prints as `REPLAY · recorded <date>`
  // (spec 03, section 2).
  recordedAt: new Date().toISOString().slice(0, 10),
  model: config.model.id,
  prompt: query.prompt,
  events,
};

const validated = TraceSchema.safeParse(trace);
if (!validated.success) {
  console.error(JSON.stringify(z.treeifyError(validated.error), null, 2));
  fail("the recorded run is not a valid Trace. Nothing was written.");
}

const tracesDir = path.join(repoRoot, "traces");
if (!existsSync(tracesDir)) mkdirSync(tracesDir);
const file = path.join(tracesDir, `${queryId}.json`);
writeFileSync(file, `${JSON.stringify(trace, null, 2)}\n`, "utf8");

const finishEvent = events.at(-1);
const evaluation = events.find((event) => event.type === "eval-result");
const toolResults = events.filter((event) => event.type === "tool-result");
const cited = events
  .filter((event) => event.type === "text-delta")
  .map((event) => event.text)
  .join("")
  .match(/\[[a-z][a-z0-9-]*\]/g);

console.log(
  `trace:record: wrote ${path.relative(repoRoot, file)} with ${String(events.length)} events.`,
);
console.log(`trace:record: recordedAt ${trace.recordedAt}, model ${trace.model}`);
if (finishEvent?.type === "run-finish") {
  const { inputTokens, outputTokens, steps, finishReason } = finishEvent.usage;
  console.log(
    `trace:record: ${String(steps)} step(s), finishReason ${finishReason}, ` +
      `${String(inputTokens ?? "null")} input tokens, ${String(outputTokens ?? "null")} output tokens, ` +
      `${String(finishEvent.totalMs)} ms total`,
  );
} else {
  console.log(`trace:record: the run ended on '${finishEvent?.type ?? "nothing"}'.`);
}
console.log(
  `trace:record: tools called: ${
    toolResults.map((event) => `${event.nodeSlug} ${String(event.durationMs)}ms`).join(", ") ||
    "none"
  }`,
);
console.log(`trace:record: citations in the text: ${cited === null ? "none" : cited.join(" ")}`);
if (evaluation?.type === "eval-result") {
  console.log(`trace:record: verdict ${evaluation.verdict}`);
  for (const check of evaluation.checks) {
    console.log(`trace:record:   ${check.pass ? "pass" : "FAIL"} ${check.name} — ${check.detail}`);
  }
}
