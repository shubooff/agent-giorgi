# 2026-12-05 — #231 · Flaky e2e test: ArrowUp after End at 820 (timeline.spec.ts:357)

Branch `231-timeline-arrowup-flake`, cut from `batch/b-22` at `2068e76`. #232 is the closed duplicate; its reproduction (4 of 48) matched this one.

## The cause

The test, not the page. Chromium animates a keyboard scroll, and a key pressed before that animation has ended is folded into it instead of scrolling on its own. The test pressed `ArrowUp` as soon as its poll saw the lanes within a pixel of the bottom, which can be a frame or two before `End`'s (or `ArrowDown`'s) scroll has ended; the `ArrowUp` was then lost and the lanes stayed at the bottom.

How that was established, on a flagged local production build (`NEXT_PUBLIC_E2E=1`, `next start` on port 3530), Chromium through Playwright:

- A temporary diagnostic spec logged the lanes' `scroll` and `scrollend` events, every `keydown`, the focus and the `tabindex`, around the test's own key sequence. At 820 in the `trace` state the lanes scroll 25 px, less than one arrow step, so `ArrowDown` alone reaches the bottom and `End` often presses into a scroll still running.
- Over 100 runs of that sequence (the board and a bare page, 1x and 4x CPU throttling), every lost `ArrowUp` (10) was pressed before the downward scroll's `scrollend`; no `ArrowUp` pressed after it was lost (71 of 71). Some pressed before it still scrolled (19), which is why it is intermittent.
- **A bare page with no app code loses the key the same way**: a `<figure tabindex="0">` with `overflow-y: auto` and the same 25 px of overflow, loaded with `page.setContent`, lost it once in 25 unthrottled runs.
- Pressed with no wait at all, `ArrowDown` then `ArrowUp`, `End` then `ArrowUp`, and `ArrowDown`, `End`, `ArrowUp` all ended at the bottom 5 of 5 times; `End`, then waiting for `scrollend`, then `ArrowUp` reached the top 5 of 5.
- Throughout, the lanes kept focus and `tabindex="0"`: no page code runs on a key or a scroll of the lanes. `RunTimeline` measures the box only when the rows change, on a resize and on `blur` (D-061), and none of those happens during the sequence.

So the page is right: its lanes scroll by the keyboard as every scroller in Chromium does, and a person's next key comes after the scroll they watched. Nothing in the app changed.

## What was done

- `tests/e2e/timeline.spec.ts`: two helpers, `watchScrolling()` (a `scroll` listener sets a flag, a `scrollend` listener clears it) and `scrollEnded()` (polls the flag to false). The lanes test calls `scrollEnded()` after each of `ArrowDown`, `End` and `ArrowUp`, once the key's target position is reached, before the next key. The wait is for an event, not a time; no retry and no timeout changed. A key that could not scroll (`End` with the lanes already at the bottom) fires no `scroll`, so nothing is waited for.
- No spec or decision changed: the behaviour is the same, and D-061's test still checks what it said.

## How it was verified

Against a flagged local production build of this branch on port 3530 (`playwright test -c` a local config that only moves the port; not committed), `-g "Tab reaches the scrolling lanes"` (six tests: 820 and 390, `running`, `answer`, `trace`). CPU throttling through CDP `Emulation.setCPUThrottlingRate`, added for these runs by a temporary `beforeEach` that was removed before the commit.

| Test | CPU | Runs | Failed |
|---|---|---|---|
| before | 1x | 48 | 3 (820 trace twice, 820 running), all at line 395 |
| before | 1x | 120 | 3 (820 trace), all at line 395 |
| before | 4x | 48 | 6, then 13 in a second run, all at line 395 |
| before | 4x | 120 | 24 (390 in all three states, 820 running), all at line 395 |
| after | 1x | 120 | 0 |
| after | 4x | 120 | 0 |
| after | 6x | 120 | 0 |

Then, on the branch:

- `corepack pnpm check`: lint, format check, typecheck and 1,333 unit tests in 68 files pass. `corepack pnpm check:rules` passes.
- The whole browser suite, `playwright test` over `tests/e2e/` with `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3530` against the same flagged build on port 3530 (the build `test:e2e` makes, moved off its port 3100 because sibling tasks run beside this one; the build's application code is this branch's): 287 passed in 2.8 min.
- `corepack pnpm test:design --build --port 3530 --boards-port 4530`: 219 passed in 58.9 s.

## Not verified

- Other browsers: Chromium only, as the suite runs. Whether Safari or Firefox fold a key into a running keyboard scroll was not checked; the wait holds either way.
- The CI runner: the counts above are this Mac's.
