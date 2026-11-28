# 03 — Replay and stage

Serves: **R-1** replay player, **R-2** artifact stage (with spec 07), **R-3** content blocks (with spec 01), **R-4** contact card and approval, **R-5** agent trace view, **R-6** accessible run log, **R-7** the three new blocks and **R-8** the reading view (both with spec 11), and the fixture half of **A-6** recorded traces (with spec 04).
Relies on: **D-001** (one union, pure reducer), **D-003** (blocks from tool results), **D-005** (recorded traces, labelled), **D-006** with **D-018** (contact is draft, then approve; `POST /api/contact` is the only sender), **D-010** as amended by **D-026** (CSS and WAAPI, with the stage spring and the camera as the two exceptions), **D-013** (launch is recorded runs plus contact), **D-021** (two test-only routes), **D-026** (the pacer, the inspector, three more blocks, the reading view).

Sections 7.1 and 7.2 are owned here and cited by specs 08 and 09: the fixture names, and the two test-only routes.

## 1. The run source

Everything in this spec consumes `AgentEvent`s and nothing else. There are three sources and they are interchangeable (rule 4):

| Source | Produces | Used by |
|---|---|---|
| `playTrace(trace)` | the recorded events of a featured query | the `kind: 'trace'` chips |
| `playContactSequence(config)` | a scripted event list, built in code | the `kind: 'contact'` chip |
| `liveSource(response)` | events parsed from `/api/agent`'s stream (spec 04) | the prompt input, from M6 |

Each one pushes every event in order into **the pacer**, which calls `store.apply(event)` (spec 11, section 5). Nothing calls `store.apply` directly any more: the pacer releases each event no sooner than the previous event's choreography has finished, so a run reads as one gesture rather than a pile-up (D-026). The pacer changes *when* an event reaches the reducer and nothing about the event, so every number on screen is still the recorded or measured one.

Only the mode badge reads which source ran. In a contact run the client emits three more events after the source has finished (section 5, D-018).

## 2. R-1 · Replay player

`src/lib/replay/player.ts`.

```
createPlayer(opts: {
  apply: (event: AgentEvent) => void
  signal?: AbortSignal
  pauseAt?: number | 'last'   // stop after emitting this event index, or play to the end (section 7)
  gapCapMs?: number           // default 1200
}): { play(trace: Trace): Promise<'finished' | 'cancelled' | 'paused'> }
```

**Pacing.** The player computes the recorded delay and hands it to the pacer, which takes the larger of that and its own step for the previous event (spec 11, section 5). So the recorded gap is a **maximum**, capped, and the pacer's step is a **minimum**: a run never goes faster than it reads, and never slower than it was recorded.

The first event is emitted immediately. Before event *n* the recorded delay is `min(events[n].atMs - events[n-1].atMs, gapCapMs)`, clamped at zero. The cap is 1.2 s (D-005): a recorded run with a four-second model pause stays watchable, and the trace view still shows the real `atMs` values, so the numbers on screen are the recorded ones even though the waiting was shortened (rule 3).

**Cancel.** `signal.aborted` is checked before every emit and the pending wait is a `setTimeout` cleared by the signal's `abort` listener. On cancel the player resolves `'cancelled'` and emits nothing more; the store keeps whatever state the run reached, and the dock offers a restart. There is no synthetic `run-error` for a cancel — the visitor cancelled, nothing failed.

**Restart.** Starting a run while one is playing aborts the first player, then plays from index 0 with a new `runId`. The reducer treats a `run-start` with a new `runId` as a reset (spec 02, section 4.2), so no state leaks between the two. A second click on the same chip is exactly this path, which is R-1's "done when".

**Timer.** `setTimeout`, not `requestAnimationFrame`: the pacing is in event time, not frame time, and the player must keep running in a background tab so a test that switches focus does not stall.

**Edge cases.**

