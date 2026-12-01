import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Spec 00 section 4: each scripted rule names a fixture — a deliberately wrong file under
// tests/fixtures/rules/<slug>/ with an expect.json listing the file and the rule number it must be
// reported for. This test runs check-rules.mjs over every fixture folder and fails unless each
// expected report appears and nothing else does. tests/fixtures/rules/allowed/ is the control: it
// must stay clean. This is how we know a check is still working rather than quietly passing.
//
// More fixture folders arrive with the rules they prove (see scripts/check-rules.mjs's header);
// the per-folder tests need no change when one is added, because they read the folder list from
// disk. "every enforced rule has a fixture" below is what makes a missing folder fail rather than
// pass silently: it takes the list of enforced rules from the script's own success line, so adding
// a rule to the script without a fixture breaks this suite.

const repoRoot = path.resolve(import.meta.dirname, "..", "..");
const fixtureRoot = path.join(repoRoot, "tests", "fixtures", "rules");
const script = path.join(repoRoot, "scripts", "check-rules.mjs");

// Rule 9's package.json clause and rule 10's .env* and .env.example clauses read the repository
// itself rather than --root, so they cannot be driven from a fixture tree. Each rule also has a
// clause that can — rule 9's `<canvas` and `getContext(` (09-canvas/), rule 10's `process.env`
// (10-process-env/) — so no enforced rule is exempt from having a fixture folder.
const REPOSITORY_ONLY = new Set<number>();

// 23-secret/ is gitleaks' fixture, not this script's: its `expect.json` is empty because
// check-rules.mjs must say nothing about it, and that the scan still reports the fake key is
// proven by running the pinned binary over the folder (the fixture file says how).

type Expected = {
  readonly rule?: number;
  readonly reports: readonly { readonly file: string; readonly rule: number }[];
};

/** `src/app/raw.css: R7 line 4: …` to `src/app/raw.css R7`, the pair expect.json lists. */
function pairs(output: string): string[] {
  const found = new Set<string>();
  for (const line of output.split("\n")) {
    const match = /^(\S+): R(\d+) /.exec(line);
    if (match !== null) found.add(`${match[1]} R${match[2]}`);
  }
  return [...found].sort();
}

const folders = readdirSync(fixtureRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

/** The rule numbers in the script's own "rules 2, 7, … pass" line, which is its enforced set. */
function enforcedRules(): number[] {
  const run = spawnSync(process.execPath, [script], { cwd: repoRoot, encoding: "utf8" });
  const line = /check:rules: rules ([\d, and]+) pass/.exec(`${run.stdout}\n${run.stderr}`);
  const list = line?.[1];
  if (list === undefined) throw new Error(`no success line in check:rules output:\n${run.stderr}`);
  return [...list.matchAll(/\d+/g)].map((match) => Number(match[0]));
}

describe("check-rules.mjs over tests/fixtures/rules/", () => {
  it("has a fixture folder for every rule it enforces", () => {
    const missing = enforcedRules()
      .filter((rule) => !REPOSITORY_ONLY.has(rule))
      .filter(
        (rule) => !folders.some((folder) => folder.startsWith(`${String(rule).padStart(2, "0")}-`)),
      );
    expect(missing).toEqual([]);
  });

  it("keeps allowed/ as the clean control", () => {
    expect(folders).toContain("allowed");
    const run = spawnSync(process.execPath, [script, "--root", path.join(fixtureRoot, "allowed")], {
      encoding: "utf8",
    });
    expect(pairs(`${run.stdout}\n${run.stderr}`)).toEqual([]);
    expect(run.status).toBe(0);
  });

  for (const folder of folders) {
    it(`reports exactly what ${folder}/expect.json lists`, () => {
      const dir = path.join(fixtureRoot, folder);
      const expected = JSON.parse(readFileSync(path.join(dir, "expect.json"), "utf8")) as Expected;

      const run = spawnSync(process.execPath, [script, "--root", dir], { encoding: "utf8" });
      const reported = pairs(`${run.stdout}\n${run.stderr}`);
      const wanted = expected.reports.map((one) => `${one.file} R${one.rule}`).sort();

      expect(reported).toEqual(wanted);
      expect(run.status).toBe(wanted.length === 0 ? 0 : 1);

      // The folder's own rule and no other: a fixture that also tripped rule 22 would pass the
      // equality above while proving nothing about the rule it is named for.
      if (expected.rule !== undefined) {
        expect(expected.reports.map((one) => one.rule)).toEqual(
          expected.reports.map(() => expected.rule),
        );
        expect([...new Set(reported.map((pair) => pair.split(" ").at(-1)))]).toEqual([
          `R${expected.rule}`,
        ]);
      }
    });
  }
});
