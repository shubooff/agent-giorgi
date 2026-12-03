### 2026-12-03 — U-4 Replay player, pacer and named states

**What was done.**

- **The pacer**, `src/lib/replay/pacer.ts`, ported from `archive/batch-m1` with v18's costs (spec 02 §10). `COSTS` writes spec 02 §10.2's table once as token names; `costTable({ layout, reducedMotion })` turns it into milliseconds for one width: a ticket whose wire is not drawn (context wires on a tablet, every wire on a phone) costs `hold`, and reduced motion makes every cost 0. The context stagger count is read from `ContextCardIdSchema`, not typed. `createInstantPacer()` is the state route's (no costs, no gap).
- **The player and loader**, `src/lib/replay/player.ts` and `load.ts`, ported from the same tag with spec 03 §2's interface (`apply`, `signal`, `pauseAt`, `pacer`). A second `play` or `cancel()` supersedes a run, which then emits nothing; the timer is `setTimeout`. The loader answers `{ ok, trace }` or `{ ok: false, message }`, `runErrorEvent()` clips a long message to what `run-error` can carry, and `resolvePause()` accepts an index of the trace or `last` and nothing else.
- **The eleven fixtures** of spec 03 §9.1 in `tests/fixtures/`, written for the event union v2 with `sample: true`. Their tool results and cards were produced by the real tools, `resultFacts` and `cardsFor` over the sample content, through a throwaway script that is not committed; `fit-run` follows v19's timings. The gate and evaluator details follow spec 04 §6–§7 by hand, because the gate and evaluator functions arrive with S-3 and S-4.
- **The state route** (D-032): `src/lib/replay/fixture-states.ts` (request parsing, the fixture source that fetches `/e2e/fixtures/<name>`, `startStateRun`), `src/lib/replay/state-presets.ts` (the eight presets, server-only, the one place a fixture is named in `src/`), `src/app/e2e/fixtures/[name]/route.ts` (ported; 404 without the flag, 400 for a bad name, 422 for an invalid trace), and `src/components/replay/FixtureRunner.tsx`. Every bad request ends on the idle drawer with the loader's `run-error`.
- **Two small client contexts the route needs:** `src/components/shell/trace-meta.ts` (the badge's envelope: recorded, sample, scripted or fixture) and `src/lib/ui/store.ts` (spec 02 §9.2's UI store, minimal: the fields and one `set`).
- **U-3's open question taken over:** `tests/unit/helpers/runs.ts` now reads the fixtures; only the contact runs stay in code (spec 03 §8.1). The reducer, store, selector, status-value and lanes tests point at the fixtures, and the lane snapshots were rewritten deliberately: the contact snapshots are unchanged, every fixture now has one, and each new one was read for its segments against the fixture's `atMs`.
- **Spec 03 §9.1 and §9.4** updated: `mcp-run`'s request and response are its `tool-call` and `tool-result`; `gate-length-run` also fails `on-topic`; the preset table is server-only and passed to the runner as a prop in a flagged build alone.

**How it was verified.**

- **unit test**: `tests/unit/pacer.test.ts` (every cost as a token sum at three widths and under reduced motion, the formula over all of `fit-run`), `player.test.ts` (fake timers: a 4 s gap advances after the cap, abort and `cancel()` emit nothing and resolve `cancelled`, a second `play` restarts at index 0, `pauseAt` 0, 7, `last`, the end and −1; the loader's four failure kinds and every bad `pause`), `fixtures.test.ts` (the table against the files, every rule-24 check failing in its fixture, the presets' indexes), `fixture-states.test.ts` (all eight states with the flag mocked on, `pause` and `fixture` overrides, six bad requests, the flag off), `fixture-route.test.ts`, and the rewritten U-3 suites. `corepack pnpm check` and `corepack pnpm check:rules` pass.
- **by hand** (`curl`, not in the browser), against a local `next build` with `NEXT_PUBLIC_E2E=1` and `next start`: `curl` of `/e2e/fixtures/fit-run` and `mcp-run` answered 200 with the trace, `nope` 404, `..%2Fpackage` 400.
- `corepack pnpm check:routes --build` passed over a build without the flag, with the runner not yet mounted.

**Not verified.**

- Phase 1 stops before the runner is mounted in `page.tsx`, which U-2 owns: `tests/e2e/states.spec.ts` and `check:routes` with the runner in the bundle run in phase 2.
- That the gate and evaluator details in the fixtures equal what the real functions return: rule 24's tests (S-3, S-4) tie them together.
