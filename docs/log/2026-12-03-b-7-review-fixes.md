### 2026-12-03 — Batch b-7: fixes from the independent review

The independent review of `batch/b-7` at a1dca80 (pull request #153, the fallback review's comment) listed ten findings. This session wrote none of the batch and did not review it; it fixed every finding on `b-7-review-fixes`, cut from a1dca80, and the decisions that change a spec are D-043 items 1 to 5.

#### What was done

1. **Each play is its own run** (b1b1849). `createPlayer` stamps `#<n>` on the `run-start`'s `runId`, counted once per page load and cut to the schema's 64 characters, so a replay or a restart resets the board. Spec 03 §2 and §10, D-043 item 1.
2. **`check:routes` probes the fixture route with a fixture that exists** (13ac8e4): the first file in `tests/fixtures/`, listed and never imported (rule 19). Spec 03 §9.4.
3. **and 4. The dimmed columns and board status** (6c18e5f). On the welcome, answer, trace and MCP boards at 1440 and 820, the ask, gate, agent and timeline regions are `expected-fail` on #107 again. Those eight boards stay `pending`, and idle@390 and running@390 become `pending`, because every region on them waits for #111. `design:source --check` now fails on a pending board with an enforced region, or an active board without one. Spec 08 §4 and §5.1 and the design-check skill compare effective opacity and filters. D-043 item 5.
5. **The gate verdict keeps its default box outside a refusal** (487142b). The verdict's inline-flex row and 6 px gap now apply only to `[data-s="refuse"]`, the one verdict that holds the error icon. No board draws a refusal.
6. **A run error's message is on the think line** (413684b). The new `thinkLine(state, idle)` selector and the `useThinkLine` hook drive this. D-043 item 3 amends D-042 item 2 to agree with spec 07 §4.1's row, and spec 02 §4.2 and §7.2 and spec 07 §3.5 follow.
7. **`cancel()` ends the pending wait at once, and `RunPlayer` cancels on unmount** (bde9240). Spec 03 §2 and §10.
8. **The fixture route answers 422 for a file that is not JSON** (6cc8c52). Spec 03 §9.4.
9. **No server variable name in the client bundle** (6b955eb).
   - `src/env.ts` imports `server-only`.
   - `fixture-states.ts` takes the flag from the presets the server hands it, so rules 10 and 19 are unchanged.
   - `check:routes` asserts that no name `env.ts` reads reaches `.next/static/`.
   - Spec 00 §6 and the rule 19 row, spec 06 §1 and spec 03 §9.4 follow. D-043 item 2.
10. **`/e2e/states` takes its messages and think lines from real runs** (09b10e1, with the test in 95e832b).
    - The page plays `SHEET_RUNS` (in `state-presets.ts`) on the server through `startStateRun` and a run store's `apply`.
    - It reads the fixtures through the new `src/lib/replay/fixture-file.ts`, which the fixture route also uses.
    - `createRunStore` moved to `src/lib/run/run-store.ts` (no client directive), and `store.ts` re-exports it. Spec 03 §9.3, spec 02 §9.1, D-043 item 4.

#### How it was verified

Each behavioural fix has a test that was run and seen to fail before its fix:

- **unit test, `tests/unit/player.test.ts`:** finding 1 (three tests through the real reducer). All three failed before the fix.
- **unit test, `tests/unit/run-player.test.ts`:** finding 7 (three tests under fake timers). All three failed before the fix.
- **unit test, `tests/unit/fixture-route.test.ts`:** finding 8. The broken-JSON case failed before the fix.
- **unit test, `tests/unit/selectors.test.ts`:** finding 6.
- **browser test, `tests/e2e/states.spec.ts`, Chromium:**
  - finding 6: the four bad-request cases assert the think line holds the message. With `LoopState` reverted they failed four times.
  - finding 10: the sheet's running and error think lines and its tool error equal the board's for the same URL. Against a1dca80's sheet it failed, because the running think line read a featured question.
  - finding 5: the verdict's computed `display` and `column-gap` on idle, running and answer, and on a refusal. Against a1dca80's CSS it failed: `flex` and `6px` on idle.
- **script, finding 2:** `pnpm check:routes --build` with the flag check of the fixture route removed reported `FAIL GET /e2e/fixtures/eval-completion-run answers 404 (was 200)`. With the check restored it passes.
- **script, finding 9:** on an unflagged `next build`:
  - before: `.next/static/chunks/1fxfdrnoubdc-.js` (164,330 bytes) held `ANTHROPIC_API_KEY`;
  - after: no file in `.next/static/` holds any of the nine names `env.ts` reads;
  - with the old import put back, `next build` failed with the `server-only` error.
- **script, findings 3 and 4:** `pnpm design:source --check` over a1dca80's manifest reported ten boards (eight pending with enforced regions, two active without one). Over the new manifest it passes.
- **by hand in the browser (design re-run):**
  - Setup: `agent-browser` 0.45.0 (named session) against a flagged local production build under `next start` and the pinned boards served from `design/source/canvas/`, in the dark scheme at each board's size.
  - Every region's effective opacity on idle, welcome, running, answer, trace and MCP at 1440 and 820:
    - All 24 column regions on the eight drawer boards were 0.5 on the board and 1 on the page. The MCP gate was 0.19 against 0.47 mid-transition, its own 0.38 included.
    - Every region on idle and running at 1440 and 820 was 1 on both sides.
    - No filter was set on either side of any of the twelve boards.
  - Every region still `enforced` (idle: six regions; running: context, ask, gate and tools; at 1440 and 820, twenty in all), checked on four counts:
    - The region box matched to the half pixel.
    - Every text leaf was matched by its text: the font (family normalised `Geist`/`GeistSans`), size, weight, line height, letter spacing, colour, background, border, radius, padding, gap and opacity were equal as computed strings, and its x was within 1 px.
    - Every boxed element (a background, a border or a control) was paired in order, and its box was within 1 px and its background, border and radius equal. The counts were equal on both sides (2 to 22 per region).
    - The result: 0 differences. One board text has no page match, the context card's `6 tools · JSON schemas`, which is D-040's waiver (#152). The gate's verdict now reads `column-gap: normal` on both sides.
- **browser test, `tests/e2e/no-js.spec.ts`, Chromium, JavaScript disabled, at 1440, 820 and 390,** against an unflagged build: 6 passed, so `/` is complete without JavaScript.
- **Commands at the head of the branch, all passing:**
  - `corepack pnpm check`: 475 unit tests.
  - `check:rules`.
  - `design:source --check`.
  - `design:tokens --check`.
  - `build`: `○ /`.
  - `check:routes --build`: every assertion ok.
  - `test:e2e`: 73 passed.
  - The hooks ran on every commit; none was skipped.

#### Not verified

- The design re-run is a by-hand comparison by text and box order, not spec 08 §5.1's extractor (#151). No pixel comparison was run (spec 08 §5.2 references are Linux), and the 390 boards were not compared, because none of their regions is enforced.
- Copilot and CI on the pushed head: this session opens no pull request and posts nothing.
