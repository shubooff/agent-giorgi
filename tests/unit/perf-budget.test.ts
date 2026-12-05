import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BUDGETS,
  DEFAULT_PORT,
  DEFAULT_RUNS,
  documentScripts,
  judge,
  median,
  parsePerfArgs,
  readLighthouse,
} from "../../scripts/perf-budget-core.mjs";

// W-4 (#125, D-071): the pure parts of `node scripts/perf-budget.mjs`, the milestone-level check of
// spec 09 §9's budgets. The measurements themselves need a build, a server and a browser, and are
// recorded in the session log and the deep pass, not here.

const root = path.join(import.meta.dirname, "../..");

describe("perf-budget's arguments", () => {
  const defaults = {
    build: false,
    url: null,
    serve: false,
    port: DEFAULT_PORT,
    runs: DEFAULT_RUNS,
    out: null,
  };

  it.each([
    [[], {}],
    [["--build"], { build: true }],
    [["--serve", "--port", "3510"], { serve: true, port: 3510 }],
    [["--serve", "--port=3510", "--runs=5"], { serve: true, port: 3510, runs: 5 }],
    [["--url", "https://agent-giorgi.vercel.app/"], { url: "https://agent-giorgi.vercel.app" }],
    [["--url=https://example.test/path?q=1"], { url: "https://example.test" }],
    [["--build", "--out", "qa/W/reports"], { build: true, out: "qa/W/reports" }],
  ])("reads %j", (args, expected) => {
    expect(parsePerfArgs(args)).toEqual({ ok: true, ...defaults, ...expected });
  });

  it.each([
    [["--bogus"], /unknown argument --bogus/],
    [["3510"], /unknown argument 3510/],
    [["--url"], /--url needs a value/],
    [["--url", "--build"], /--url needs a value/],
    [["--url", "agent-giorgi.vercel.app"], /--url needs an http\(s\) origin/],
    [["--url", "ftp://example.test"], /--url needs an http\(s\) origin/],
    [["--port=abc"], /--port needs a whole number/],
    [["--port", "70000"], /--port needs a whole number/],
    [["--runs", "0"], /--runs needs a whole number from 1 to 9/],
    [["--runs=10"], /--runs needs a whole number from 1 to 9/],
    [["--serve", "--url", "https://example.test"], /two targets/],
  ])("refuses %j", (args, message) => {
    const parsed = parsePerfArgs(args);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.error).toMatch(message);
  });

  it("exits 2 with the message before it builds, serves or measures anything", () => {
    const script = path.join(root, "scripts/perf-budget.mjs");
    const run = spawnSync(process.execPath, [script, "--runs=nope"], { encoding: "utf8" });
    expect(run.status).toBe(2);
    expect(run.stderr).toMatch(/--runs needs a whole number/);
    expect(run.stdout).toBe("");
  });
});

describe("the scripts a prerendered document loads", () => {
  // The shape Next 16.4 writes into `.next/server/app/index.html`, cut down.
  const html = [
    '<link rel="preload" as="script" fetchPriority="low" href="/_next/static/chunks/a.js"/>',
    '<script src="/_next/static/chunks/a.js" async=""></script>',
    '<script src="/_next/static/chunks/polyfill.js" noModule=""></script>',
    '<script src="/_next/static/chunks/b.js" async=""></script>',
    "<script>(self.__next_f=self.__next_f||[]).push([0])</script>",
    '<script src="/_next/static/chunks/a.js" async=""></script>',
    '<SCRIPT SRC="/_next/static/chunks/c.js"></SCRIPT>',
  ].join("");

  it("takes every external script once, in order, without the noModule polyfills or inline ones", () => {
    expect(documentScripts(html)).toEqual([
      "/_next/static/chunks/a.js",
      "/_next/static/chunks/b.js",
      "/_next/static/chunks/c.js",
    ]);
  });

  it("finds none in a document without scripts", () => {
    expect(documentScripts("<html><body><p>script</p></body></html>")).toEqual([]);
  });
});

