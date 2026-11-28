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
// this test needs no change when one is added, because it reads the folder list from disk.

const repoRoot = path.resolve(import.meta.dirname, "..", "..");
const fixtureRoot = path.join(repoRoot, "tests", "fixtures", "rules");
const script = path.join(repoRoot, "scripts", "check-rules.mjs");

type Expected = { readonly reports: readonly { readonly file: string; readonly rule: number }[] };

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

describe("check-rules.mjs over tests/fixtures/rules/", () => {
  it("has at least one fixture folder", () => {
    expect(folders.length).toBeGreaterThan(0);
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
    });
  }
});
