# 2026-12-05 — Check the JavaScript byte budget in CI after browser's unflagged build (#239)

Branch `239-byte-budget-ci`, cut from `main` at `aa3dd6c` (batch b-22 merged). A `.github/` task, so it skips the batch: its pull request goes into `main` with `Closes #239`, and a separate session reviews it.

## What was done

- **`.github/workflows/ci.yml`**: `browser` has a new step, `node scripts/perf-budget.mjs`, between `pnpm check:routes` and the Chromium install, so it reads the unflagged build `pnpm build` made before `pnpm test:e2e` replaces `.next/` with the flagged one. The byte form only: no `--build`, `--url` or `--serve`, so no second build, no Lighthouse and no network. The build step got `id: build`; the new step runs on `!cancelled() && steps.setup.outputs.app == 'true' && steps.build.outcome == 'success'`, so a red `check:routes` does not hide the budget and a failed build is not reported twice. The header comments name the step.
- **`.github/check-workflows.rb`**: the order check now has six steps, with the byte budget third; the reuse check covers the byte budget's step too (no `--build`, no `NEXT_PUBLIC_E2E`); two new checks: its `run` is exactly `node scripts/perf-budget.mjs`, and its `if` is exactly `${{ !cancelled() && steps.setup.outputs.app == 'true' && steps.build.outcome == 'success' }}`, whitespace normalised (the review of #247, finding 3, made this exact; it first tested three substrings, which `always() || (…)` passed).
- **Documents**: spec 10 §4 (the table, a bullet for the step, the "Not in CI yet" line keeps only the two design checks and says the deployment budgets stay at the milestone level) and §10 (what the script checks, how the new checks were made to fail, the local figures); spec 09 §2's performance row and §9's "Where they are checked"; D-073, a new decision that amends D-071 item 4 (which said the byte budget was not in CI), with its index row and the index's **Amended in part** line; D-071's own text is unchanged (review of #247, finding 1); README and AGENTS.md's line on the script.

## How it was verified

On this branch, on macOS (Apple Silicon, Node 24), 2026-12-05:

- `ruby .github/check-workflows.rb`: every check passes; `--online`: the four pins match their tags (no secret needed).
- Each new or widened check made to fail on a mutated `ci.yml`, restored after each (the file compared byte-equal afterwards): `main`'s `ci.yml` failed the order, exact-`run` and gate checks; `--build` added failed the reuse and exact-`run` checks; `--url https://example.com` the exact-`run` check; the build-success condition removed the gate check; `NEXT_PUBLIC_E2E: "1"` on the step the reuse check; the step moved after the Chromium install the order check. Each failed only the checks named. After the gate check was made exact, five variants of the `if` each failed it and nothing else: `always() || (…the gate…)`, `…the gate… || true`, the build condition dropped, `!cancelled()` dropped, the `app` condition dropped; the gate with doubled spaces passed.
- The step's command, locally: `corepack pnpm build` (unflagged), then `node scripts/perf-budget.mjs` with `NEXT_PUBLIC_E2E` unset: 9 scripts, **721,433 bytes uncompressed** (budget 760,000), 218,767 gzip -9, 188,397 brotli 11, exit 0, in 0.64 s. Then `NEXT_PUBLIC_E2E=1 corepack pnpm build` and the same command: "`.next/` is a flagged build", exit 1. With `NEXT_PUBLIC_E2E=1` in the shell: refused, exit 1.
- `corepack pnpm check` (lint, format check, typecheck, 1,380 unit tests in 70 files) and `corepack pnpm check:rules` pass.
- CI on pull request #247, run 47554073870, head `277acf9`: `static` 21 s, `test` 25 s, `browser` 7 min 37 s, all green. The byte budget's step ran in about 1 s between `check:routes` and the Chromium install and printed 9 scripts, **721,433 bytes uncompressed** (218,767 gzip -9, 188,397 brotli 11) and `ok    JavaScript for /, uncompressed: 721,433 B (budget 760,000 B)`: the same figure as the macOS build, so the Linux runner's build and the local one agree to the byte on this commit.

## Not verified

- The gate's behaviour after a failed build or a red `check:routes` on the runner: it follows from the expression; no run has had either.
