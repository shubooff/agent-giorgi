### 2026-12-04 — The run timeline's lanes take focus where they scroll (#177)

**What was done.**

- **The lanes are a tab stop wherever they scroll, and nowhere else** (D-061):
  - `src/lib/ui/scroll-region.ts` is new. `scrollsByKeyboard()` is true when an axis has overflow `auto` or `scroll` and its content is more than 1 px larger than the box. The lanes report 1 px of overflow across at 1440 that hides nothing, so that pixel is ignored. `scrollBoxOf()` reads an element's sizes and computed overflow.
  - `RunTimeline.tsx` measures the lanes in a layout effect and keeps measuring through a `ResizeObserver`. The effect runs again when the number of rows changes, so it follows resizes and a growing run.
  - `TimelineView.tsx` puts `tabIndex={0}` on `figure.run__lanes` only while the lanes scroll. The figure keeps its one role (`figure`) and its one name (the meta line, e.g. "4 calls · 6.1 s"). The ring is the global `:focus-visible` outline in `--color-focus-ring` (spec 07 §5); nothing new was styled.
  - The server renders no `tabindex`. Without JavaScript the page is complete, there is no focus trap, and no stop leads nowhere.
  - Where it lands in the tab order: after the ask box's chips, before the first tool card.
- **Prototype first.** `docs/design/concepts/agent-v19.html` gives `#run-lanes` `role="figure"` and a `lanesFocus()` that `renderRun()` calls and a `ResizeObserver` repeats. No pinned board draws a focus state; the boards' CSS already carries the universal `:focus-visible` ring, so no board, token or pinned source file changed.
- **The axis.** The issue speaks of scrolling sideways (`scrollLeft`, ArrowRight). The lanes actually scroll down: `overflow-y: auto`, 177 px shown of 202 at 820 and 390 in the answer state. The tests use ArrowDown, End, ArrowUp and Home.
- **Design suite.** The six `axeWaits("timeline", 177)` entries in `design/manifest.ts` (running, answer and trace at 820 and 390) are now `enforced("timeline")`. The header paragraph records why. `tests/unit/design-extract.test.ts` now builds its waits synthetically instead of reading the manifest's #177 entries, and adds a check that the running@390 timeline is in the board's one axe run.
- **Specs and decision.** D-061, with its index row. Spec 02 (§4.2, the new §8 paragraph, §14), spec 07 (§3.6, the §5 tab order and keys, §8), spec 08 §5.4 and ARCHITECTURE §12.

**How it was verified.**

- **unit test**: `corepack pnpm check` passes: lint, format check, typecheck and 706 Vitest tests in 36 files. New: `tests/unit/scroll-region.test.ts`, 5 tests using the lanes' own boxes measured at 820, 390 and 1440, the 1 px rule, the overflow kinds and an empty box. `check:rules`, `design:source --check` (40 files match) and `design:tokens --check` pass.
- **browser test** (Chromium, against a flagged production build):
  - **`tests/e2e/timeline.spec.ts`: 25 of 25 pass.**
    - At 820×1180 and 390×844, in the running, answer and trace states:
      - Tab from the ask box reaches the lanes;
      - the ring is `:focus-visible`, solid 2 px, offset 2 px, in the token colour;
      - ArrowDown scrolls, End reaches the bottom, ArrowUp leaves it, Home returns to 0;
      - the next Tab goes to the first tool card;
      - axe's `scrollable-region-focusable` finds nothing.
    - At 1440 the lanes have no tab stop, and Tab goes from the ask box to the first tool.
    - Resizing 1440 → 820 → 1440 turns the stop on and off.
    - A live run started from idle at 820 ends with the stop.
    - The server's HTML has no `tabindex` on the figure.
  - **Before the fix, 8 of these failed** on the `tabindex` assertion: the six board-state tests, the resize test and the live-run test. That run was made before the ArrowUp and Home steps were added. The 1440 test and the server-HTML test passed both before and after, as they should.
  - **Full e2e suite: 208 passed.** Playwright ran with a scratch config serving `next start` on port 3232 (deleted afterwards) instead of the repo's 3100, so `test:e2e` itself was not run.
- **browser test (design suite):** `corepack pnpm test:design --build --port 3231 --boards-port 4191` ran over all 24 boards.
  - 225 tests: 219 passed, 6 expected failures, 0 failed.
  - The six expected failures all belong to #176: running, answer and trace @390 `tools`, and mcp@390 `context`, `gate` and `tools`.
  - The timeline passes at 820 and 390 in running, answer and trace, with no waiver.
- **by hand in the browser** (agent-browser, answer state, keyboard only):
  - At 820, Tab from the ask input goes to the Ask button, the five chips, then the lanes, named "4 calls · 6.1 s", with a visible ring. ArrowDown scrolled 18 px; End reached 25 of 25. The next Tab went to `get_about`.
  - At 390 the order is the same, with three chips. ArrowDown scrolled 14 px; End reached 25.
  - The prototype, checked the same way in the answer state, has `tabindex="0"` at 820 and 390 and none at 1440.
- **Found while checking.** At the scroller's limit, Home and End also scroll the page. That is Chromium's native scroll chaining, not this code, and nothing was changed for it. Chromium 157 also already lets Tab reach a scroller that has no `tabindex`. The explicit stop is what axe and other browsers need.

**Not verified.**

- Safari and Firefox: only Chromium was run.
- A change in the lanes' content height with neither a row change nor a resize is not measured (D-061 records this limit).
