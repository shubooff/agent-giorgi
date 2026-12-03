### 2026-12-03 — U-6 Run timeline

**What was done.**

- **The run timeline island**, `src/components/board/RunTimeline.tsx`. It draws `lanes()` over the run store's events through `drawTimeline()` and a view with no hooks, `TimelineView.tsx`, which `/e2e/states` renders too (D-042 item 1). With no run it renders the markup U-2's server card rendered: the idle meta, the empty sentence and the axis at zero. `TimelineCard` now renders the island.
- **`src/lib/run/timeline.ts`**, a pure drawing of a `Timeline`:
  - each segment's and tick's `left` and `width` in percent of the axis;
  - the meta, the axis labels and the tick colours;
  - each segment's name, for example `#1 get_roles · 380 ms (t 2400–2780 ms)`.
  It reads no clock and measures nothing.
- **`src/lib/run/lanes.ts`**:
  - `Segment.error`, set when a `tool-error` closes a bar;
  - `Timeline.totalMs`, `run-finish`'s;
  - `bySeq(run, answer)`, which merges the answer channel's events in for the events row.
  `useLanes(answer = [])` in `store.ts` takes them. The accumulator is U-7's, so the island passes none until #157.
- **`src/components/board/timeline.css`**, ported from v19's timeline rules with tokens:
  - rows, tracks, segments by `data-seg`, `data-open` and `data-error`;
  - ticks by signal;
  - the dashed events track, the grid lines and the now line.
  A segment's padding is `min(6px, width / 2)`, so a bar is as wide as its duration (D-044 item 2).
- **`/e2e/states`** draws the timeline in five states: live, done, with a tool error, after a run-error and on an MCP run. `SHEET_RUNS` gains `mcp`.
- **`design/manifest.ts`**:
  - every timeline region U-6 owned now names the issue that finishes it: #157 for the answer channel's ticks, #107 for the drawer's dim on MCP, #111 for the phones' 8 px;
  - `shortBars()` waives the short bars' width and padding under D-044.
- **Docs.**
  - D-044 records where the boards and the specs disagreed.
  - Spec 02 §2, §8 and its test table, spec 07 §3.6 and spec 03 §9.3 follow it.
  - #157 is filed for the answer channel's ticks: Task, App, Todo.

**How it was verified.**

- **unit test**: `corepack pnpm check` passes (lint, format check, typecheck, 485 Vitest tests).
  - `tests/unit/lanes.test.ts` adds the error mark, `totalMs` and `bySeq`. Its 16 snapshots changed only by the two new fields.
  - `tests/unit/timeline.test.ts` is new. It checks every left and width against the recorded `atMs`, and every tool bar's width against its result's `durationMs`. The meta, axis and names equal the running, trace and MCP boards' strings.
  - `corepack pnpm check:rules` passes.
- **browser test**: `corepack pnpm test:e2e` ran Chromium on a local flagged production build, and 87 tests pass. `tests/e2e/timeline.spec.ts` is new and runs at 1440 × 900, once with reduced motion and once without. Each expectation is computed from the fixture file:
  - every drawn bar's accessible name, its inline left and width, and its box against its track equal the fixture's `atMs` and `durationMs`;
  - this holds at rest, live (`running`), after the run (`answer`), at pauses 5, 9, 14, 15 and 24, on `mcp` and on `tool-error-run`;
  - `data-open` is set while live and absent after;
  - under reduced motion the timeline runs no animation, no transition, and draws the same boxes;
  - the five sheet states on `/e2e/states` are checked too.
- **by hand in the browser**, comparing the region `#run` of each pinned board with `[data-region="timeline"]` of a flagged `next start` on port 3261:
  - **How**: a Playwright script compared boxes relative to the region, the spec 08 §5.1 computed styles, effective opacity and filters (D-043), text and title. Each board ran with and without reduced motion. agent-browser spot-checked the running@1440 bars on both sides; the page's console was empty.
  - **running@1440, running@820, running@390**: everything matches except two things. The board has a `text-delta` tick at 2050 ms (#157). The three open bars are 12 px on the board and 3 to 4.6 px on the page (D-044 item 2, waived). The phone also sits 8 px high (#111).
  - **answer and trace at 1440 and 820**: the segments' boxes and colours, the grid, the axis and the meta match. What differs:
    - the 0.5 drawer dim (#107);
    - six answer-channel ticks (#157);
    - the bars' label text, compared by style (D-044 item 3).
  - **mcp@1440, mcp@820**: only the drawer dim differs.
  - **answer@390, trace@390, mcp@390**: the phone's 8 px (#111), one short bar (waived), and on answer and trace the answer-channel ticks.
  - **idle@1440, idle@820** (U-2's enforced timelines) re-compared after `TimelineCard` changed: no difference, with or without reduced motion.
- **Regions flipped to `enforced`**: none. None of the 12 boards' timelines matches yet.
- `corepack pnpm build` (no flag) lists `○ /`. `corepack pnpm check:routes --build` passes. `design:source --check` and `design:tokens --check` pass.

**Not verified.**

- The answer channel's ticks on the page: the accumulator is not in this branch (#157).
- `pnpm test:design` is still a stub (#151), so no waiver is machine-checked against its element.
- Safari and Firefox; only Chromium ran. The compact 16 px rows on short screens were not compared, because no board draws them.
- Code review: none at task level. The batch pull request is reviewed once.
