// The performance budgets of spec 09 §9 (W-4, D-071) and the pure parts of the script that checks
// them, `node scripts/perf-budget.mjs`: the arguments, the scripts a prerendered document loads, the
// fields read from a Lighthouse report, the median and the verdict. Kept apart from the script so
// the unit tests read them without building, serving or launching a browser
// (tests/unit/perf-budget.test.ts), as `check-routes-args.mjs` is for `check:routes`.
//
// The numbers are spec 09's, and a unit test reads spec 09 for them, so the table and this module
// cannot drift apart. They only ever go down (ARCHITECTURE §10); raising one needs the owner.

import { z } from "zod";

/**
 * The budgets. `scriptBytes` is the uncompressed size of the JavaScript the document of `/` loads:
 * the same number on a local production build (read from `.next/`) and on a deployment (Lighthouse's
 * `resourceSize`), whatever the server compresses with. `scriptTransferBytes` is what Lighthouse
 * reports as transferred, which depends on the server: it is the deployment's number.
 */
export const BUDGETS = Object.freeze({
  lcpMs: 2000,
  cls: 0.05,
  scriptBytes: 760_000,
  scriptTransferBytes: 240_000,
});

/**
 * How far apart Lighthouse's uncompressed script bytes and the `.next/` figure may be before the
 * script fails (b-22 review, finding 1). On 2026-12-05 a deployment's build and the local build of
 * the same commit differed by 512 bytes (its build environment), and `next start` over the local
 * build by 0; a chunk of the app is several kilobytes. Past this, Lighthouse measured another page,
 * another build, or a chunk the document does not name (a dynamic import): either way not the
 * figure the budget is about.
 */
export const SCRIPT_BYTES_TOLERANCE = 2_048;

/** The port `--serve` starts `next start` on when no `--port` is given. */
export const DEFAULT_PORT = 3160;
/** Lighthouse runs per target; the median is the measurement (spec 09 §9). */
export const DEFAULT_RUNS = 3;

const USAGE =
  "usage: node scripts/perf-budget.mjs [--build] [--url <origin> | --serve] [--port <n>] [--runs <n>] [--out <dir>]";

/**
 * @param {readonly string[]} args `process.argv.slice(2)`
 * @returns {{ ok: true, build: boolean, url: string | null, serve: boolean, port: number, runs: number, out: string | null }
 *   | { ok: false, error: string }}
 */
export function parsePerfArgs(args) {
  let build = false;
  let serve = false;
  /** @type {string | null} */
  let url = null;
  let port = DEFAULT_PORT;
  let runs = DEFAULT_RUNS;
  /** @type {string | null} */
  let out = null;
  const fail = (/** @type {string} */ error) => ({ ok: /** @type {const} */ (false), error });
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? "";
    if (arg === "--build") {
      build = true;
      continue;
    }
    if (arg === "--serve") {
      serve = true;
      continue;
    }
    const match = /^--(url|port|runs|out)(?:=(.*))?$/.exec(arg);
    if (match === null) return fail(`perf-budget: unknown argument ${arg}\n${USAGE}`);
    const name = match[1];
    let value = match[2];
    if (value === undefined) {
      value = args[index + 1];
      index += 1;
    }
    if (value === undefined || value === "" || value.startsWith("--")) {
      return fail(`perf-budget: --${name} needs a value\n${USAGE}`);
    }
    if (name === "url") {
      let parsed;
      try {
        parsed = new URL(value);
      } catch {
        return fail(`perf-budget: --url needs an http(s) origin, not ${JSON.stringify(value)}`);
      }
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return fail(`perf-budget: --url needs an http(s) origin, not ${JSON.stringify(value)}`);
      }
      url = parsed.origin;
    } else if (name === "out") {
      out = value;
    } else {
      const number = /^\d+$/.test(value) ? Number(value) : Number.NaN;
      const [min, max] = name === "port" ? [1, 65_535] : [1, 9];
      if (!Number.isInteger(number) || number < min || number > max) {
        return fail(
          `perf-budget: --${name} needs a whole number from ${min} to ${max}, not ${JSON.stringify(value)}`,
        );
      }
      if (name === "port") port = number;
      else runs = number;
    }
  }
  if (serve && url !== null)
    return fail(`perf-budget: --url and --serve are two targets; give one\n${USAGE}`);
  return { ok: true, build, url, serve, port, runs, out };
}

/**
 * The external scripts a prerendered HTML document makes a modern browser load: every `<script>`
 * with a `src`, less the `noModule` ones (Next's polyfills, which a module-capable browser skips),
 * each once and in document order. Inline scripts are part of the document's bytes, not counted.
 *
 * @param {string} html
 * @returns {string[]}
 */
export function documentScripts(html) {
  const sources = [];
  for (const [tag] of html.matchAll(/<script\b[^>]*>/gi)) {
    if (/\snomodule\b/i.test(tag)) continue;
    const src = /\ssrc="([^"]+)"/i.exec(tag)?.[1];
    if (src !== undefined && !sources.includes(src)) sources.push(src);
  }
  return sources;
}

/**
 * The median of an odd or even count; an empty list has none.
 *
 * @param {readonly number[]} values
 * @returns {number}
 */
export function median(values) {
  if (values.length === 0) throw new Error("median of no values");
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? Number.NaN;
  return sorted.length % 2 === 1 ? upper : ((sorted[middle - 1] ?? Number.NaN) + upper) / 2;
}

