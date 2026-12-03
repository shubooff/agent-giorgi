### 2026-12-03 — #161 A query with no recorded run shows nothing after a finished run

**What was done.**

- **A query that cannot be loaded is a run of its own** (D-049, new).
  - `run-error` gains an optional `runId` (`src/lib/schema/event.ts`), the same schema as `run-start`'s. `TraceSchema` refuses a recorded `run-error` that carries one.
  - `src/lib/replay/player.ts` exports `ownRunId(base)`, which takes the next number of the play count D-043 item 1 stamps on each `run-start`. `runErrorEvent(message, runId?)` in `load.ts` carries it when given.
  - `RunPlayer.playQuery` applies `runErrorEvent(message, ownRunId(queryId))` when the loader fails, so the failure reads `projects#4`. The state route's failures keep no `runId`.
  - The reducer (`src/lib/run/reducer.ts`) takes a `run-error` whose `runId` differs from the current one in any status, the end of a run included. It starts from `initialState()` and ends in `error` with the message, the event as the only one in `events`, and `mode`, `source`, `prompt` and `queryId` left `null`. A `run-error` with no `runId`, or the current one, keeps its old rows: ignored after the end.
- **The drawer leaves itself as it was for such a failure.** `drawerOnRun` (`src/lib/ui/drawer.ts`) closed the drawer on any new `runId`. It now closes it only for a new run that is `running`, so a follow-up clicked in an open drawer shows the error pane there. `DrawerTabs` still moves focus from the replaced chip to the selected tab on any new `runId`.
- **Specs.** Spec 01 §1.5's `run-error` row and §1.6's trace rules, spec 02 §6's table (three `run-error` rows), its "after `run-finish`" paragraph and §14, and spec 03 §2, §5.1 and §10. D-049 records the decision, why the issue's other option (reset before a loader error) was not taken, and the index row.
- **A stale comment.** `src/components/ask/AskBox.tsx` said the boot overlay's skip "claims" its key. D-048 item 5 says the first key both skips and does its own work, so the comment now says that. A separate commit.

**How it was verified.**

- **unit test**:
  - `corepack pnpm check` passes: lint, format check, typecheck and 562 Vitest tests in 28 files.
  - New in `tests/unit/reducer.test.ts`:
    - a finished run, then a `run-error` with another `runId`, gives a fresh state in `error` with the message, the old run's prompt and calls gone;
    - the same in idle, running, awaiting-approval and error;
    - a `run-error` with the current `runId` after the end is ignored by reference;
    - the totality sweep includes the loader's `run-error`.
  - New elsewhere in the unit suite:
    - `tests/unit/run-player.test.ts`: `playQuery` applies a `run-error` with a `runId` from the play count, a different one each time, and the real reducer takes it after `fit-run` finished.
    - `tests/unit/player.test.ts`: `runErrorEvent` with and without a `runId`.
    - `tests/unit/schema.test.ts`: a trace may end in a `run-error`, but not one with a `runId`.
    - `tests/unit/drawer.test.ts`: the failure neither opens nor closes the drawer.
  - **Before the fix** (source stashed, new tests kept), 7 of them failed:
    - four in the reducer suite, on the schema rejecting `runId`. With the schema field alone, the two "another runId" cases still failed on the reducer, the state unchanged;
    - one each in `run-player`, `player` and `schema`.
    - The drawer test failed against the old `drawerOnRun`, before that change.
    - The stale-`runId` case passes before and after, as it should: it guards behaviour that did not change.
- `corepack pnpm check:rules`, `design:source --check` and `design:tokens --check` pass.
- **build**: `corepack pnpm build` lists `┌ ○ /`.
- **browser test**: the e2e suite runs in Chromium against a flagged local production build (`NEXT_PUBLIC_E2E=1 corepack pnpm build`). Playwright used a scratch config serving `next start` on port 3331 instead of the repo's 3100. All 146 tests pass. `corepack pnpm check:routes --build` passes over an unflagged build.
  - New in `tests/e2e/ask.spec.ts` at 1440: play the `fit` chip, wait for `data-run="finished"`, click the `projects` follow-up in the Answer tab. Then:
    - `data-run` is `error`;
    - the think line and the drawer's status line show `trace 'projects' could not be loaded: no recorded run yet`;
    - the drawer stays open, and its Answer tab shows that message with no question heading and no answer card;
    - focus is on the Answer tab;
    - the badge reads `REPLAY`.
  - **Before the fix** (source and unit tests stashed, flagged build of the unfixed code) it failed at `data-run`: expected `error`, received `finished`.

**Not verified.**

- A live run: there is no live source yet (milestone Y). D-049 says it never sets `runId` on `run-error`; nothing enforces that until it exists.
- The design boards: no board draws an error after a finished run, so `test:design` was not run.
