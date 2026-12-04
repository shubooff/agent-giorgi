### 2026-12-04 — Fixes from the review of batch b-13 (#179)

These are the eight findings from the review of batch b-13 (the comment on #179, at `1026050`), fixed as the orchestrating session ruled. The work was done on `b-13-fixes` and fast-forwarded onto `batch/b-13`, one commit per finding. D-060 and D-061 were written in this batch, so they are amended in place, and each commit that touches them says so.

#### What was done

1. **Every word of a quiet card fades with the frame** (67f6601).
   - A zero-specificity default, `:where(.gate, .cx, .tool) * { transition: color var(--duration-dim) … }`, gives each word a colour transition. The gate's check lines and verdict, the denied tool's name and the `MCP` tag also get their own transitions.
   - Before this, a word's colour changed in one frame while its card faded.
   - Spec 07 §4.1 row 1b and D-060 item 1 are amended.
2. **One timing per direction** (f8bf968).
   - Going quiet and leaving quiet both run the background, the border and the words over `duration-dim`.
   - The border still changes over `duration-status` when a card goes live (active or done).
   - In CSS, `.node[data-s="quiet"]` carries the dim border transition, so leaving quiet takes the base rule's status border.
   - Updated together, and the design source re-pinned with `design:source --record`:
     - spec 07 §4.1 row 2a and the `duration-status` and `duration-dim` token rows
     - `motion.md`
     - both copies of `tokens.json`
     - `board.css`
     - the v19 prototype and `design/source/canvas/assets/v19-*.css`
3. **The empty timeline fits at every viewport** (e861c11).
   - Before a run, the lanes' grid track is `minmax(auto, 4 rows)`, and the empty sentence sits in row 1. So the box grows to the sentence and never scrolls.
   - `RunTimeline` gives no tab stop while the drawing has no rows, as a guard.
   - Spec 02 §8 and D-061 item 2 are amended. Measured from 320 to 1920 px wide and 480 to 1366 px high, with and without JavaScript.
4. **Focused lanes keep their stop until blur** (5dc4506).
   - The stop stays while the lanes hold focus, even after a resize stops them scrolling. It drops on blur.
   - The prototype's `lanesFocus()` does the same.
   - Spec 02 §8 and D-061 item 1 are amended.
5. **The tag's hairline and the top highlight recede too** (b94d91f).
   - The quiet frame fades the `MCP` tag's border to `opacity-quiet`.
   - It swaps the inset top highlight for the new token `shadow-inset-top-quiet` (the rest highlight × 0.38).
   - Both are in the app, the prototype and the canvas CSS.
   - `contrast.spec.ts` now also checks the border's alpha, the tag border's alpha, and the highlight's alpha (within 1/255).
   - Spec 07 and D-060 item 1 are amended.
6. **Spec 07 §3.7's text about `later`** (eaa4d2a).
   - No design change. The text now says a quiet card differs from `get_lab`'s `later` card by its dashed border and "after launch" caption, and that `later` does not recede.
   - **Whether `later` should fade too is left to the owner and the QA pass.**
   - D-060 item 3 is amended.
7. **The design artifacts on claude.ai trail the pin** (96331ae). #184, "Publish the b-13 design changes back to the claude.ai design artifacts", was opened with `needs-owner` and added to the project (Todo, Owner, Design). Spec 08 §7's new paragraph, "When the pin leads its artifacts", names it.
8. **`docs/STATUS.md` line 11** (bde2235) now describes what batch b-13 changed accurately.

#### How it was verified

The new e2e tests were run against a flagged build of the unfixed batch head (`1026050`) plus the new tests, and against intermediate heads where a later finding depended on an earlier one.

- **Findings 1 and 2** (`motion.spec.ts`, "the quiet fade at 1440"):
  - On the unfixed build, both tests failed. The words had no `duration-dim` colour transition (expected 400, received undefined).
  - At the finding 1 head, the leaving test still failed: the border fading back from quiet expected 400 and received 300. The tag border's transition count expected > 0 and received 0.
  - Both pass after f8bf968 and b94d91f.
- **Finding 3** (`timeline.spec.ts`, "before a run, the lanes neither overflow nor take focus"):
  - On the unfixed build, 1280×640, 1366×650 and 1024×640 failed: the lanes carried `tabindex` because they overflowed.
  - 1440×900, 820×1180 and 390×844 passed either way.
  - The two "without JavaScript" checks (1280×640, 1366×650) pass either way. Without JavaScript the layout is taller, so they guard against a regression rather than show this bug.
  - A probe of my own (Playwright, a scratch script, deleted) measured `clientHeight` against `scrollHeight` across the grid of viewports above, with and without JavaScript. After the fix they are equal everywhere, for example 59 = 59 at 1280×640.
- **Finding 4** ("the focused lanes keep focus when a resize stops them scrolling, and lose the stop on blur"):
  - On the unfixed build, it failed: after the resize from 820 to 1440, the focus check expected focused and received inactive.
  - It passes after 5dc4506.
- **Finding 5** (`contrast.spec.ts`):
  - On the unfixed build, all six running and mcp boards failed. The tag border's alpha expected 0.38 and received 1. The highlight's alpha missed its target (rest × 0.38) by 0.031, against a tolerance of 1/255.
  - All pass after b94d91f.
- **Findings 6 to 8** are text only. Nothing to run beyond the checks below.
- **The whole branch, at `bde2235`, in the worktree** (installed with `--ignore-scripts`):
  - `corepack pnpm check` passes: 36 files and 706 unit tests.
  - `check:rules`, `design:source --check` and `design:tokens --check` pass.
  - `corepack pnpm test:design --build --port 3261 --boards-port 4211` over all 24 boards: 219 passed (58.6 s).
  - The full browser suite ran through a scratch config on port 3261 (deleted afterwards), against the flagged build `test:design --build` made (origin `http://127.0.0.1:3261`): 225 passed (Chromium, 2.7 min).
  - A first attempt without `NEXT_PUBLIC_SITE_ORIGIN` in the runner's environment failed only the five MCP tab tests. The only difference was the install command's origin (expected `:3100`, received `:3261`).

#### Not verified

- No browser but Chromium.
- No screen reader.
- `check:routes --build` was not run.
- The fade was checked by its transitions and a mid-fade colour sample, not by eye or in a recording.
- Whether `later` should recede with quiet cards is open for the owner and the QA pass (finding 6).
- The claude.ai design artifacts are not updated (#184).
