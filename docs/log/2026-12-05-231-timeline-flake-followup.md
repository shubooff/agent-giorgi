# 2026-12-05 — #231 follow-up · the lanes test's flake left after #241

Branch `231-timeline-flake-followup`, cut from `batch/b-22` at `3ba8908` (which holds #241 and #213's gate change).

## What CI showed

Run 47534135537 (pull request #243, head `2b0245e`) marked `tests/e2e/timeline.spec.ts:389` flaky at 820 `trace` and 390 `answer`, each passing on its retry. Both failures were #241's own wait, `scrollEnded()` at line 375 (called from line 431, after `End`): "the keyboard scroll has ended", expected `false`, received `true` for 5 s. The batch's changes after #241 (#240 and #243, `31f37c7..3ba8908`) touch no timeline code or CSS, checked by diff. The run before it with #241 in, 47533318451, had no flaky test; that was chance, not a difference.

## The cause

Still the test, now its wait. #241 waited on a flag that `scroll` set and `scrollend` cleared. It assumed two orderings that Linux Chromium does not keep:

1. **`scrollend` before the last `scroll`.** The runner's failure: the scroll ends at the bottom, `scrollend` clears the flag, then one more `scroll` event for the same position sets it again, and no `scrollend` follows. The wait stays stuck.
2. **The position before the event.** Script can read the new `scrollTop` before that frame's `scroll` event has fired. The flag then still reads "ended" while the scroll runs, so the wait returns at once and the next key is pressed mid-scroll, which is the hazard #241 set out to remove.

How that was established. This Mac's Chromium did not reproduce it: 0 failures in 360 runs at 1x, 4x and 6x CPU throttling. The runner's Chromium did. The Playwright 1.65.1 Linux image (`mcr.microsoft.com/playwright:v1.65.1-noble`, the project's exact Playwright version, already on this machine; nothing was downloaded) ran the tests in Rancher Desktop with 4 CPUs and 2 workers, as on the runner. It drove a flagged production build of this branch served by `next start` on the Mac at port 3530.

- The test as #241 left it failed 6 of 30 in the container, every time in `scrollEnded()`.
- A diagnostic spec in the container logged `scroll`, `scrollend`, every `keydown` and the position around `ArrowDown` and `End`, 20 runs each at 820 `trace` and 390 `answer`. All 4 runs whose wait stuck had a `scroll` event after the `scrollend` (ordering 1). In 5 of the 20 runs at 820, `End` was pressed while `ArrowDown` was still scrolling, because the flag was read before that scroll's first `scroll` event (ordering 2).

## What was done

`tests/e2e/timeline.spec.ts`: the flag is gone. `countScrollEnds()` counts the lanes' `scrollend` events and reads nothing else from the events. `pressAndSettle(page, lanes, key, reached)` does three things. It reads the position and the count, presses the key, and waits for `reached` (the key's assertion on the position). Then, if the key moved the lanes, it waits until the count is above what it was before the key. A key that could not move them, such as `End` with the lanes already at the bottom, starts no scroll of theirs and is not waited for. Neither ordering above changes the count, so neither breaks the wait. The four keys go through it. It waits for an event, never for a time; no retries and no timeouts changed. No app code, spec or decision changed.

## How it was verified

`-g "Tab reaches the scrolling lanes"` (six tests: 820 and 390 × `running`, `answer`, `trace`). Linux runs went through `--workers 2` in the container. CPU throttling used CDP `Emulation.setCPUThrottlingRate`, added for these runs by a temporary `beforeEach` that is not committed.

| Chromium | Test | CPU | Runs | Failed |
|---|---|---|---|---|
| Linux (container) | before (#241's wait) | 1x | 30 | 6 |
| Linux (container) | before (#241's wait) | 1x | 120 | 25, all in `scrollEnded()` |
| Linux (container) | before (#241's wait) | 4x | 120 | 24, all in `scrollEnded()` |
| Linux (container) | after | 1x | 120 | 0 |
| Linux (container) | after | 4x | 120 | 0 |
| macOS | before (#241's wait) | 1x / 4x / 6x | 120 each | 0 |
| macOS | after | 1x / 4x | 120 each | 0 |

Then, on the branch, against the flagged build on port 3530 (the build `test:e2e` makes, moved off port 3100 because sibling tasks run in parallel):

- `corepack pnpm check`: lint, format check, typecheck and 1,366 unit tests in 70 files pass. `corepack pnpm check:rules` passes.
- The whole browser suite: `playwright test` over `tests/e2e/` with `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3530`. 297 passed in 2.8 min.
- `corepack pnpm test:design --build --port 3530 --boards-port 4530`: 219 passed in 58.6 s.

## Not verified

- The runner itself. The Linux evidence is the container's, which runs the same Playwright and Chromium build on a different kernel and CPU.
- Browsers other than Chromium.
