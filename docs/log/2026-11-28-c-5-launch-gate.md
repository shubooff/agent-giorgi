### 2026-11-28 — C-5 Launch gate for sample content (#12)

## What was done

`scripts/check-content.mjs` is now the launch gate of D-016 as well as the validator C-2 made it:

- It exits **1** while any content item carries `sample: true` or `agent.config.ts`'s
  `identity.sample` is true, printing one line per sample id and one for the identity.
- `--allow-samples` runs steps 1 and 3 (validation and cross-references) and skips the gate. That is
  the form the pull request level uses, and it still validates everything, so the flag is not a way
  past rule 20.
- An unknown argument exits **2** rather than being ignored, so a mistyped flag cannot look like a
  pass.
- It stays its own script: `pnpm check` does not call it, `ci.yml` has no step for it and
  `lefthook.yml` does not run it. The launch checklist already called it — spec 06 section 7 step 2,
  "Confirm `pnpm check:content` passes with no flag" — so nothing needed wiring there.

Spec changes in this pull request: spec 01 section 5 drops the "C-5 does this later" markers, records
that only `content/**/*.ts` is parsed as content, the exit-2 behaviour, and the places the gate is
and is not wired; spec 04's two lines claiming `pnpm check:content` runs "in CI" are corrected — it
is release only (spec 00 section 2), and D-005's CI promise goes through `pnpm test`'s
trace-validation suite (spec 09 section 7.3). `AGENTS.md`'s command list says the same.

## How it was verified

- **unit test** — `tests/unit/content-gate.test.ts`, 6 cases: the gate exits 1 today and says
  `remain (D-016)`; every sample item is named by id in the output, and the sample identity too;
  `--allow-samples` exits 0, still reports "cross-references resolve" and says the gate did not run;
  the flag still validates all 24 items; an unknown argument exits 2. The suite also reads
  `package.json` and asserts `check` does not contain `check:content`, which is the "not wired into
  per-push" half of the issue.
- **by hand** — all three forms run in the terminal: no flag exits 1 after printing 24 ids and the
  identity line; `--allow-samples` exits 0; `--nope` exits 2.
- `corepack pnpm check` (lint, format:check, typecheck, test — 195 cases over eight files),
  `corepack pnpm build` and `corepack pnpm check:rules` pass.

## Not verified

- **The gate has never been seen to pass**, because no content is real yet. The passing branch is
  asserted only by reading the code: with no samples and `identity.sample: false` it prints "the
  launch gate passes" and exits 0. P-7 is the first time that path runs.
- No CI job runs this script, so nothing proves it stays out of CI except the `package.json`
  assertion and reading `ci.yml`.
- `traces/` is still empty (A-6), so the gate has never run with a trace file present.
