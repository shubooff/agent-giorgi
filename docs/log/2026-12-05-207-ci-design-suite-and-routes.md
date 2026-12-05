### 2026-12-05 — #73 and #207: `check:routes` and the design suite in CI

One `.github/` pull request (#210), branched from `main` at `b8d8e35`, into `main`.

**What was done.**

- `.github/workflows/ci.yml`. `browser` now runs `pnpm build`, `pnpm check:routes` (no `--build`: it reads the unflagged build just made, before `test:e2e` replaces it), the Chromium install, `pnpm test:e2e`, then `pnpm test:design --port 3100` over every active board on the flagged build `test:e2e` left, served on the port whose origin that build printed into the MCP tab. The steps after `check:routes` carry `!cancelled()`, so one run reports every suite. `static` calls `pnpm check:rules` directly; the `if node -e …` guard is gone (#73). The header comments no longer cite the first plan's roadmap IDs, in `ci.yml` and in `.github/actions/setup/action.yml`; `claude-code-review.yml` was left alone (changing it needs the `skip-review` path).
- `.github/check-workflows.rb`: five new checks: `check:rules` called directly; `browser`'s five steps in order and adjacent; no `--build` and no `NEXT_PUBLIC_E2E` on the reused builds; `test:design` on `playwright.config.ts`'s port; `!cancelled()` after `check:routes`, with both suites gated on the install. Each was made to fail once, on `main`'s `ci.yml` and on two mutations (`--build` added to each reuse).
- `tests/design/playwright.config.ts`: Chromium runs with `--font-render-hinting=none`. The first CI run failed four gate regions at 820 (below); the flag gives the runner macOS's unhinted glyph advances on both sides of every comparison. No tolerance and no waiver changed.
- Filed #213 (Kind Bug, Area App, Origin Found, Todo in U): the gate's checks overflow their row at 820 by 1.6 px on macOS; the board keeps the chips and clips the row, the page squeezes the chips because of the global `min-width: 0` reset.
- Specs 10 §4 and §10, 09 §1 and its verification list, 08 §5.5, 00 §7's rule 19 row, and `docs/STATUS.md`.

**The first CI run, and why it failed.** Run 47443887356 (head `5c50330`): `check:routes` passed, `test:e2e` passed, `test:design` failed `running@820`, `answer@820`, `trace@820` and `mcp@820` on `gate`, every chip 3 to 5.5 px narrower on the page than on the board (`width 105 → 99.5` for "personal data"). Measured locally with Playwright's Chromium at 820 on `running`: `.gate__checks` is 340 px on both sides; the text is 39.6, 59.4, 52.8 and 85.8 px (11 px Geist Mono, 6.6 px a character); the board's chips keep `min-width: auto` and need 341.6 px, the page's have `min-width: 0` from `globals.css` and fit 340. The board's runner widths are exactly 7 px a character (56 = 6 × 7 + 14, 105 = 13 × 7 + 14): Chromium on Linux hints, rounding each advance to a whole pixel, so the overflow grew from 1.6 to 16 px and the page's squeeze showed. The second run, with the flag, is below.

**Step or job.** A step: a job of its own would repeat setup, a flagged build and the Chromium download (6 to 8 s, 9 to 14 s and 14 to 20 s on the two runs' step times), and add a check name the ruleset does not know; in parallel it would end the run about a minute sooner. `browser` is not required yet, so one build and one check name won.

**How it was verified.**

- `ruby .github/check-workflows.rb` and `--online` (all four pins against their tags): pass, on the branch.
- `corepack pnpm check` (lint, format, type-check, 810 unit tests in 39 files): pass, on the branch.
- As CI runs it, locally on macOS: `corepack pnpm build`, then `corepack pnpm check:routes --port 3461` (11 of 11); a flagged build with `test:e2e`'s environment, then `CI=1 corepack pnpm test:design --port 3100 --boards-port 4460`: 219 passed in 58.6 s before the flag, 219 passed in 58.5 s with it.
- `corepack pnpm check:routes --build --port 3461`: pass. `corepack pnpm test:design --build --port 3462 --boards-port 4461`: 219 passed in 59.6 s.
- CI on the runner, run 47487865293, head `528b47e`, 2026-12-05: all three jobs green. `static` 21 s, `test` 24 s, `browser` 6 min 55 s: setup 6 s, build 9 s, `check:routes` under 1 s (11 assertions), Chromium 14 s, `test:e2e` 5 min 12 s (257 passed, one flaky on retry: #187's live-region test), `test:design` 69 s (219 passed). The first run, 47443887356 on `5c50330`, had the suite at 93 s with 215 passed and 4 failed.

**Not verified.** What `--font-render-hinting=none` changes on the runner beyond the four gate regions it turned green: no other comparison differed between the two runs, and nothing else was measured. Windows. The review: a separate session reviews #210.

**The review's fixes** (a separate session's review of #210, fixed in a worktree on branch `210-review-fixes`, pushed onto the pull request's branch).

- Finding 1, the checker. `check-workflows.rb` gained three checks: the smoke's `run` is exactly `pnpm test:e2e`; no job or step in `ci.yml` sets `continue-on-error`; no `env` in `ci.yml` (top, job or step) sets `NEXT_PUBLIC_SITE_ORIGIN`. Each was made to fail once on a mutated `ci.yml`, restored from a copy after each and checked clean with `git status`: `continue-on-error: true` on the design suite's step, and on the `static` job; `pnpm test:e2e --grep nothing`; `NEXT_PUBLIC_SITE_ORIGIN` on the smoke's step, at the workflow's top, and on the `browser` job. Each of the six printed one `FAIL`, its own check's, and nothing else failed. Spec 10 §4 and §10 list the three.
