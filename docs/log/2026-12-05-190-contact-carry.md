# 2026-12-05 — #190: Start again's carry belongs to its replay

Batch `batch/b-16`, branch `190-start-again-carry`. Found by the U deep QA pass (`docs/log/2026-12-04-qa-u.md`) and reproduced there in the browser.

## What was done

- `RunPlayer` (`src/components/replay/RunPlayer.tsx`) now settles the UI store's `contactCarry` at every start. `playQuery(queryId, { carry })` writes the carry as the replay `Start again` makes starts; every other `playQuery` and every `play` writes `null`, and so does that replay's own load when it fails. It writes only when the value changes. The carry stays UI state in the UI store; the run reducer is untouched (rule 2).
- `DraftCard`'s `onAgain` hands the form to `playQuery` instead of writing the store itself; the card still takes the carry once when it mounts.
- Spec 03 §8.3 item 3 and spec 02 §9.2 say whose the carry is; spec 03 §10 gains a row for the new tests and names them in the run-player row. No decision: no contract changed (`playQuery`'s optional second argument is internal).

## How it was verified

- Before the fix: four new unit tests in `tests/unit/run-player.test.ts` (the carry written by its own start; dropped by another query, by a trace played in hand, by the replay's failed load) failed; two new tests in `tests/e2e/contact.spec.ts`, against a flagged build of the unfixed branch, failed at the intended assertion (the later draft's name field held the carried `Ada Reviewer`, not empty). The first e2e test's own-replay half (the carry fills the replay's draft, focus on `Approve and send`) passed before and after.
- After the fix, on the committed tree: `corepack pnpm check` (lint, format, typecheck, 729 unit tests) and `corepack pnpm check:rules` pass. A flagged local production build (`NEXT_PUBLIC_E2E=1`, `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3321`) under `next start` on port 3321, through a temporary Playwright config (deleted): `tests/e2e/contact.spec.ts` 10 passed, the full e2e suite 258 passed.

## Not verified

- `test:design` was not run: no markup or style changed.
- The state route's own player (`FixtureRunner`) does not go through `RunPlayer` and does not touch the carry; it only runs on page load, when no carry exists.
