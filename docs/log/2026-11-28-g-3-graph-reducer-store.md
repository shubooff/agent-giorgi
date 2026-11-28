# 2026-11-28 · G-3 · Graph reducer and store

Issue #15. Branch `g-3-graph-reducer-store`, into `batch/m1`.

## What was done

The run engine's state half: a pure reducer over `AgentEvent` and the Zustand 5 store the interface
tasks read through per-slice hooks.

- `src/lib/graph/state.ts` — `RunState` and its parts, `initialState(config)`, the derived node
  status, and the small readers the store's selectors use (`callList`, `pendingApprovalCall`,
  `runAttr`). Beyond spec 02's original shape it carries the four slices the larger world with a
  camera needs (D-026, pending as a written decision, settled for this work by the orchestrator's
  rulings): `items` (content ids a `tool-result` returned), `checks` (each evaluator check's own
  result), `focus` (what the camera frames, empty `ids` meaning the overview) and `output` (the
  answer's status and block count). `CallState` grew `seq`, `startMs` and `durationMs`, so the run
  waterfall is a view of the run's own calls. A `GraphIndex` built once from the config travels in
  the state, which is what keeps `reduce` at `(state, event) => state` while a restart still
  rebuilds a fresh run.
- `src/lib/graph/reducer.ts` — `reduce`, pure and total over every state × event pair, returning the
  same object by reference when an event changes nothing, and `reduceAll` for replaying a list.
  Rulings P1 to P3 are followed where they differ from the specs and from the prototype: the
  approval draft is optional, approve is one step, and after `run-finish` a `tool-result` verifies,
  a `tool-error` fails, and a denial leaves the phase `VERIFIED` with the node `denied`.
- `src/lib/graph/store.ts` — the vanilla store, `GraphStoreProvider`, the one mutator `apply(event)`
  and twenty selector hooks, each subscribing to the narrowest slice.
- `src/lib/telemetry/events.ts` — the telemetry strings, each built from fields of the event it is
  given (rule 3).
- Rule 2's check in `scripts/check-rules.mjs`, with the fixture
  `tests/fixtures/rules/02-store-setter/`: nothing outside `src/lib/graph/store.ts` may write the
  store, and nothing outside `src/lib/graph/` may import the reducer.
- Spec 02 section 4 rewritten to match, with the new rows in section 12.

Two spec corrections the code forced, both recorded in section 4.2. A `denied` call is never
reopened, so a late `tool-result` for one is ignored rather than marking it `done` — spec 03 section
5 requires exactly that and the old table's "`awaiting-approval` or `denied`" row contradicted it.
And `block` no longer changes nothing: it moves the output slice, so spec 02's claim that
`text-delta` and `block` are both identity now covers `text-delta` alone.

## How it was verified

- **Unit tests**, 176 passing, against this branch at the commit this pull request carries:
  `tests/unit/reducer.test.ts` (one case per row of the transition table, the contact run's three
  outcomes, two calls to one node with the results out of order, duplicate and unknown ids, the
  restart, and a totality sweep applying all twelve event types to seven reachable states),
  `tests/unit/store.test.ts` and `tests/unit/fixture-replay.test.ts`. `tests/unit/rules.test.ts`
  covers the new rule-2 fixture.
- `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test` and `pnpm check:rules` all green,
  run one by one as `corepack pnpm <script>`. `corepack pnpm check` itself cannot run on this
  machine: the composed script calls a bare `pnpm`, which is the Homebrew 11.x and refuses the
  pinned 12.23.0. The four steps it composes are what ran.
- `pnpm build` green; `/` still prerenders as static.

## Not verified

- No trace fixtures exist in `tests/fixtures/` yet (the content session is validating them), so
  `fixture-replay.test.ts` found none to replay and says so in its own test name. The reducer was
  replayed over sequences built in the suite instead.
- No browser test and no board: this task ships logic only, and nothing renders from the store yet.
- The store's hooks were exercised through the vanilla store, not through React: `useShallow` and
  the `useMemo` in `useStepList` are reasoned about and not measured. The first component task
  (G-4, G-5) is where a render test can see them.

## Deferred at this level

- Rule 2's third part — that `store.ts` exports exactly one mutator — stays a review item. Telling a
  mutator from a selector needs the parser, and a check that fires on correct code gets tuned until
  it means nothing. The script's header says so.
- `src/lib/telemetry/` holds one file. The rest of that folder belongs to the tasks that render it.

## Open questions

- Spec 03 section 5 says approving after a denial "starts from the `'form'` state with a new
  `approvalId` and a new `tool-call`", but the run has finished by then and spec 02 ignores a
  `tool-call` after `run-finish` — which section 12 asserts. The two cannot both hold. The reducer
  follows spec 02, so the deny-then-approve path needs a ruling for R-4: either a fresh `run-start`
  restarts the contact run, or the table gains a row for a new contact call after a denial.
- `output` is a slice with the focus id `"output"` rather than a config node, because D-026 is not
  written yet. When it lands and the output becomes a node with an edge, the reducer gains an edge
  bump and `useOutput()` keeps its shape.
