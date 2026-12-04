### 2026-12-04 — Fixes from the review of batch b-11 (#170)

The eight findings of the review of batch b-11 (the comment on #170, at `a1c3aa2`), with the orchestrating session's rulings, on `fix-b-11`, fast-forwarded onto `batch/b-11`. One commit per finding, plus one that repairs finding 1's commit. Seven are fixed; finding 6 is left, as its ruling allows. No decision changed, so there is no D-057: each fix brings the app or a spec to what D-055, D-056 and the specs already say.

#### What was done

1. **The drawer opens when the answer ticket lands** (55b637a, and 84779ec). The wires raise the UI store's new `answerArrival` (`{ n, runId }`, `arriveAnswer(runId)`) when the answer ticket lands or is interrupted, or at the run's first card where no ticket flies (a phone, reduced motion, an unmeasured wire, the state route's own fixture). DrawerTabs subscribes in the same task and opens on Answer when the arrival's run is still the run store's. `drawerOnCards` became `drawerOnAnswer`; the first-card rule is `firstCard()` in `src/lib/run/wires.ts`. Specs 02 §9.2 and §11.2, 03 §5.1 and 07 §4.1 say so. 55b637a left `tests/unit/store.test.ts`'s list of the store's keys failing; 84779ec names the two new keys and tests the arrival counter, so the three commits between them carry one failing unit test.
2. **A run-error fades every lit wire and trail out** (7bad075). It runs the run-start's teardown (`clear()`), as D-055 and spec 02 §11.2 say. Spec 07 §3.8 and the `run-error` row 1c of §4.1 now agree.
3. **A visitor's run flies its tickets after the state route** (219ea6f). The stage counts the runs the page's player begins (`runs`); the wires hold tickets only while it is 0, decided at each run-start. The heartbeat stays off for the whole route. Specs 02 §11.2 and 03 §9.2.
4. **The think and answer lines read only the typing switch** (10a9df3). `useStageTyping()` selects the boolean; `RunTimeline` alone reads the whole snapshot. Spec 02's island table.
5. **Typing advances by code points** (75eb5c2). `advance()` steps a code point per character and `retarget()` never keeps a high surrogate without its low half. Spec 07 §4.1's `text-delta` row.
6. **Left.** No colour token is the returning ticket's 14 % tint over `bg-elevated`: the signal `-dim` tokens are about a third of the signal, and would change the label that the running boards draw. `color-mix()` stays in `wires.css`, as it already is in `board.css` on `main`. Nothing filed.
7. **Spec 07 §2.7 names `opacity-heartbeat`'s pinned value** (892ab83): 0.35 for wire and dot, v18's two values as history, and a note that the token's own description in the design source still says 0.6. The design source is not edited.
8. **Spec 02 §1's page tree** (43c3489) places the tickets layer right after the wires' SVG.

#### How it was verified

Each behavioural fix's test was run before its fix and failed, then passed after it.

- **Finding 1:** browser test (`tests/e2e/motion.spec.ts`, "the answer ticket at 1440 / 820 › flies to the closed drawer, which opens when it lands"), which samples every frame of a `fit` run. Against a flagged build of `a1c3aa2`'s source: the ticket was under an open drawer in 50 frames (1440) and 49 (820). After the fix: 0, and the drawer is open after it lands. Unit tests for `firstCard()`, `drawerOnAnswer()` (`tests/unit/drawer.test.ts`) and the arrival counter (`tests/unit/store.test.ts`) were written with the fix, not run before it.
- **Finding 2:** browser test ("a run-error mid-run at 1440 › fades every lit wire and trail out"). It serves the `fit` chip's fixture through `page.route`, cut after its first call with a `run-error` after it, so no fixture file or trace format was added. Before: 9 lit paths stayed after `data-run="error"` (the guard, seven context wires, `tool-get_roles`); after: none.
- **Finding 3:** browser test ("a run after the state route at 1440 › flies every ticket"), `fit` played from `/?state=idle`. Before: only the four call tickets and their dots; after: every ticket of the run, as on `/`.
- **Finding 4:** no test. The unit tests run in Node without a DOM, and a production build gives a browser test no render count. `tests/e2e/stage.spec.ts` (the typing of both lines) passes after it.
- **Finding 5:** unit test (`tests/unit/stage.test.ts`, "never shows half of a surrogate pair"). Before, `advance()` showed `a` plus a lone high surrogate; after, it passes.
- **The whole branch, at `43c3489`, in the worktree** (installed with `--ignore-scripts`):
  - `corepack pnpm check`: passes, 33 files and 646 unit tests.
  - `check:rules`, `design:source --check`, `design:tokens --check`: pass.
  - The full browser suite: a flagged build (`NEXT_PUBLIC_E2E=1 NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3481`), then Playwright through a scratch config on port 3481 with the same variables. 190 passed (Chromium).
  - `check:routes --build`: passes.
- **The `answer` boards at 1440 and 820, after finding 1:** a Playwright script of my own, dark scheme, at each board's size, against the pinned boards served from `design/source/canvas/` and `/?state=answer` on flagged builds of `a1c3aa2` and of `43c3489`. Per region: the box, the effective opacity and filters, and each text leaf's position, colour, size, weight, line height and letter spacing, matched by text. The two builds' results were identical. The drawer is open on Answer at both widths, no ticket is on the page, and the lit trails are as before (12 at 1440, 5 at 820). Every difference from the boards was there before the fix: the drawer's open height (waived), the answer cards' text positions at 820 (waived), `untagged`, and leaves my script matched to the wrong element where a text repeats (`MCP`, `sample`, `context`).

#### Not verified

- Safari and Firefox.
- A render count for finding 4.
- A `run-error` that interrupts the answer ticket itself: the drawer then opens at the interruption, as it does where no ticket flies. It was reasoned from the code, not run.
- `test:design` (still a stub); the comparison above is my own script.
