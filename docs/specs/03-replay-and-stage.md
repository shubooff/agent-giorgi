# 03 — Replay and stage

Serves: **R-1** replay player and the pacer, **R-2** artifact stage (with spec 07), **R-3** content blocks (with spec 01), **R-4** contact card and approval, **R-5** agent trace view, **R-6** accessible run log, **R-7** the three new blocks and **R-8** the reading view (both with spec 11), and the fixture half of **A-6** recorded traces (with spec 04).
Relies on: **D-001** (one union, pure reducer), **D-003** (blocks from tool results), **D-005** (recorded traces, labelled), **D-006** with **D-018** (contact is draft, then approve; `POST /api/contact` is the only sender), **D-010** as amended by **D-026** (CSS and WAAPI, with the stage spring and the camera as the two exceptions), **D-013** (launch is recorded runs plus contact), **D-021** (two test-only routes), **D-026** (the pacer's step table, the inspector, three more blocks, the reading view).

**The pacer's step table is spec 11 section 5.1**, which this spec's section 2 implements; spec 11 also owns the inspector, the reading view and the two new block types.

Sections 7.1 and 7.2 are owned here and cited by specs 08 and 09: the fixture names, and the two test-only routes.

## 1. The run source

Everything in this spec consumes `AgentEvent`s and nothing else. There are three sources and they are interchangeable (rule 4):

| Source | Produces | Used by |
|---|---|---|
| `playTrace(trace)` | the recorded events of a featured query | the `kind: 'trace'` chips |
| `playContactSequence(config)` | a scripted event list, built in code | the `kind: 'contact'` chip |
| `liveSource(response)` | events parsed from `/api/agent`'s stream (spec 04) | the prompt input, from M6 |

Each one calls `store.apply(event)` for every event in order, and nothing else. Only the mode badge reads which source ran. In a contact run the client emits three more events after the source has finished (section 5, D-018).

## 2. R-1 · Replay player

`src/lib/replay/player.ts`, with the pacer in `src/lib/replay/pacer.ts` and the loader in
`src/lib/replay/load.ts`.

```
createPlayer(opts: {
  apply: (event: AgentEvent) => void
  signal?: AbortSignal
  pauseAt?: number | 'last'   // stop after emitting this event index, or play to the end (section 7)
  gapCapMs?: number           // default 1200
  speed?: number              // default 1; a factor on the waiting, not on the trace
  reducedMotion?: boolean     // default false; removes the pacer's minimum steps
  steps?: StepTable           // the pacer's table, for tuning
  pacer?: Pacer               // a pacer of the caller's own; the four options above are then its
}): {
  play(trace: Trace): Promise<'finished' | 'cancelled' | 'paused'>
  cancel(): void
}
```

**The pacer.** Between any event source and the reducer sits
`createPacer(opts): { next(event): number; reset(): void }`. It decides **when** an event is
applied and never what it says: every duration and offset on screen stays the recorded one
(rule 3). An event is released no sooner than the previous event's choreography has finished, so a
run reads as a sequence of finished movements rather than a rush. The minimum step is therefore a
property of the event just applied, and every value is a motion token (rule 8), in the one exported
constant `MIN_STEPS`: after a `tool-call`, the packet's flight before its result may land; after a
`tool-result`, the return packet plus one stagger per returned item; after `eval-result`, the
verdict flash; after `synthesis-start`, the pill; nothing at all after `text-delta`, which animates
nothing in the graph. The numbers are first values the owner tunes against the prototype, so the
tests cover the mechanism — that a minimum comes from a token, that the longer of the two waits
wins, that reduced motion removes the minimum — and not the numbers.

The replay player uses the pacer now and the live adapter will use the same module later, so a live
run is paced like a recorded one without a second implementation.

**Pacing.** The first event is emitted immediately. Before event *n* the player waits the **longer**
of the recorded gap, `min(events[n].atMs - events[n-1].atMs, gapCapMs)` clamped at zero, and the
pacer's minimum step after event *n-1*. The cap is 1.2 s (D-005): a recorded run with a
four-second model pause stays watchable, and the trace view still shows the real `atMs` values, so
the numbers on screen are the recorded ones even though the waiting was shortened. A featured run
takes roughly 8 to 12 seconds at 1×, which `tests/unit/pacer.test.ts` asserts within a loose band.

**Speed.** `speed` divides the whole wait, the minimum step included. The events are untouched, so
the trace view and the run log read the same at any speed.

**Cancel.** `signal.aborted` is checked before every emit and the pending wait is a `setTimeout`
cleared by the signal's `abort` listener; `cancel()` does the same without a signal, for a dock that
has no controller to hand. On cancel the player resolves `'cancelled'` and emits nothing more; the
store keeps whatever state the run reached, and the dock offers a restart. There is no synthetic
`run-error` for a cancel — the visitor cancelled, nothing failed.

**Restart.** Calling `play` again on the same player supersedes the first run: it resolves
`'cancelled'`, and the second starts at index 0 with its own `runId`. The reducer treats a
`run-start` with a new `runId` as a reset (spec 02, section 4.2), so no state leaks between the two.
A second click on the same chip is exactly this path, which is R-1's "done when".

**Timer.** `setTimeout`, not `requestAnimationFrame`: the pacing is in event time, not frame time,
and the player must keep running in a background tab so a test that switches focus does not stall.

**The loader.** `loadTrace(name, source)` parses whatever the source returns through `TraceSchema`
and answers `{ ok: true, trace }` or `{ ok: false, message }` — a failure is a value, never an
exception. Where the bytes come from is the caller's business: `createJsonFetchSource(baseUrl)`
fetches `<baseUrl>/<name>.json` for the chips, the fixture hook reads `tests/fixtures/`, and a test
hands over an object. `runErrorEvent(message)` turns a failure into the `run-error` the store
accepts, so a missing or truncated file surfaces through the normal path. `resolvePause(raw, trace)`
is the same answer for the `pause` parameter: an index inside the trace, `'last'`, or a message.

**Edge cases.**

- A trace whose `atMs` decreases, or that does not end at `run-finish` or `run-error`, cannot exist:
  `TraceSchema` rejects it (spec 01, section 1.5). A truncated file therefore fails to load and
  surfaces as a `run-error` from the loader, not as a run that never ends.
- `gapCapMs: 0` with `reducedMotion: true` plays the whole trace as fast as the event loop allows.
  Browser tests use it where pacing is not what is under test, and it is what the fixture hook
  passes. `gapCapMs: 0` on its own still waits the pacer's minimums.
- A `speed` that is not a positive finite number, and a negative `gapCapMs`, are a `RangeError` from
  `createPlayer` rather than a run that stalls.
- Reduced motion does not change the recorded pacing. It removes the packets and the spring (spec
  02, section 7) and with them the pacer's minimum steps, so the run takes its recorded time and the
  run log reads the same.

**The badge.** `src/components/telemetry/ModeBadge.tsx`, the one component that reads
`useRunSource()` (rule 4). Before a run it says `Replay` and nothing more: there is no trace, so
there is no date to give. Once one is playing:

| Trace | Badge | Why |
|---|---|---|
| recorded (`trace:record`, A-6) | `Replay · recorded <recordedAt>` | the date is a field of the file |
| **hand-written** (`sample: true`) | **`Replay · sample run`** | a hand-written run never claims a date, which is D-016's rule for content applied to runs. `TraceSchema` carries the optional flag; a recording omits it |
| a fixture | `Replay · fixture <name>` | a screenshot taken during development can never be mistaken for a recorded run |
| live (L-2) | `Live` | |

**The envelope is not in the graph store.** The store holds the run, which is a stream of
`AgentEvent`s (rule 2), and a recording date is a property of the file rather than of anything that
happened in the run. It travels instead through one small client context,
`src/components/replay/trace-meta.ts`, which the player and the fixture runner write and the badge
reads.

## 3. R-2 · Artifact stage

`src/components/stage/ArtifactStage.tsx`. The stage root carries `data-stage`, with the values `closed` and `open` (spec 02, section 2).

- **Desktop** (≥ 768px): a drawer on the right, width from the `size.stage-w` token (520 px). It is in the HTML from the first paint, closed, so its content needs no hydration to exist.
- **Mobile**: a bottom sheet with the same content and the same states.
- **Opening.** `data-stage="open"` is set on `run-finish`, and also on the first `block` event, because the contact run puts its form on the stage before the run ends (section 5). Closing sets `closed`.
- **The graph does not shift; the camera reframes** (spec 11, section 4.8). The stage sets `data-stage` and nothing else; the camera notices the narrower viewport and retargets. The separate `graph-shift` transform of version 1 is gone (D-020, as amended by D-026).
- **Inspect mode.** The same drawer shows what one node of the world *is*, when a visitor clicks or presses Enter on it (spec 11, section 6). The width, the spring, the focus rules and `Esc` are identical; three things change: the badge reads `Inspect · <uri>` instead of the mode badge, the verdict line is empty, and the footer says `Nothing ran. This is the registry as it stands.` An inspection is not a run, so it shows no latency and no token count. Opening an answer over an inspection, or an inspection over an answer, cross-fades the body and keeps the drawer where it is.
- **The reading view** (spec 11, section 10) is a second panel over the stage, not a mode of it. `Esc` closes it first, then the stage, so one key is one step back.
- **The spring.** The drawer is the one `motion` spring in the project (`motion.spring.stage.*`, D-010). Spec 07 owns its values; this spec requires only that the animation be readable by spec 09's collector and that the test assert its end state and that it settles inside `motion.duration.stage-settle-cap`, not an easing string. The drawer animates `transform` only.
- **Focus and `Esc`.** The desktop stage is **not a modal and never traps focus**: it sits beside the graph, both are usable, and `Tab` leaves the stage normally. On open, focus moves to the stage's first heading, which is `tabindex="-1"`. `Esc` closes it and returns focus to the element that opened it — the chip or the prompt input — which the stage records when it opens. The **mobile bottom sheet does trap focus** while it is open, because it covers the page; `Esc` closes it and releases the trap.
- **While an approval is pending** focus moves to `APPROVE` and `Esc` does nothing at all: it neither closes the stage nor denies. `DENY` is the way out (section 5). This is the one state in which `Esc` is inert, and the reason is that an `Esc` that silently denied would send a decision the visitor did not make.
- **Content.** A header (the prompt, the mode badge, the verdict line from `useEvalChecks()`), the prose (from `text-delta` events, accumulated outside the graph store), then the blocks in arrival order.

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

And two more, added by **D-026** and built by **R-7** (spec 11, section 7):

| Component | Block | Behaviour and edge cases |
|---|---|---|
| `SequenceCard` | `sequence-diagram` | Lanes and messages from the block's own `lanes` and `steps`. One `<svg role="img">` named by the block's title, in a horizontally scrollable wrapper, because four lanes do not fit in 520 px. No colour: it is structure, not state. |
| `CodeCompare` | `code-compare` | The ADR's `naive.code` and `enterprise.code` side by side. One column in the stage, two in the reading view, by a rule on the container. No syntax colour. |

And one view that is **not** a block: the **run waterfall** (`RunWaterfall`), built from the run's own calls rather than from a tool's output, rendered at the foot of the stage once the run has finished and nowhere else. A run with no tool call or no `totalMs` renders nothing.

Every block shows a `SAMPLE` tag when its `sample` field is true (D-016). The tag is on the block, not on each row, so one glance says the whole block is sample content. The waterfall carries no tag: it is a measurement of the run, not content.

R-3's "done when": each renders its sample content and matches its board (spec 08's comparison, from `/e2e/states`).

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

