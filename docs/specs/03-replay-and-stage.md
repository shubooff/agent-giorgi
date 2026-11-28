# 03 — Replay and stage

Serves: **R-1** replay player, **R-2** artifact stage (with spec 07), **R-3** content blocks (with spec 01), **R-4** contact card and approval, **R-5** agent trace view, **R-6** accessible run log, and the fixture half of **A-6** recorded traces (with spec 04).
Relies on: **D-001** (one union, pure reducer), **D-003** (blocks from tool results), **D-005** (recorded traces, labelled), **D-006** (one dispatch function, approval is not a control), **D-010** (CSS and WAAPI), **D-013** (launch is recorded runs plus contact).

Section 7 is the test hook that spec 08 (design comparison) and spec 09 (QA) both rely on. It is settled, not a suggestion.

## 1. The run source

Everything in this spec consumes `AgentEvent`s and nothing else. There are three sources and they are interchangeable (rule 4):

| Source | Produces | Used by |
|---|---|---|
| `playTrace(trace)` | the recorded events of a featured query | the `kind: 'trace'` chips |
| `playContactSequence(config)` | a scripted event list, built in code | the `kind: 'contact'` chip |
| `liveSource(...)` | events mapped from the model's stream (spec 04) | the prompt input, from M6 |

Each one calls `store.apply(event)` for every event in order, and nothing else. Only the mode badge reads which source ran.

## 2. R-1 · Replay player

`src/lib/replay/player.ts`.

```
createPlayer(opts: {
  apply: (event: AgentEvent) => void
  signal?: AbortSignal
  pauseAt?: number          // stop after emitting the event with this seq (section 7)
  gapCapMs?: number         // default 1200
}): { play(trace: Trace): Promise<'finished' | 'cancelled' | 'paused'> }
```

**Pacing.** The first event is emitted immediately. Before event *n* the player waits `min(events[n].atMs - events[n-1].atMs, gapCapMs)`, clamped at zero. The cap is 1.2 s (D-005): a recorded run with a four-second model pause stays watchable, and the trace view still shows the real `atMs` values, so the numbers on screen are the recorded ones even though the waiting was shortened (rule 3).

**Cancel.** `signal.aborted` is checked before every emit and the pending wait is a `setTimeout` cleared by the signal's `abort` listener. On cancel the player resolves `'cancelled'` and emits nothing more; the store keeps whatever state the run reached, and the dock offers a restart. There is no synthetic `run-error` for a cancel — the visitor cancelled, nothing failed.

**Restart.** Starting a run while one is playing aborts the first player, then plays from `seq` 0. The reducer treats the new `run-start` as a reset (spec 02, section 3.2), so no state leaks between the two. A second click on the same chip is exactly this path, which is R-1's "done when".

**Timer.** `setTimeout`, not `requestAnimationFrame`: the pacing is in event time, not frame time, and the player must keep running in a background tab so a test that switches focus does not stall.

**Edge cases.**

- A trace whose `atMs` decreases cannot exist: `TraceSchema` rejects it (spec 01, section 1.5). The player does not defend against it again.
- A trace that ends without `run-finish` is rejected by the schema too. A truncated file therefore fails to load and surfaces as a `run-error` from the loader, not as a run that never ends.
- `gapCapMs: 0` plays the whole trace as fast as the event loop allows. Browser tests use it where pacing is not what is under test.
- Reduced motion does not change the pacing. It removes the packets and the spring (spec 02, section 6); the run still takes its recorded time, so the run log reads the same.

**Fixtures.** `tests/fixtures/*.json`, hand-written, valid `Trace` objects. They drive the graph and the stage through M2 and M3 and never ship (rule 19). A-6 replaces the chips' source with `traces/` and leaves the fixtures to the tests.

**The badge.** `REPLAY · recorded <recordedAt>` for a recorded trace; `REPLAY · fixture <queryId>` for a fixture, so a screenshot taken during development can never be mistaken for a recorded run. The badge is the mode badge of rule 4 and the only component that reads `useRunMode()`.

## 3. R-2 · Artifact stage

`src/components/stage/ArtifactStage.tsx`.

- **Desktop** (≥ 768px): a drawer on the right, width from spec 07's `--stage-w`. It is in the HTML from the first paint, closed, so its content needs no hydration to exist.
- **Mobile**: a bottom sheet with the same content and the same states.
- **Opening.** `data-stage="open"` on `main` is set on `run-finish`, and also on the first `block` event, because the contact sequence puts its form on the stage before the run ends (section 5). Closing clears it.
- **The graph's shift** is spec 02 section 6; the stage does not move the graph itself, it only changes `data-stage`.
- **The spring.** The drawer is the one `motion` spring in the project (D-010). Spec 07 owns its values; this spec only requires that the animation be readable by `document.getAnimations()` and that the test assert its end state and its time to settle rather than a frame.
- **`Esc`** closes it, from anywhere on the page except inside the prompt input. Closing returns focus to the element that opened it — the chip or the prompt input — which the stage records when it opens.
- **Focus.** On open, focus moves into the stage's first heading, which is `tabindex="-1"`. The stage is a focus trap only while an approval is pending (`usePaused()`), because that is the one moment where leaving it loses the decision. Otherwise `Tab` leaves it normally.
- **Content.** A header (the prompt, the mode badge, the verdict line from `useEvalChecks()`), the prose (from `text-delta` events, accumulated outside the graph store), then the blocks in arrival order.

