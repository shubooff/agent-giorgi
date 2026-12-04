### 2026-12-04 — #181 The design suite's axe run measures contrast in the columns

**What was done.**

- `tests/design/board.ts`: `AXE_OUT_OF_VIEW` (the wire layer, the tickets' layer, an active tool card's scan line, the timeline's grid and now lines, each with its reason), `outOfViewStyle` and `outOfViewProblems` (an entry must be `aria-hidden` with no text inside a region, or a pseudo-element with no content); `describeAxeNodes` (a node's region, the contrast waivers whose selector it matches, and whether an opaque element of another region covers every sampled point of its text); `axeFindings` (serious or critical violations fail; an `incomplete` `color-contrast` node fails with its `messageKey` unless covered or absorbed by a contrast waiver of its own region; a summary line of axe's counts); `checkWaivers` counts a contrast waiver's uses from the axe runs.
- `tests/design/design.spec.ts`: each axe run checks the out-of-view list, adds the stylesheet to its own page copy after it settles, runs axe, classifies the incomplete nodes and prints the summary; the waivers test sums the axe runs' absorbed uses.
- `design/manifest.ts`: two contrast waivers (`DRAWER_TOGGLE_GLYPH`, nonBmp, 14 boards at 1440 and 820; `DRAWER_TEXT_OVER_COLUMNS`, elmPartiallyObscuring, `welcome@1440` and `answer@1440`) and `axeExpectedFail: 180` on 56 regions: the context, ask, gate, agent and tools of the welcome, answer, trace, MCP and Colophon boards at 1440 and 820, and their timeline at 820 and on `welcome@1440`.
- `tests/unit/design-extract.test.ts`: a block of unit tests for the above.
- Spec 08 §4.3, §5.4, §5.6 and the verification table; D-063 with its index row.
- Findings: none beyond #180. Every new axe failure is a drawer-open board's columns at 1440 and 820, dimmed by `opacity-behind-drawer`, which #180 fixes. No issue was filed.

**How it was verified.**

All on the owner's Apple Silicon Mac, worktree `.claude/worktrees/181-axe-contrast`, Chromium, one worker, a flagged local production build on port 3281 and the boards on 4231.

- **Browser test**, before the change: `corepack pnpm test:design --port 3281 --boards-port 4231` over all boards: 219 passed, 58.2 s.
- **Browser test** (probes, not kept): axe's `incomplete` contrast results with each layer hidden in turn, which is where the `messageKey`s and counts in D-063 come from.
- **Browser test**, the change: `corepack pnpm test:design --build --port 3281 --boards-port 4231` over all 24 boards: 275 tests, 219 passing and 56 failing as expected on #180, none unexpected, exit 0, 125.7 s (the build was cached). The 56 expected-fail tests are the axe tests of the regions listed above. Example lines: `idle@1440 · axe  color-contrast over top-bar, context, ask, gate, agent, timeline, tools, drawer: 78 passed, 0 failed, 1 incomplete (0 covered by another region, 1 waived, 0 failing)`; `answer@1440 · axe  color-contrast over agent: 1 passed, 10 failed, 1 incomplete (1 covered by another region, 0 waived, 0 failing)`.
- **Browser test**, a deliberate regression: `.tool__line` set to `color: var(--color-border-active)` in `src/components/board/board.css`, then `corepack pnpm test:design --build --board idle@1440 --port 3281 --boards-port 4231`. The axe test failed, naming the five `.tool__line.type-caption` nodes (`73 passed, 5 failed, 1 incomplete`). With this task's suite changes stashed, against the same build, the axe test passed and only check 5.1's tools region failed (the colour difference). `board.css` was restored with `git checkout`.
- **Unit test**: `corepack pnpm check` (lint, format check, typecheck, 716 unit tests) passed; `corepack pnpm check:rules`, `corepack pnpm design:source --check` and `corepack pnpm design:tokens --check` passed.

**Not verified.**

- One run of the full suite hung for 15 minutes on one test (`trace@1440 › ask axe`) while the Mac idled (CVDisplayLink errors in the log). A rerun of `--board trace@1440` passed in 9.3 s, and the final full run passed. Not reproduced.
- CI: the design suite does not run in CI (spec 08 §5.5).
- The suite with #180's fix in place: #180 had not reached `batch/b-14` when this finished, so the marks are untested against a passing design.