describe("median", () => {
  it.each([
    [[905, 1069, 926], 926],
    [[3], 3],
    [[4, 1, 3, 2], 2.5],
  ])("of %j is %d", (values, expected) => {
    expect(median(values)).toBe(expected);
  });

  it("refuses an empty list", () => {
    expect(() => median([])).toThrow(/no values/);
  });
});

describe("reading a Lighthouse report", () => {
  const report = {
    lighthouseVersion: "13.6.0",
    requestedUrl: "https://agent-giorgi.vercel.app/",
    configSettings: { formFactor: "mobile", throttlingMethod: "simulate" },
    audits: {
      "largest-contentful-paint": { numericValue: 945.5 },
      "cumulative-layout-shift": { numericValue: 0.0042 },
      "network-requests": {
        details: {
          items: [
            {
              url: "https://x/",
              resourceType: "Document",
              transferSize: 13_840,
              resourceSize: 56_000,
            },
            {
              url: "https://x/a.js",
              resourceType: "Script",
              transferSize: 2_293,
              resourceSize: 5_362,
            },
            {
              url: "https://x/b.js",
              resourceType: "Script",
              transferSize: 75_600,
              resourceSize: 235_541,
            },
            { url: "https://x/f.woff2", resourceType: "Font", transferSize: 71_553 },
          ],
        },
      },
    },
  };

  it("reads LCP, CLS and the scripts' bytes, transferred and uncompressed", () => {
    expect(readLighthouse(report)).toEqual({
      version: "13.6.0",
      url: "https://agent-giorgi.vercel.app/",
      formFactor: "mobile",
      throttling: "simulate",
      lcpMs: 945.5,
      cls: 0.0042,
      scriptCount: 2,
      scriptTransferBytes: 77_893,
      scriptBytes: 240_903,
    });
  });

  it("refuses a report without the audits the budgets read", () => {
    const { "largest-contentful-paint": _lcp, ...rest } = report.audits;
    expect(() => readLighthouse({ ...report, audits: rest })).toThrow();
    expect(() => readLighthouse({ runtimeError: { code: "NO_FCP" } })).toThrow();
  });
});

describe("the verdict", () => {
  it("passes a figure equal to its budget and fails one past it", () => {
    expect(judge({ lcpMs: BUDGETS.lcpMs, cls: BUDGETS.cls + 0.001 })).toEqual([
      { name: "lcpMs", value: BUDGETS.lcpMs, budget: BUDGETS.lcpMs, ok: true },
      { name: "cls", value: BUDGETS.cls + 0.001, budget: BUDGETS.cls, ok: false },
    ]);
  });

  it("judges only what was measured", () => {
    expect(judge({ scriptBytes: 721_244 }).map((v) => [v.name, v.ok])).toEqual([
      ["scriptBytes", true],
    ]);
    expect(judge({})).toEqual([]);
  });
});

describe("the budgets are spec 09's", () => {
  const spec = readFileSync(path.join(root, "docs/specs/09-quality-and-testing.md"), "utf8");
  const section = spec.slice(
    spec.indexOf("## 9. Performance budgets"),
    spec.indexOf("## How this is verified"),
  );

  it("names each budget in spec 09 §9 with the number the script checks", () => {
    expect(section.length).toBeGreaterThan(0);
    expect(section).toContain(`| LCP, lab mobile | ≤ ${(BUDGETS.lcpMs / 1000).toFixed(1)} s |`);
    expect(section).toContain(`| CLS, lab mobile | ≤ ${BUDGETS.cls} |`);
    expect(section).toContain(
      `| JavaScript for \`/\`, uncompressed | ≤ ${BUDGETS.scriptBytes.toLocaleString("en-US")} bytes |`,
    );
    expect(section).toContain(
      `| JavaScript for \`/\`, transferred | ≤ ${BUDGETS.scriptTransferBytes.toLocaleString("en-US")} bytes |`,
    );
  });

  it("are the architecture's lab budgets, which they may tighten and never loosen", () => {
    expect(BUDGETS.lcpMs).toBeLessThanOrEqual(2000);
    expect(BUDGETS.cls).toBeLessThanOrEqual(0.05);
  });
});