`tests/fixtures/<name>.json`, hand-written, valid `Trace` objects. They drive the graph and the stage through M2 and M3 and never ship (rule 19).

**`traces/` is the chips' source and already exists** (G-5): one file per featured query, named by its id, written by hand from the fixtures above and carrying `sample: true`, which is what makes the badge say `sample run` instead of claiming a date. A-6 replaces each file with a real recording from `trace:record`, which omits the flag; nothing else about the path changes, and `tests/unit/traces.test.ts` holds the folder to one file per featured query either way.

**No app module may import them.** R-1 measured three shapes on `pnpm build` with no flag, and all three put the fixtures in `.next/static/`:

1. a template-literal ``import(`../../../tests/fixtures/${name}.json`)`` — the bundler turns a variable path into a context over the whole folder, so every JSON under `tests/fixtures/` shipped, the rules fixtures' `expect.json` among them;
2. six literal `import()`s, one per name — all six traces shipped as lazy chunks, 137 KB, because Turbopack emits the chunk whether or not the guarded branch can run;
3. the same, with `NEXT_PUBLIC_E2E` read inside the hook so the flag folds to the literal `false` — unchanged.

So the guard cannot carry the elimination, and rule 19 is the thing that must hold. R-1 left `FIXTURE_MODULES` empty and `/?fixture=…` not working, with the open question of how to reach a fixture from a URL at all.

