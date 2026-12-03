### 2026-12-03 — U-3 Run reducer, store, selectors and lanes (#103)

**What was done.**

- `src/lib/run/state.ts`: `RunState`, `StepState`, `CallState` and `initialState()` as spec 02 §5 gives them; a call's `step` is `null` for an MCP call.
- `src/lib/run/reducer.ts`: `reduce(state, event)` over the fifteen events of the union v2, total, pure, returning the state by reference when nothing changes; `text-delta` and `block` return it untouched (rule 2). Ported in shape from `archive/batch-m1` `src/lib/graph/reducer.ts` with the graph index, nodes, edges, focus and telemetry strings removed (D-027).
- `src/lib/run/selectors.ts`: loop phase and loop steps, step counter, meter, gate card, tool and context cards, run state label, drawer status, counters and call numbers (spec 02 §7). Every string is built from an event field or the config.
- `src/lib/run/lanes.ts`: `lanes(events)`, the run timeline from recorded `atMs` only (spec 02 §8).
- `src/lib/run/store.ts`: the Zustand 5 run store (`createStore`, `useStore`, `useShallow`, read in Context7 for `zustand@5.0.14`), one mutator `apply`, an `onAnswer` seam for the answer accumulator, `RunStoreProvider` holding the config slice, and the hooks of §9.1.
- Tests: `tests/unit/reducer.test.ts` (one case per table row, a totality sweep over every event type in every status, whole runs), `selectors.test.ts`, `lanes.test.ts` with a committed snapshot per run in `tests/unit/__snapshots__/lanes.test.ts.snap`, `store.test.ts`. The runs they replay are built in `tests/unit/helpers/runs.ts` and each recorded part parses with `TraceSchema`.
- Spec 02 §5 to §9 updated where the table or the selectors were not total or not exact; listed in the pull request.

**How it was verified.**

- unit test: `corepack pnpm check` (lint, format check, typecheck, all ten Vitest files, 235 tests) and `corepack pnpm check:rules`, on the branch cut from `ff9bc12`; both again after merging `batch/b-4` at `d2bec35` (B-5 and U-1 in it): thirteen files, 289 tests, pass.
- unit test: the lanes snapshots were written by this session's first run and are now the committed reference; the contact run's snapshot was read by hand against its `atMs` values; the others were not read line by line, and the explicit start and end assertions in `lanes.test.ts` carry them.
- read only: the Zustand hooks. No React tree renders them yet (U-2 and U-5 mount them), so no hook was run.

**Not verified.**

- The hooks in a rendered component, `RunStoreProvider`'s per-page isolation in React, and the `useShallow` selections settling without a render loop.
- That the timeline is identical under the pacer and reduced motion: the pacer is U-4.
- The selectors over spec 03 §9.1's named fixtures, which do not exist yet (U-4); the stand-in runs in `tests/unit/helpers/runs.ts` cover the same cases.