- A trace whose `atMs` decreases, or that does not end at `run-finish` or `run-error`, cannot exist: `TraceSchema` rejects it (spec 01, section 1.5). A truncated file therefore fails to load and surfaces as a `run-error` from the loader, not as a run that never ends.
- `gapCapMs: 0` with the pacer's steps at zero plays the whole trace as fast as the event loop allows. Browser tests use both where pacing is not what is under test; `gapCapMs: 0` alone still waits for the pacer.
- Reduced motion does not change the pacing. It removes the packets, the spring and the camera's movement (spec 02 section 7, spec 11 section 4.8); the pacer's steps still apply, because a run that fired every event at once would be unreadable with or without animation.

**The badge.** `REPLAY · recorded <recordedAt>` for a recorded trace; `REPLAY · fixture <name>` for a fixture, so a screenshot taken during development can never be mistaken for a recorded run. The badge is the one component that reads `useRunSource()` (rule 4).

## 3. R-2 · Artifact stage

`src/components/stage/ArtifactStage.tsx`. The stage root carries `data-stage`, with the values `closed` and `open` (spec 02, section 2).

- **Desktop** (≥ 768px): a drawer on the right, width from the `size.stage-w` token (520 px). It is in the HTML from the first paint, closed, so its content needs no hydration to exist.
- **Mobile**: a bottom sheet with the same content and the same states.
- **Opening.** `data-stage="open"` is set on `run-finish`, and also on the first `block` event, because the contact run puts its form on the stage before the run ends (section 5). Closing sets `closed`.
- **The graph does not shift; the camera reframes** (spec 11, section 4.8). The stage sets `data-stage` and nothing else; the camera notices the narrower viewport and retargets. The separate `graph-shift` transform of version 1 is gone (D-020, as amended by D-026).
- **Inspect mode.** The same drawer shows what one node of the world *is*, when a visitor clicks or presses Enter on it (spec 11, section 6). The width, the spring, the focus rules and `Esc` are identical; three things change: the badge reads `Inspect · <uri>` instead of the mode badge, the verdict line is empty, and the footer says `Nothing ran. This is the registry as it stands.` An inspection is not a run, so it shows no latency and no token count. Opening an answer over an inspection, or an inspection over an answer, replaces the body and keeps the drawer where it is.
- **The reading view** (spec 11, section 10) is a second panel over the stage, not a mode of it. `Esc` closes it first, then the stage, so one key is one step back.
- **The spring.** The drawer is the one `motion` spring in the project (`motion.spring.stage.*`, D-010). Spec 07 owns its values; this spec requires only that the animation be readable by spec 09's collector and that the test assert its end state and that it settles inside `motion.duration.stage-settle-cap`, not an easing string. The drawer animates `transform` only.
- **Focus and `Esc`.** The desktop stage is **not a modal and never traps focus**: it sits beside the graph, both are usable, and `Tab` leaves the stage normally. On open, focus moves to the stage's first heading, which is `tabindex="-1"`. `Esc` closes it and returns focus to the element that opened it — the chip or the prompt input — which the stage records when it opens. The **mobile bottom sheet does trap focus** while it is open, because it covers the page; `Esc` closes it and releases the trap.
- **While an approval is pending** focus moves to `APPROVE` and `Esc` does nothing at all: it neither closes the stage nor denies. `DENY` is the way out (section 5). This is the one state in which `Esc` is inert, and the reason is that an `Esc` that silently denied would send a decision the visitor did not make.
- **Content.** A header (the prompt, the mode badge, the verdict line from `useEvalChecks()`), the prose (from `text-delta` events, accumulated outside the graph store), then the blocks in arrival order, and — once the run has finished — the run waterfall (spec 11, section 7).

R-2's "done when": it opens on `run-finish`, the agent node stays centred in the remaining space, and focus returns to the trigger on close.

## 4. R-3 · Content blocks

One component per block in `src/components/stage/blocks/`, each taking exactly its block type from `UiBlockSchema` (spec 01, section 1.6). A block component reads nothing from the registry and nothing from the store, so what it shows is what the tool returned (D-003). There are **seven** (five from R8, two added by D-026), plus the run waterfall, which is not a block.