**G-5's answer is a route, not an import**: `src/app/e2e/fixtures/[name]/route.ts` reads the file from disk with `node:fs` **on the server, at request time**, and the hook's `fixtureSource` fetches it. Nothing is bundled, because nothing is imported; the name is validated against `^[a-z][a-z0-9-]*$` and the resolved path is checked to still be inside `tests/fixtures/` before the read; the trace is parsed with `TraceSchema` there as well as in the player, so a malformed fixture fails with the route's own 422 rather than as a `run-error` that reads like the application's; and the whole body is behind the flag, so the route answers 404 without it. It is `force-dynamic` on purpose: the name is a request parameter, and prerendering would mean enumerating the fixtures at build time, which is the import problem by another road. `pnpm check:routes` asserts the 404 against a build made with no flag, alongside `/e2e/states`.

A unit suite that already has the trace object hands it over as `startFixtureRun({ source })` and never reaches the network.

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

All of these exist **only** when `NEXT_PUBLIC_E2E` is `1`:

```
/?fixture=<name>&pause=<index|last>
/e2e/states
/e2e/fixtures/<name>            the one the hook fetches (section 7.1); never asked for by hand
```

- **`/?fixture=…&pause=…`** loads the named fixture and plays it with the replay player, stopping after the event at that index. `pause=last` plays to the end, and so does a missing `pause`. `gapCapMs` is `0` **and the pacer's minimum steps are off** under the hook, so a test reaches a state in milliseconds: a board comparison wants the state, not the movement into it. This is how the D-boards, the M-boards and the accessibility run over run states are reached.
- **It is mounted as `FixtureRunner`**, a client component in `src/components/replay/FixtureRunner.tsx` rendered by `src/app/page.tsx` inside `GraphStoreProvider`. It renders nothing, starts the player on mount and aborts it on unmount, and it reads `window.location.search` in an effect rather than `useSearchParams`, because that hook opts the route into dynamic rendering and `/` must prerender (rule 9). A test-only hook is not a reason to make the page dynamic.
- **`/e2e/states`** renders every node status, every block, every top strip state and every dock state on one page, each in its own `data-region`. It is the source for the component sheets N1 to N3. Those states are **not** reachable by a `pause` value, which is why this route exists: a component sheet shows all states at once and a paused run shows one.
- **Neither route exists on a production or preview deployment**, so no check at any level may rely on finding them there. Fixture and component states are checked against a **local production build**: `next build && next start` with `NEXT_PUBLIC_E2E=1`.
- Unknown `fixture`, an out-of-range `pause`, or a `pause` that is neither a number nor `last`: the page renders idle and the dock shows the loader's `run-error`. It never falls back to a different fixture.