const NumericAudit = z.object({ numericValue: z.number().nonnegative() });

/** The part of a Lighthouse 13 JSON report the budgets read. A report without it is refused. */
export const LighthouseReportSchema = z.object({
  lighthouseVersion: z.string(),
  requestedUrl: z.string(),
  mainDocumentUrl: z.string(),
  finalDisplayedUrl: z.string(),
  configSettings: z.object({
    formFactor: z.string(),
    throttlingMethod: z.string(),
  }),
  audits: z.object({
    "largest-contentful-paint": NumericAudit,
    "cumulative-layout-shift": NumericAudit,
    "network-requests": z.object({
      details: z.object({
        items: z.array(
          z.object({
            url: z.string(),
            resourceType: z.string().optional(),
            statusCode: z.number().optional(),
            transferSize: z.number().nonnegative().optional(),
            resourceSize: z.number().nonnegative().optional(),
          }),
        ),
      }),
    }),
  }),
});

/**
 * One Lighthouse run, read: where it ended (the main document's URL, the URL displayed at the end,
 * and the main document's status, `null` when the document is not among the requests), LCP, CLS
 * and the JavaScript the page loaded, transferred and uncompressed. Throws a Zod error on a report
 * of another shape.
 *
 * @param {unknown} json the parsed report
 */
export function readLighthouse(json) {
  const report = LighthouseReportSchema.parse(json);
  const items = report.audits["network-requests"].details.items;
  const scripts = items.filter((item) => item.resourceType === "Script");
  const document = items.find(
    (item) => item.resourceType === "Document" && item.url === report.mainDocumentUrl,
  );
  return {
    version: report.lighthouseVersion,
    url: report.requestedUrl,
    mainDocumentUrl: report.mainDocumentUrl,
    finalUrl: report.finalDisplayedUrl,
    documentStatus: document?.statusCode ?? null,
    formFactor: report.configSettings.formFactor,
    throttling: report.configSettings.throttlingMethod,
    lcpMs: report.audits["largest-contentful-paint"].numericValue,
    cls: report.audits["cumulative-layout-shift"].numericValue,
    scriptCount: scripts.length,
    scriptTransferBytes: scripts.reduce((sum, item) => sum + (item.transferSize ?? 0), 0),
    scriptBytes: scripts.reduce((sum, item) => sum + (item.resourceSize ?? 0), 0),
  };
}

/** @param {string} url */
function originOf(url) {
  try {
    return new URL(url).origin;
  } catch {
    return url;
  }
}

/**
 * Why a Lighthouse run did not measure the app at `origin`, one line per reason; none when it did
 * (b-22 review, finding 1). A run that loaded no script, ended on another origin (a sign-in
 * redirect, a wrong `--url`) or got a main document that is not 2xx measured some other page, and
 * its figures — 0 bytes, a fast LCP — would pass every budget.
 *
 * @param {ReturnType<typeof readLighthouse>} run a run, as `readLighthouse` reads it
 * @param {string} origin the origin that was asked for, as `new URL(...).origin` writes it
 * @returns {string[]}
 */
export function runProblems(run, origin) {
  const problems = [];
  for (const [what, url] of /** @type {const} */ ([
    ["the main document", run.mainDocumentUrl],
    ["the page displayed at the end", run.finalUrl],
  ])) {
    if (originOf(url) !== origin) problems.push(`${what} is ${url}, not on ${origin}`);
  }
  const status = run.documentStatus;
  if (status === null || status < 200 || status > 299) {
    problems.push(`the main document answered ${status ?? "nothing Lighthouse recorded"}, not 2xx`);
  }
  if (run.scriptCount === 0) problems.push("the page loaded no script: not the app");
  return problems;
}

/**
 * Whether Lighthouse's uncompressed script bytes and the `.next/` figure are the same measurement,
 * within `SCRIPT_BYTES_TOLERANCE` either way.
 *
 * @param {number} lighthouseBytes the median of the runs' uncompressed script bytes
 * @param {number} nextBytes the `.next/` figure
 */
export function scriptBytesAgree(lighthouseBytes, nextBytes) {
  return Math.abs(lighthouseBytes - nextBytes) <= SCRIPT_BYTES_TOLERANCE;
}

/**
 * Whether anything answers HTTP at `origin` within `timeoutMs`: any response, whatever its status.
 * `--serve` asks before it starts `next start`, so it never measures a server it did not start.
 *
 * @param {string} origin
 * @param {number} [timeoutMs]
 */
export async function originAnswers(origin, timeoutMs = 2_000) {
  try {
    const response = await fetch(origin, {
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "manual",
    });
    await response.body?.cancel();
    return true;
  } catch {
    return false;
  }
}

/**
 * Each measured value against its budget. A value equal to its budget is within it ("≤").
 *
 * @param {Partial<Record<keyof typeof BUDGETS, number>>} measured
 * @returns {{ name: keyof typeof BUDGETS, value: number, budget: number, ok: boolean }[]}
 */
export function judge(measured) {
  /** @type {(keyof typeof BUDGETS)[]} */
  const names = ["lcpMs", "cls", "scriptBytes", "scriptTransferBytes"];
  const verdicts = [];
  for (const name of names) {
    const value = measured[name];
    if (value === undefined) continue;
    verdicts.push({ name, value, budget: BUDGETS[name], ok: value <= BUDGETS[name] });
  }
  return verdicts;
}
