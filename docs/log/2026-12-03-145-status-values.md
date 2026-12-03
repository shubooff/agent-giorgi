### 2026-12-03 — #145 Status values: one list per status

**What was done.**

- `src/lib/schema/shared.ts`: spec 01 §1.2's schemas now hold the values spec 02 §2 and the v19 boards use. Derived (`data-s`): `RunLabelStatusSchema` (top bar: `idle`, `busy`, `done`, `error`; new, replacing the old `RunStatusSchema`'s `working`/`done`/`awaiting-approval` mix), `GateStatusSchema` (gains `listen`, `active`, `quiet`; loses `checking`), `ContextCardStatusSchema` (gains `quiet`), `ToolCardStatusSchema` (`busy` → `active`, `awaiting-approval` → `awaiting`, gains `quiet` and `sending`). Stored (set by the reducer): `RunStatusSchema` is now the run's own status, `data-run` (`idle`, `running`, `awaiting-approval`, `finished`, `error`), plus new `CallStatusSchema` and `ApprovalStatusSchema`.
- `src/lib/run/state.ts` and `src/lib/run/selectors.ts`: the hand-written literal unions (`RunStatusValue`, `CallStatus`, `ApprovalStatus`, `LoopStepState`, `GateCardState`, `ContextCardState`, `ToolCardState`, `RunLabelState`) are gone; every status type is the schema's `z.infer`. `src/lib/run/store.ts` follows the renames.
- `gateCard(state, askText = "")` now produces `listen` (`N chars`, or `command` for a slash) while no run has started, as spec 02 §7.3's table already said; `useGate(askText)` takes the text from the gate's island, so the run store still never reads the UI store. Before this no selector could produce `listen`.
- `tests/unit/status-values.test.ts` (new): replays the stand-in runs of `tests/unit/helpers/runs.ts`, plus a mid-run `run-error` and a call left open by `run-finish`, through the reducer and the selectors, and asserts for each of the ten lists that what is produced equals the schema's options exactly. It also reads the pinned v19 boards (`design/source/canvas/*.dc.html` and `assets/*.css`, read only) and fails if a board shows or styles a gate, loop step, run state, tool or context status its schema lacks, or an agent-card state spec 07 §3.5's `data-run` table does not map.
- `tests/unit/schema.test.ts` and `tests/unit/selectors.test.ts` updated for the new lists and the `listen` row.
- Specs: spec 01 §1.2 rewritten as "Statuses" (stored and derived, with why a call's status differs from its card's); spec 02 §2 names the schema behind each `data-run`/`data-s` list and says the agent card has none; §5 names the stored statuses; §7.3 and §9.1 give `gateCard`'s and `useGate`'s ask text.

**How it was verified.**

- unit test: `corepack pnpm check` (lint, format check, typecheck, 14 Vitest files, 324 tests) and `corepack pnpm check:rules`, on `145-status-values` cut from `batch/b-5` at `00bad4a`; both pass.
- unit test: the drift test was shown to fail by hand: with `"busy"` added to `ToolCardStatusSchema` and `"listen"` removed from `GateStatusSchema`, three of its cases failed (tool card, gate, and the board check for the gate); the file was then restored and the suite passed again.
- read only: spec 07 §3's state tables were compared with the new lists and already matched spec 02 §2, so spec 07 is unchanged.

**Not verified.**

- No UI is built, so no design board ran and no `data-s` was read from a rendered page; the board check reads the pinned source files, not a rendering.
- `useGate(askText)` in a rendered component: no island mounts it yet (U-5).
