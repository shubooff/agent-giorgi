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
  behind the `e2e` flag, with the fixture map as literal imports.
- `src/components/replay/FixtureRunner.tsx` and `src/app/page.tsx` — the page-level mount: a client
  component with no visuals, inside `GraphStoreProvider`.
- Rule 19's check in `scripts/check-rules.mjs` with the fixture
  `tests/fixtures/rules/19-fixture-leak/`.
- Spec 03 section 2 rewritten, with corrections in 7.1, 7.2 and the verification table.

**One real leak found and fixed.** The obvious `import(\`../../../tests/fixtures/${name}.json\`)`
makes the bundler build a context over the whole folder: `pnpm build` with no flag put
`tests/fixtures/rules/*/expect.json` into `.next/static/`, which is exactly what rule 19 forbids.
The fixture map is literal imports now, one line per name, and a grep of `.next/static/` after a
flagless build finds no fixture path and no fixture name. Spec 03 section 7.1 records the reason so
nobody shortens it back.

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
- `FIXTURE_MODULES` is empty, because no fixture trace is committed yet, so the hook has been
  exercised against injected sources and against its own "no fixture resolves" path — never against
  a real file. The first session to land `tests/fixtures/*.json` adds one line per name.
- The pacer's numbers are first values. The 8–12 s band was measured on a trace shaped like a
  featured run and built in the test, not on a real fixture.
- `FixtureRunner` was not rendered by React in a test: there is no renderer in the unit setup. Its
  effect is three lines over `startFixtureRun`, which is covered.

## Deferred at this level

- Rule 19's third part — no fixture name in `.next/static/` — stays the browser suite's assertion.
  The script cannot build, and the grep this session ran is not a committed check.
- `createJsonFetchSource` has no caller yet: the chips are G-8 and the recorded traces are A-6.

## Open questions

- With `FIXTURE_MODULES` empty, `/?fixture=…` answers with a `run-error` rather than a run. Whoever
  lands the fixtures should fill the map in the same pull request, or the D-boards and the
  accessibility pass have no state to reach.
- A paused run leaves the store mid-run with no cancel control mounted yet. That is G-8's dock; the
  player already resolves `'paused'` and stops, so nothing is pending here.