Protections (rule 19):

- The whole hook is in `src/lib/replay/fixture-hook.ts`, the component sheet in `src/app/e2e/states/page.tsx` and the fixture route in `src/app/e2e/fixtures/[name]/route.ts`; every body is inside the flag's check. **Nothing imports `tests/fixtures/` at all** — the route reads it from disk at request time, which is what makes that true rather than nearly true.
- **The flag is `e2e`, exported from `src/env.ts` and read there as `process.env.NEXT_PUBLIC_E2E === "1"` on its own (G-1).** Not `publicEnv.NEXT_PUBLIC_E2E`: reading it through `publicEnv` parses the whole public environment, so asking whether the test routes exist would make `pnpm build` demand `NEXT_PUBLIC_SITE_ORIGIN`, which the build step takes from nowhere, here or in CI. `NEXT_PUBLIC_E2E` stays a row of `PublicEnvSchema` as well, so rule 10's check still sees every variable the file reads.
- `pnpm test:e2e` is what builds with the flag (spec 00 §2). Playwright's `webServer` env reaches only the server process, by which time the flag has already been inlined, so it cannot create the routes on its own.
- A production build has `NEXT_PUBLIC_E2E` unset, so **no fixture name and no fixture path appears in the bundle**, which R-1 checked by grepping `.next/static/` after `pnpm build`. `pnpm check:routes` asserts it against a build made without the variable: the flag is not inlined as on, `/e2e/states` is prerendered with status 404 and the running server answers 404 for it, and no marker from that page reaches `.next/static/`. The route is built either way; it is the content that is unreachable.
- **The hook's own code is in the bundle, inert, and that is the honest statement.** This spec used to say the imports are dead code; they are not eliminated, because `e2e` is imported from `src/env.ts` and Turbopack does not fold a cross-module constant, so `e2e` is computed at runtime from the inlined variable and the guarded bodies survive. They never run: with the variable unset `e2e` is `false`, `fixtureRequest` returns `null` and `startFixtureRun` does nothing. Reading the variable inside the hook would fold it, and rule 19's own first clause forbids that — the rule and the elimination cannot both be had, and the rule is the one that matters, because what must not ship is the fixtures, not the twenty lines that would have read them.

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
| Pacing, the gap cap, the speed factor, cancel, restart and `pauseAt` behave | `tests/unit/player.test.ts` with fake timers: a trace with a 4 s gap advances after 1.2 s; an abort mid-run, and `cancel()` without a signal, each emit nothing further and resolve `'cancelled'`; a second `play` cancels the first and starts at index 0; `pauseAt: 0`, `pauseAt: 3` and `pauseAt: 'last'` each stop in the right place. R-1's "done when" for the restart. |
| The pacer holds each event until the previous event's choreography has finished | `tests/unit/pacer.test.ts`: each minimum equals its motion token, a result's minimum grows by one stagger per returned id, the longer of the recorded gap and the minimum wins, reduced motion removes the minimum, the speed factor scales both, and a featured-shaped run takes 8 to 12 seconds at 1× within a loose band. The band is asserted, not the table's numbers, which the owner tunes. |
| The loader turns a missing or invalid trace into a `run-error` rather than an exception | the same suite: a source that throws, a truncated trace, a non-2xx fetch, and every bad `pause` value. |
| The fixture hook does nothing without the flag, and imports no fixture | `tests/unit/fixture-hook.test.ts` imports the hook with the variable set and unset, and asserts the off case starts no run; that `fixtureSource` asks the fixture route for one name and nothing else; that the route's own status reaches the caller when a fixture is not there; and that a name that is not a plain name is refused before any request. `pnpm check:routes` asserts the route answers 404 in a build made with no flag. |
| `/?fixture=…&pause=…` reaches a real run state | `tests/e2e/node-states.spec.ts` (spec 02 section 12): five fixtures, each at `pause=last` or an index, asserted on the attributes the nodes carry. This is the suite that proves the hook works end to end, which it did not before G-5. |
| A hand-written recording never claims a date | `tests/unit/traces.test.ts`: every file in `traces/` parses, is named for its featured query, carries its query's own prompt, and carries `sample: true`; the schema accepts a recording without the flag and rejects a non-boolean one. `tests/e2e/node-states.spec.ts` asserts the badge says `sample run` after a chip click and `fixture <name>` under the hook. |
| The fixture table matches the committed files | `tests/unit/fixtures.test.ts` (section 7.1). |
| The stage opens on `run-finish`, the agent stays centred, focus returns to the trigger | `tests/e2e/stage.spec.ts`, including the drawer's end state and that it settles inside `motion.duration.stage-settle-cap`. R-2's "done when". |
| The desktop stage does not trap focus, and the mobile sheet does | `tests/e2e/stage-focus.spec.ts`: on desktop, `Tab` from the last stage control reaches the page; at 390×844 it cycles inside the sheet. |
| `Esc` is inert while an approval is pending | `tests/e2e/contact.spec.ts` presses `Esc` and asserts the stage is still open, the node is still `awaiting-approval`, and no request was made. |
| Each block renders its sample content | `tests/unit/blocks.test.tsx` per block, plus spec 08's comparison per block state from `/e2e/states`. R-3's "done when", and R-7's for the sequence diagram and the code comparison. |
| The waterfall's bars are the run's own calls | `tests/unit/waterfall.test.ts` against `tests/fixtures/adr-run.json`: each bar's left and width from the calls' `startMs` and `durationMs`, an errored call marked, and no waterfall for a run with no tool call. R-7's "done when". |
| The stage in inspect mode shows no measurement | `tests/e2e/inspect.spec.ts`: the badge reads `Inspect · <uri>`, the verdict line is empty and the footer says nothing ran. Spec 11 section 11. |
| The reading view opens over the stage and closes first | `tests/e2e/reading.spec.ts`. Spec 11 section 11, R-8's "done when". |
| The contact flow works by keyboard alone, all three outcomes | `tests/e2e/contact.spec.ts` with `/api/contact` mocked: tab to the form, fill it, assert `Approve and send` becomes enabled only once it validates, `Enter` on it, assert `tool-result`, `state: 'sent'` and the phase `VERIFIED`; then the failure path with a 502 and the phase `FAILED`; then the deny path, which leaves the phase `VERIFIED`, the node `denied` and the form on screen with its text. R-4's "done when". |
| `POST /api/contact` is the only request the browser makes to send | the same suite asserts no request to `/api/agent` is made by `APPROVE` (D-018). |
| Every value in the trace view is a field of an event, and nothing is summed | `tests/e2e/trace-view.spec.ts` compares the rendered table and the totals row with `tests/fixtures/adr-run.json` cell by cell, and asserts an empty cell where a token count is `null`. R-5's "done when". |
| Both test-only routes reach their states, and neither exists in production | `tests/e2e/fixture-hook.spec.ts` and `tests/e2e/e2e-states.spec.ts` against a local production build with the flag; `pnpm check:routes` over a build made without it (rule 19, D-021). |
| No serious axe issue in any run state | `tests/e2e/a11y.spec.ts` over the `pause` values of section 7.1 and over `/e2e/states`; the screen-reader pass is by hand and recorded in `docs/log/`. R-6's "done when". |
| The accessible log and the visible telemetry agree | `tests/unit/telemetry.test.ts`: both read the same functions, asserted on the same event list. |