| Component | Block | Behaviour and edge cases |
|---|---|---|
| `AdrCard` | `adr-card` | A naive/enterprise toggle per ADR, two radio inputs in a `fieldset` so it works by keyboard and without JavaScript; the server renders `defaultVariant` checked. Shows `context` once, then the chosen variant's `summary`, `bullets` and `cost`, then `consequences`. More than three ADRs: the list scrolls inside the stage, it does not paginate. |
| `StackMatrix` | `stack-matrix` | A `<table>` with a row group per category, in the schema's enum order, and `depth` as a labelled cell, never a bar whose length implies a measurement (rule 3). A category with no rows is omitted. |
| `TopologyCard` | `topology-card` | The cluster's label and caption, the item list with each item's kind, and the measured `durationMs`. An empty cluster produces no block at all (spec 01, section 4), so this component never renders an empty list. |
| `RepoCard` | `repo-card` | Repository rows with `stars`, `pushedAt` and the language, plus `fetchedAt` as `cached <time>`. `description` and `language` may be null and render as nothing, not as a dash that could read as a value. |
| `ContactCard` | `contact-card` | Section 5. |
| `SequenceCard` | `sequence-diagram` | **R-7, D-026.** Lanes and messages from the block's own `lanes` and `steps`. One `<svg role="img">` named by the block's title, in a horizontally scrollable wrapper, because four lanes do not fit in 520 px. No colour: it is structure, not state. Spec 11, section 7. |
| `CodeCompare` | `code-compare` | **R-7, D-026.** The ADR's `naive.code` and `enterprise.code` side by side. One column in the stage, two in the reading view, by a rule on the container. No syntax colour. Spec 11, section 7. |

And one view that is **not** a block: the **run waterfall** (`RunWaterfall`), built from the run's own events rather than from a tool's output, rendered at the foot of the stage once the run has finished and nowhere else. It reads `useEvents()` and `useRunMeta()`; a run with no tool call or no `totalMs` renders nothing. Spec 11, section 7.

Every block shows a `SAMPLE` tag when its `sample` field is true (D-016). The tag is on the block, not on each row, so one glance says the whole block is sample content. The waterfall carries no tag: it is a measurement of the run, not content.

R-3's "done when": each renders its sample content and matches its board (spec 08's comparison, from `/e2e/states`). R-7's is the same for the three it adds.

## 5. R-4 · Contact card and approval

Contact is **draft, then approve** (D-018). The model, or the script, produces a draft; a human edits and approves it; and the only thing that sends is `POST /api/contact`, called by the browser. This is identical on the replay path and the live path, which is why BotID and the one WAF rate-limit rule protect every send (spec 06, section 4).

The chip plays a **scripted sequence** built in code, because the message is the visitor's and cannot be recorded (D-005):

