# 2026-11-28 · R-1 · Replay player

Issue #23. Branch `r-1-replay-player`, into `batch/m1`. Builds on G-3 (#15, pull request #67).

## What was done

The run engine's time half: what plays a trace through the store, what paces it, and the test-only
hook that drives a board to a run state.

- `src/lib/replay/pacer.ts` — the pacer the owner asked for after the prototype read as rushed. It
  sits between any event source and the reducer and releases each event no sooner than the previous
  event's choreography has finished. The minimums are one exported constant, `MIN_STEPS`, built
  from the motion tokens (after a `tool-call` the packet's flight, after a `tool-result` the return
  packet plus one stagger per returned id, after `eval-result` the verdict flash, nothing after
  `text-delta`), so tuning them is one edit. It changes when events are applied and never what they
  say.
- `src/lib/replay/player.ts` — `createPlayer`, with the recorded pacing, the 1.2 s gap cap, a speed
  factor, `pauseAt` as an index or `'last'`, cancel through an `AbortSignal` or `cancel()`, and
  restart by calling `play` again, which supersedes the first run.
- `src/lib/replay/load.ts` — `loadTrace(name, source)` parsing through `TraceSchema` and answering a
  value rather than throwing, `createJsonFetchSource(baseUrl)`, `runErrorEvent(message)` and
  `resolvePause(raw, trace)`.
- `src/lib/replay/fixture-hook.ts` — the `/?fixture=<name>&pause=<index|last>` hook, every body
  behind the `e2e` flag, taking its trace source from the caller.
- `src/components/replay/FixtureRunner.tsx` and `src/app/page.tsx` — the page-level mount: a client
  component with no visuals, inside `GraphStoreProvider`.
- Rule 19's check in `scripts/check-rules.mjs` with the fixture
  `tests/fixtures/rules/19-fixture-leak/`.
- Spec 03 section 2 rewritten, with corrections in 7.1, 7.2 and the verification table.

**A leak found, and a route left blocked rather than shipped broken.** Three shapes were built with
no flag and grepped in `.next/static/`, and all three shipped the fixtures: a template-literal
`import()` of the folder (every JSON under `tests/fixtures/`, the rules fixtures' `expect.json`
among them); six literal `import()`s, one per name (all six traces, 137 KB of lazy chunks, because
Turbopack emits the chunk whether or not the guarded branch can run); and the same with the flag
read inside the hook so it folds to `false` (unchanged). Rule 19 is the thing that must hold, so
`FIXTURE_MODULES` is empty and the hook takes its source from the caller. That leaves
`/?fixture=…` answering with a `run-error`: it needs a server-side read under the flag, which is
the open question below. The committed fixtures are covered through an injected read instead, so
the hook's own plumbing is tested against the real files.

**One spec claim corrected.** Section 7.2 said the hook's imports are dead code in a production
build. They are not eliminated: `e2e` comes from `src/env.ts`, Turbopack does not fold that
cross-module constant, and the guarded bodies survive — inert, because the flag is `false`. Reading
the variable inside the hook would fold it and rule 19's first clause forbids that. The spec now
says what is true: the fixtures do not ship, the twenty lines that would have read them do.

## How it was verified

- **Unit tests**, 224 passing, on this branch at the commit this pull request carries:
  - `tests/unit/player.test.ts` with fake timers — the first event immediate, a 120 ms gap honoured
    to the millisecond, a four-second gap capped at 1.2 s, the recorded `atMs` unchanged where the
    waiting was shortened, the speed factor, the `RangeError`s, `gapCapMs: 0`, `pauseAt` at 0, 3 and
    `'last'`, an abort mid-run, an already-aborted signal, `cancel()`, and a restart whose second
    run begins at index 0 while the first resolves `'cancelled'`.
  - `tests/unit/pacer.test.ts` — each minimum equals its motion token, a result's minimum grows by
    one stagger per returned id, the longer of the recorded gap and the minimum wins, reduced motion
    removes the minimum, the speed factor scales both, `reset`, an injected table, and a
    featured-shaped twelve-event run measured at 8.9 s at 1× and asserted inside a loose 7–13 s
    band (and 3–7 s at 2×).
  - `tests/unit/fixture-hook.test.ts` — the hook imported with the flag set and unset, so the off
    case is a real assertion; the pause index, `last`, out of range, and a non-numeric value; an
    unknown fixture reaching the store as a `run-error` with every node still idle; a name that is
    not a plain name refused before any lookup; an aborted signal playing nothing.
  - `tests/unit/rules.test.ts` — now covers the rule-19 fixture.
- `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` and `pnpm check:rules` green, run
  one at a time as `corepack pnpm <script>` (the composed `check` calls a bare `pnpm`, which on this
  machine is the Homebrew 11.x and refuses the pinned 12.23.0).
- `pnpm build` green, `/` still prerenders as static with the provider and the runner mounted, and
  **by hand**: `grep -rl` over `.next/static/` for `tests/fixtures` and each of the six fixture
  names finds nothing. That is what replaced the leak above, measured on the build, not read off the
  code.

## Not verified

- No browser test. `tests/e2e/no-fixture-in-prod.spec.ts`, `tests/e2e/replay.spec.ts` and the
  fixture-hook browser suite belong to the tasks that have something on screen to drive; the grep
  above is the local stand-in for the first of them, and it is a grep, not Playwright.
- `/?fixture=…` does not reach a trace. The hook, the player and the pacer are covered against the
  six committed fixtures through an injected file read, but no browser has loaded that URL, because
  `FIXTURE_MODULES` has to stay empty until the server-side read exists.
- The pacer's numbers are first values. The 8–12 s band was measured on a trace shaped like a
  featured run and built in the test, not on a real fixture.
- `FixtureRunner` was not rendered by React in a test: there is no renderer in the unit setup. Its
  effect is three lines over `startFixtureRun`, which is covered.

## Deferred at this level

- Rule 19's third part — no fixture name in `.next/static/` — stays the browser suite's assertion.
  The script cannot build, and the grep this session ran is not a committed check.
- `createJsonFetchSource` has no caller yet: the chips are G-8 and the recorded traces are A-6.

## Open questions

- **How the fixture route reads its trace.** No app import can do it without shipping the fixtures
  (the three measurements above). The shape that works is a server-side read: `page.tsx`, under the
  `e2e` flag, reads `tests/fixtures/` with `node:fs` and hands the trace to `FixtureRunner` as a
  prop, so the bytes never enter a client chunk of a flagless build and `/` still prerenders. That
  crosses into the page, so it is the orchestrator's call rather than this session's. Until it is
  made, the D-boards and the accessibility pass have no run state to reach.
- The `useShellRun` wiring means `data-run` now follows a real run. Nothing calls
  `setRunStarter` yet (`src/components/dock/run-adapter.ts`, left by G-8 for R-1), so a chip is
  still inert: the provider that registers a starter needs the contact sequence (R-4) and recorded
  traces (A-6), and inventing either here would have put a fabricated run on screen.
- A paused run leaves the store mid-run with no cancel control mounted yet. That is G-8's dock; the
  player already resolves `'paused'` and stops, so nothing is pending here.
