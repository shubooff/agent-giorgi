# 2026-12-06 — Batch b-25: fixes from the review

Branch `b25-review-fixes`, cut from `batch/b-25` at `83adb59`, for the review of draft pull request #256 (`code-review high` and `security-review`, comment 7454111244). Seven findings, one commit each, the tests of every behaviour written first and seen failing before the fix. No model call was made and no `.env*` file was read.

## What was done

1. **A recorded start cancels a live run** (should-fix). `RunPlayer`'s `playLive` resolves `cancelled` when a recorded start or the unmount stopped an accepted live run, whatever it had dropped, so no dropped-lines note appears under the run that replaced it; the `played` outcome can no longer be `cancelled` in `LivePlay`'s type. Specs 03 §3.2 and §10, 04 §3.6.
2. **`/replay` and the mark abort a waiting live question** (should-fix). A boot replay that starts first calls `stopLive` (`RunPlayer`'s new `useStopLive()`, a dependency of the boot sequence), so a request still waiting for the server is aborted and its run never plays over the boot; a refused replay (a run in progress, a boot showing) stops nothing. D-077 item 3 amended in place; specs 02 §12, 03 §3.2, §3.3, §10.
3. **A refusal shows only under its own question** (nit). `settledNotice()` (`src/lib/ui/ask.ts`) drops a refusal once the box no longer holds the question it answered; a `busy` the question caused still goes. D-077 item 2; spec 03 §3.2, §10.
4. **A deadline on the live request** (nit). `startLiveRun` aborts a request with no response within `LIVE_RESPONSE_TIMEOUT_MS`, 70 s, and reads it as no response (`ui.ask.live.unreachable`), so the box is no longer busy; a refusal whose body has not arrived by then keeps its status; a stream handed back in time keeps no deadline. 70 s is the route's `maxDuration` (60 s; the platform ends the function then) plus 10 s for what the function's clock does not cover (BotID's challenge script, transit, a cold start): the route's waits before its response (BotID 5 s, the store 2 s per call, the capped body) all fall inside it, so the page never abandons a request the server may still accept, which would hold a reservation and an allowance count (D-077 item 3). A unit test reads the route's `maxDuration` and keeps the constant past it. D-077 item 2; specs 03 §3.2, 04 §3.6; the config schema's comment.
5. **`Retry-After`'s asctime form** (nit). The comment no longer says every HTTP-date ends in `GMT`; it says the obsolete asctime form names no zone and why it is still read as no time (`Date.parse` would take the browser's zone). A test pins asctime as `null` and RFC 850 as read. No behaviour changed, so that test passed before and after. Spec 04 §3.6.
6. **The badge test's title** (nit): "the badge reads LIVE while the live run plays, at every width".
7. **D-077 item 3** (nit): `busy` shows until the box changes or the first question ends.

## How it was verified

- Each new test was run against the code before its fix and failed, except two guards that held already (finding 4's "an abort before the deadline is still a cancel" and finding 5's asctime test): the unit tests of findings 1 to 4 (`tests/unit/run-player.test.ts`, `boot-sequence.test.ts`, `ask.test.ts`, `live-source.test.ts`), and the four new e2e tests of findings 1 to 3 against a flagged local production build of `83adb59` served on port 3320.
- `corepack pnpm check` (lint, format, type-check, unit tests) and `corepack pnpm check:rules`: pass.
- The e2e suite, 326 tests, all passed against a flagged local production build of the branch (`NEXT_PUBLIC_E2E=1`, the site origin `test:e2e` gives, `http://127.0.0.1:3100`) served on port 3320 by `playwright.config.ts`'s settings with the port moved (a local config, not committed).
- `corepack pnpm check:routes --build --port 3321` over an unflagged build: pass. `node scripts/perf-budget.mjs` over that build: 725,334 B of JavaScript for `/`, uncompressed (budget 760,000 B).
- The first full e2e run showed the `/replay` test flaky under load: `/replay` could be submitted before BotID's wrapped fetch had sent the request, so no request reached the route to be aborted. The test now waits until the request has reached the route, which is the case the finding describes; that change is in finding 2's commit.

## Not verified

- A deployment; a real slow or stalled server (the deadline is checked with fake timers only).