| Index | Event | Effect |
|---|---|---|
| 0 | `run-start` (`source: 'replay'`, the chip's prompt) | the graph resets, the agent plans |
| 1 | `tool-call` on the contact node, `tool: 'contact_dispatch'` | the contact node goes `active`, a packet travels |
| 2 | `approval-request` with a fresh `approvalId` and **no `draft`** | the contact call goes `awaiting-approval` |
| 3 | `block` with `contact-card`, `state: 'form'`, `draft: null` | the stage opens with an empty form |
| 4 | `eval-result` with the four checks, `verdict: 'verified'` | the evaluator confirms the block's schema and the tool use |
| 5 | `run-finish` with zero usage | the run ends in `AWAITING_APPROVAL`, because the contact call is still awaiting approval |

`run-finish` carries `inputTokens: 0`, `outputTokens: 0`, `steps: 1` and `finishReason: 'stop'`, which is true: no model ran. The trace view shows those zeros rather than a plausible number.

On the live path the order is the same (D-018): `run-start`, `tool-call`, `approval-request` carrying the draft the tool validated, optional text, `eval-result`, `run-finish`. The `draft` field is optional (spec 01, section 1.4): the replay path's empty form is the absence of a draft, not placeholder text.

Then, driven by the visitor. **Approving is one step, not two.** The card's primary button, labelled `Approve and send`, and the graph node's `APPROVE` are the same action with the same handler; both are **disabled until the form validates**, so there is no separate "submit, then approve".

1. **Edit.** The form is pre-filled from the draft when the event carried one and empty when it did not, and the visitor may change every field — what is sent is the form as the human left it, not what the model wrote. It validates with `ContactDraftSchema` in the browser, which is what enables `Approve and send` and what writes the field errors; the server validates again for real, and the server's validation is the one that counts.
2. **`APPROVE` / `Approve and send`.** `POST /api/contact` with the form's values. The client emits `approval-response { approved: true }` first, so the node reads `active` while the request runs. On a 2xx it then emits `tool-result` for the contact call, with the duration it measured, and a `block` with `state: 'sent'` and the server's message; the phase becomes `VERIFIED`. On a non-2xx it emits `tool-error` with the server's message and a block with `state: 'failed'`; the phase becomes `FAILED`. The visitor approved and the send failed, and saying otherwise would be a lie.
3. **`DENY`.** It cancels. No request is made. The client emits `approval-response { approved: false }`; the call and the node go `denied`, and the card re-renders in the `'form'` state with the visitor's text kept, so they can change it and approve after all. The **phase becomes `VERIFIED`**: nothing was sent, and a denial is the human's choice rather than a failure of the run (spec 02, section 4.2).

**The approval panel never changes a size** (D-020). It is in the server HTML on the contact node, in the 48 px `layout.ts` always reserves (`size.contact-panel-h`), and `data-status="awaiting-approval"` fades it in by animating `opacity` only. Both the node's buttons and the stage's copies dispatch the same handler, so a mobile visitor does not have to find the node.

**Edge cases.** A second `APPROVE` while the request is in flight is ignored. `Esc` while an approval is pending does nothing (section 3). A network failure on `APPROVE` is the `'failed'` state, not a retry loop. Approving after a denial starts from the `'form'` state with a new `approvalId` and a new `tool-call`, because the previous call is `denied` and the reducer will not reopen it. The `contact-card` block's `'denied'` state is therefore not reached by this flow — the card shows the form again — and R-4 removes it from the union if nothing else needs it.

R-4's "done when": the flow works by keyboard alone, with `/api/contact` mocked.

## 6. R-5 · Agent trace view

`data-mode="trace"` (spec 02, section 8) shows the current run's events. One table, from `useEvents()`, and **raw events only**: nothing on screen is computed in the browser (R16, rule 3).

| Column | From |
|---|---|
| `#` | the event's index in the run |
| `t` | `event.atMs`, as milliseconds |
| `type` | `event.type` |
| `node` | `event.nodeSlug` where the variant has one, else blank |
| `ms` | `event.durationMs` on `tool-result`, else blank |
| detail | `summary`, `message`, `itemCount`, or the JSON of `tool-call.input` |

Below the table: the run's totals **as `run-finish` carries them** — `inputTokens`, `outputTokens`, `steps`, `finishReason` and `totalMs` — the evaluator's four checks with their `detail` strings, and `dropped` when it is above zero. No column is summed and no total is derived: if a number is not a field of an event, it is not shown. A `null` token count is an empty cell, never a zero.

Before a run the view says that no run has been played.

R-5's "done when": every value shown is a field of an event in the run. The check is a browser test that reads the table and compares it cell by cell with the fixture file.

## 7. Fixtures and the two test-only routes

**Owned here** (D-021). Specs 08 and 09 and both skills use these names and nothing else.

### 7.1 The fixtures

`tests/fixtures/<name>.json`, hand-written, valid `Trace` objects. They drive the graph and the stage through M2 and M3 and never ship (rule 19). A-6 replaces the chips' source with `traces/` and leaves the fixtures to the tests.

| Name | What it covers | Event indexes worth pausing at |
|---|---|---|
| `adr-run` | a `read_memory` on `enterprise-ecommerce` **and** a `search_adrs`, both before the text, then a `topology-card` and an `adr-card` block and a passing evaluator. Its `run-finish` carries `outputTokens: null`, so the trace view's empty-cell case has a fixture | 1 `tool-call`, 2 `tool-result`, 3 `tool-call`, 4 `tool-result`, 6 `block`, 7 `block`, 9 `eval-result`, 10 `run-finish` |
| `stack-run` | `get_stack` and a `stack-matrix` block | 1, 2, 3, 5, 6 |
| `harness-run` | two memory reads and a `topology-card`, the multi-step case | 1, 2, 3, 4, 6, 8, 9 |
| `contact-run` | the scripted contact sequence of section 5, up to `run-finish`. Its `approval-request` carries **no** draft and its `contact-card` has `draft: null`, because no model ran and the form starts empty; the `tool-call`'s `input` is `{}` for the same reason. The verdict is `verified` and the run ends in `AWAITING_APPROVAL` (spec 04, section 6) | 1, 2 `approval-request`, 3 `block`, 5 `run-finish` |
| `eval-fail-run` | prose citing a content id no tool returned, so `grounding` fails and the verdict is `failed` (D-019) | 4 `block`, 6 `eval-result`, 7 `run-finish` |
| `tool-error-run` | a `tool-error` mid-run, the run continuing, and a `failed` verdict | 1, 2 `tool-error`, 5, 6 |

The exact indexes are a property of each committed file; `tests/unit/fixtures.test.ts` asserts the table above against the files, so the table cannot drift from them.

### 7.2 The routes

Both exist **only** when `NEXT_PUBLIC_E2E` is `1`, and there are exactly two:

```
/?fixture=<name>&pause=<index|last>
/e2e/states
```

- **`/?fixture=…&pause=…`** loads the named fixture and plays it with the replay player, stopping after the event at that index. `pause=last` plays to the end. `gapCapMs` is `0` under the hook, so a test reaches a state in milliseconds. This is how the D-boards, the M-boards and the accessibility run over run states are reached.
- **`/e2e/states`** renders every node status, every block, every top strip state and every dock state on one page, each in its own `data-region`. It is the source for the component sheets N1 to N3. Those states are **not** reachable by a `pause` value, which is why this route exists: a component sheet shows all states at once and a paused run shows one.
- **Neither route exists on a production or preview deployment**, so no check at any level may rely on finding them there. Fixture and component states are checked against a **local production build**: `next build && next start` with `NEXT_PUBLIC_E2E=1`.
- Unknown `fixture`, an out-of-range `pause`, or a `pause` that is neither a number nor `last`: the page renders idle and the dock shows the loader's `run-error`. It never falls back to a different fixture.

Protections (rule 19):

- The whole hook is in `src/lib/replay/fixture-hook.ts` and the route in `src/app/e2e/states/page.tsx`; both bodies are inside the flag's check. Nothing else imports `tests/fixtures/`.
- **The flag is `e2e`, exported from `src/env.ts` and read there as `process.env.NEXT_PUBLIC_E2E === "1"` on its own (G-1).** Not `publicEnv.NEXT_PUBLIC_E2E`: reading it through `publicEnv` parses the whole public environment, so asking whether the test routes exist would make `pnpm build` demand `NEXT_PUBLIC_SITE_ORIGIN`, which the build step takes from nowhere, here or in CI. `NEXT_PUBLIC_E2E` stays a row of `PublicEnvSchema` as well, so rule 10's check still sees every variable the file reads.
- `pnpm test:e2e` is what builds with the flag (spec 00 §2). Playwright's `webServer` env reaches only the server process, by which time the flag has already been inlined, so it cannot create the routes on its own.
- A production build has `NEXT_PUBLIC_E2E` unset, so the imports are dead code and neither the fixture names nor the states page appear in the bundle. `tests/e2e/no-fixture-in-prod.spec.ts` asserts both against a build made without the variable: the fixture parameters do nothing and `/e2e/states` is a 404.

## 8. R-6 · Accessible run log

- The mobile timeline's markup (spec 02, section 10) is always in the page. Above 768px it is visually hidden and remains in the accessibility tree: an `<ol>` whose items are the run's steps in order, each with the node's label, its status and its telemetry line. That is the accessible view of a run.
- One `aria-live="polite"` region, in the shell, announces: each phase change, by the phase's words; the approval request, by what is about to be sent and to whom in general terms; and the run's verdict. It announces nothing for `text-delta`, which would flood it.
- The region's text comes from `src/lib/telemetry/`, the same functions the visible telemetry uses, so the two cannot disagree.
- Focus order through a contact run: the chip, then the form's fields, then `APPROVE` when the approval is raised, then the stage's heading when the result block arrives, then back to the chip on close.

R-6's "done when": axe reports no serious issue in any run state, and a screen-reader pass is recorded in the session log. The run states are reached with the fixture route of section 7, one `pause` value per state; the component states come from `/e2e/states`.

## 9. How this is verified

| Claim | How |
|---|---|
| A chip plays a fixture trace through the store, and a second click restarts cleanly | `tests/e2e/replay.spec.ts` over `adr-run`: play, assert the final state in the trace view, click again, assert the run starts at index 0 with no leftover node status. R-1's "done when". |
| Pacing, the gap cap, cancel and `pauseAt` behave | `tests/unit/player.test.ts` with fake timers: a trace with a 4 s gap advances after 1.2 s; an abort mid-run emits nothing further and resolves `'cancelled'`; `pauseAt: 3` and `pauseAt: 'last'` each stop in the right place. |
| The fixture table matches the committed files | `tests/unit/fixtures.test.ts` (section 7.1). |
| The stage opens on `run-finish`, the agent stays centred, focus returns to the trigger | `tests/e2e/stage.spec.ts`, including the drawer's end state and that it settles inside `motion.duration.stage-settle-cap`. R-2's "done when". |
| The desktop stage does not trap focus, and the mobile sheet does | `tests/e2e/stage-focus.spec.ts`: on desktop, `Tab` from the last stage control reaches the page; at 390×844 it cycles inside the sheet. |
| `Esc` is inert while an approval is pending | `tests/e2e/contact.spec.ts` presses `Esc` and asserts the stage is still open, the node is still `awaiting-approval`, and no request was made. |
| Each block renders its sample content | `tests/unit/blocks.test.tsx` per block, plus spec 08's comparison per block state from `/e2e/states`. R-3's "done when", and R-7's for the sequence diagram and the code comparison. |
| The waterfall's bars are the events' own offsets | `tests/unit/waterfall.test.ts` against `tests/fixtures/adr-run.json`: each bar's left and width, an errored call marked, and no waterfall for a run with no tool call. R-7's "done when". |
| The stage in inspect mode shows no measurement | `tests/e2e/inspect.spec.ts`: the badge reads `Inspect · <uri>`, the verdict line is empty and the footer says nothing ran. Spec 11 section 11. |
| The reading view opens over the stage and closes first | `tests/e2e/reading.spec.ts`. Spec 11 section 11, R-8's "done when". |
| The pacer releases events at its step boundaries | `tests/unit/pacer.test.ts` and `tests/e2e/pacing.spec.ts`. Spec 11 section 5. |
| The contact flow works by keyboard alone, all three outcomes | `tests/e2e/contact.spec.ts` with `/api/contact` mocked: tab to the form, fill it, assert `Approve and send` becomes enabled only once it validates, `Enter` on it, assert `tool-result`, `state: 'sent'` and the phase `VERIFIED`; then the failure path with a 502 and the phase `FAILED`; then the deny path, which leaves the phase `VERIFIED`, the node `denied` and the form on screen with its text. R-4's "done when". |
| `POST /api/contact` is the only request the browser makes to send | the same suite asserts no request to `/api/agent` is made by `APPROVE` (D-018). |
| Every value in the trace view is a field of an event, and nothing is summed | `tests/e2e/trace-view.spec.ts` compares the rendered table and the totals row with `tests/fixtures/adr-run.json` cell by cell, and asserts an empty cell where a token count is `null`. R-5's "done when". |
| Both test-only routes reach their states, and neither exists in production | `tests/e2e/fixture-hook.spec.ts` and `tests/e2e/e2e-states.spec.ts` against a local production build with the flag; `tests/e2e/no-fixture-in-prod.spec.ts` without it (rule 19, D-021). |
| No serious axe issue in any run state | `tests/e2e/a11y.spec.ts` over the `pause` values of section 7.1 and over `/e2e/states`; the screen-reader pass is by hand and recorded in `docs/log/`. R-6's "done when". |
| The accessible log and the visible telemetry agree | `tests/unit/telemetry.test.ts`: both read the same functions, asserted on the same event list. |