R-2's "done when": it opens on `run-finish`, the agent node stays centred in the remaining space, and focus returns to the trigger on close.

## 4. R-3 · Content blocks

One component per block in `src/components/stage/blocks/`, each taking exactly its block type from `UiBlockSchema` (spec 01, section 1.6). A block component reads nothing from the registry and nothing from the store, so what it shows is what the tool returned (D-003).

| Component | Block | Behaviour and edge cases |
|---|---|---|
| `AdrCard` | `adr-card` | A naive/enterprise toggle per ADR, two radio inputs in a `fieldset` so it works by keyboard and without JavaScript; the server renders `defaultVariant` checked. Shows `context` once, then the chosen variant's `summary`, `bullets` and `cost`, then `consequences`. More than three ADRs: the list scrolls inside the stage, it does not paginate. |
| `StackMatrix` | `stack-matrix` | A `<table>` with a row group per category, in the schema's enum order, and `depth` as a labelled cell, never a bar whose length implies a measurement (rule 3). A category with no rows is omitted. |
| `TopologyCard` | `topology-card` | The cluster's label and caption, the item list with each item's kind, and the measured `durationMs`. An empty cluster produces no block at all (spec 01, section 4), so this component never renders an empty list. |
| `RepoCard` | `repo-card` | Repository rows with `stars`, `pushedAt` and the language, plus `fetchedAt` as `cached <time>`. `description` and `language` may be null and render as nothing, not as a dash with a tooltip. |
| `ContactCard` | `contact-card` | Section 5. |

Every block shows a `SAMPLE` tag when its `sample` field is true (D-016). The tag is on the block, not on each row, so one glance says the whole block is sample content.

R-3's "done when": each renders its sample content and matches its board (spec 08's comparison).

## 5. R-4 · Contact card and approval

Contact cannot be a recorded run, because the message is the visitor's (D-005). The chip plays a **scripted sequence** built in code, and the visitor's actions emit the rest.

The sequence, as `AgentEvent`s:

| `seq` | Event | Effect |
|---|---|---|
| 0 | `run-start` (`mode: 'replay'`, the chip's prompt) | the graph resets, the agent plans |
| 1 | `tool-call` on the contact node, `tool: 'contact_dispatch'`, `input: {}` | the contact node goes `active`, a packet travels |
| 2 | `synthesis-start` | the pill morphs |
| 3 | `block` with `contact-card`, `state: 'form'` | the stage opens with the form |
| 4 | `eval-result` with the four checks, `verdict: 'verified'` | the evaluator confirms the block's schema and grounding |
| 5 | `run-finish` with zero usage | the run ends; the form stays |

`run-finish` carries `usage: { inputTokens: 0, outputTokens: 0, steps: 1 }`, which is true: no model ran. The trace view shows those zeros rather than a plausible number.

Then, driven by the visitor:

1. **Submit.** The form validates with `ContactDraftSchema` in the browser for the error messages, and the server validates again for real (D-006). On a valid draft the client emits `approval-request` with the draft as `payload` and the `callId` from `seq` 1. The contact node goes `awaiting-approval`, `paused` becomes true, the card's `state` becomes `awaiting-approval`, and **focus moves to the `APPROVE` button**.
2. **`APPROVE`.** `POST /api/contact` with the draft. On a 2xx the client emits `approval-response { approved: true }` and a `block` with `state: 'sent'` and the server's message. On a non-2xx it emits `approval-response { approved: true }` and a block with `state: 'failed'` and the server's message: the visitor approved, the send failed, and saying otherwise would be a lie.
3. **`DENY`.** No request is made. The client emits `approval-response { approved: false }`; the node goes `denied` and the card's `state` becomes `denied`, with the draft still on screen so the visitor can edit and submit again.

The buttons are in the server HTML on the contact node (spec 02, section 5), revealed by `data-status="awaiting-approval"`, and they are also mirrored in the stage so a mobile visitor does not have to find the node. Both sets dispatch the same handler.

On the live path (M6) the same three states are reached from the model's own approval request; spec 04 section 5 maps it.

**Edge cases.** `Esc` while an approval is pending does not close the stage — the decision is pending and the stage is a focus trap (section 3); the visitor must choose, or reload. A second submit while awaiting approval is ignored. A network failure on `APPROVE` is the `'failed'` state, not a retry loop.

R-4's "done when": the flow works by keyboard alone, with dispatch mocked.

## 6. R-5 · Agent trace view

`AGENT TRACE` mode (spec 02, section 7) shows the current run's events. One table, from `useEvents()`:

| Column | From |
|---|---|
| `#` | `event.seq` |
| `t` | `event.atMs`, as milliseconds |
| `type` | `event.type` |
| `node` | `event.nodeSlug` where the variant has one, else blank |
| `ms` | `event.durationMs` on `tool-result`, else blank |
| detail | `summary`, `message`, `itemCount`, or the JSON of `tool-call.input` |

Below the table: the run's `usage` and `totalMs` from `run-finish`, the evaluator's four checks with their `detail` strings, and `dropped` when it is above zero.

Every cell is a field of an event; nothing is derived, summed or estimated (rule 3). An empty cell is empty, never `--` or `n/a` that could be read as a measured zero. Before a run the view says that no run has been played.

R-5's "done when": every value shown is a field of an event in the run. The check is a browser test that reads the table and compares it cell by cell with the fixture file.

## 7. The fixture test hook

**Settled.** In test builds only — when `NEXT_PUBLIC_E2E` is `1` — `/` accepts two search parameters:

```
/?fixture=<name>&pause=<seq>
```

- `fixture` names a file in `tests/fixtures/` without its extension. The page loads it and plays it with the replay player.
- `pause` is a `seq` value. The player emits events up to and including that `seq`, then stops and resolves `'paused'`.
- Both absent: `/` behaves normally.
- `gapCapMs` is `0` under the hook, so a test reaches a state in milliseconds.

This makes every state of the interface reachable deterministically: spec 08 points a board comparison at `/?fixture=adr-run&pause=4`, and spec 09's QA pass walks the states the same way. It is why the specs can require per-state checks without a way to script the model.

Protections (rule 19):

- The whole hook is in `src/lib/replay/fixture-hook.ts`, and its body is inside `if (publicEnv.E2E)`. Nothing else imports `tests/fixtures/`.
- A production build has `NEXT_PUBLIC_E2E` unset, so the import is dead code and the fixture names do not appear in the bundle. `tests/e2e/no-fixture-in-prod.spec.ts` asserts that against a build made without the variable.
- Unknown `fixture` or an out-of-range `pause`: the page renders idle and the dock shows the loader's `run-error`. It never falls back to a different fixture.

## 8. R-6 · Accessible run log

- The mobile timeline's markup (spec 02, section 9) is always in the page. Above 768px it is visually hidden and remains in the accessibility tree: an `<ol>` whose items are the run's steps in order, each with the node's label, its status and its telemetry line. That is the accessible view of a run.
- One `aria-live="polite"` region, in the shell, announces: each phase change, by the phase's words; the approval request, by what is about to be sent and to whom in general terms; and the run's verdict. It announces nothing for `text-delta`, which would flood it.
- The region's text comes from `src/lib/telemetry/`, the same functions the visible telemetry uses, so the two cannot disagree.
- Focus order through a run: the chip or the input, then (on an approval) the `APPROVE` button, then the stage's heading when it opens, then back to the trigger on close.

R-6's "done when": axe reports no serious issue in any run state, and a screen-reader pass is recorded in the session log. The run states are reached with the hook of section 7, one `pause` value per state.

## 9. How this is verified

| Claim | How |
|---|---|
| A chip plays a fixture trace through the store, and a second click restarts cleanly | `tests/e2e/replay.spec.ts`: play, assert the final state in the trace view, click again, assert the run starts from `seq` 0 with no leftover node status. R-1's "done when". |
| Pacing, the gap cap and cancel behave | `tests/unit/player.test.ts` with fake timers: a trace with a 4 s gap advances after 1.2 s; an abort mid-run emits nothing further and resolves `'cancelled'`; `pauseAt` stops at the right `seq`. |
| The stage opens on `run-finish`, the agent stays centred, focus returns to the trigger | `tests/e2e/stage.spec.ts`, including the drawer's end state and time to settle. R-2's "done when". |
| Each block renders its sample content | `tests/unit/blocks.test.tsx` per block, plus spec 08's board comparison per block state. R-3's "done when". |
| The contact flow works by keyboard alone, both outcomes | `tests/e2e/contact.spec.ts` with `/api/contact` mocked: tab to the form, fill, submit, assert focus is on `APPROVE`, `Enter`; then the deny path. R-4's "done when". |
| Every value in the trace view is a field of an event | `tests/e2e/trace-view.spec.ts` compares the rendered table with `tests/fixtures/adr-run.json` cell by cell. R-5's "done when". |
| The fixture hook reaches a named state and is absent from production | `tests/e2e/fixture-hook.spec.ts` for the states; `tests/e2e/no-fixture-in-prod.spec.ts` for the absence (rule 19). |
| No serious axe issue in any run state | `tests/e2e/a11y.spec.ts` over the `pause` values of section 7; the screen-reader pass is by hand and recorded in `docs/log/`. R-6's "done when". |
| The accessible log and the visible telemetry agree | `tests/unit/telemetry.test.ts`: both read the same functions, asserted on the same event list. |
