# 02 — Page and run state

Scope: the page at `/` — its regions, the attributes tests read, the layout at the three breakpoints and what renders where — and the run state behind it: the reducer and its total table, the derived selectors, the run timeline's model `lanes()`, the two stores, the pacer, the wires and tickets, and the boot sequence. Spec 03 owns what the visitor does with the page (the run sources, the ask box, the drawer's tabs, contact and the fixture states). Spec 01 owns the event schema; spec 07 owns every token value.

Serves: **U-2** the board server-rendered at three breakpoints, **U-3** run reducer, store, selectors and `lanes()`, **U-4** the pacer (with spec 03's player), **U-5** gate, loop and card states, **U-6** run timeline, **U-10** wires and tickets, **U-11** boot sequence and version tag.

Relies on: **D-001** as amended by **D-027** and **D-028** (one union, a pure reducer over run state; the loop, card statuses, counters and lanes are derived), **D-007** (one prompt, one run), **D-010** as amended by **D-027** (CSS and the Web Animations API, no camera exception), **D-018** as amended by **D-029** (contact is draft, then approve; the events after `run-finish`), **D-019** (the evaluator's checks can fail), **D-027** (the v18 layout; CSS breakpoints; wires after hydration), **D-029** (six tools, `get_lab` later), **D-030** (the gate), **D-031** (slash commands only while live is off), **D-032** (named fixture states), **D-035** as amended by **D-048** (the version tag, the boot's details), **D-061** (the timeline's lanes take focus where they scroll).

Every duration and easing is named here by its token and never by a bare number (rules 7 and 8). Where a value is quoted it is v18's (`docs/design/concepts/agent-v18.html`), attributed as such; spec 07 owns the values that ship. The old specs 02 (graph and shell) and 11 (world and camera) are gone (D-033); what survives of them is here — the attribute list, the reducer's total table, idempotency and drop counting, the pacer's formula, bars from `atMs` and the opening sequence's once-per-tab rules.

## 1. The page

`src/app/page.tsx` is a static Server Component. Every region below is in the first HTML with its idle content from `agent.config.ts` and the content registry (rule 9).

```
<body>
  <header class="top" data-region="top-bar">                      server; two islands
  <main class="board" data-region="board" data-run="idle">
    <h1 class="sr-only">                                           config.identity.name
    <svg class="wires" aria-hidden="true">                         client: Wires (section 11)
    <div class="tickets" aria-hidden="true">                       client: Wires' tickets; z-index puts them over the columns, under the drawer
    <section data-region="context" aria-label="What the agent always knows">  7 context cards
    <div class="mid">
      <section data-region="ask" aria-label="Ask">                  spec 03 §3
      <div data-region="gate" role="group" aria-label="Input gate">  config.gate.label
      <section data-region="agent" aria-label="The agent">
      <section data-region="timeline" aria-label="Run timeline">
    <section data-region="tools" aria-label="Tools: the portfolio">  6 tool cards
    <section data-region="drawer" data-drawer="closed">            frame here, tabs in spec 03 §5
    <div data-part="live-region" aria-live="polite">               client: LiveRegion, spec 03 §7.2
  </main>
  <div data-region="boot" aria-hidden="true" hidden>               client: BootOverlay (section 12)
</body>
```

| Region | Element | At idle, from the server | Live parts |
|---|---|---|---|
| **Top bar** | `<header>` | the squared-G mark and `config.identity.uri` as a button that replays the boot (section 12); the version tag (`data-part="version"`) from `src/lib/version.ts` through `src/lib/release.ts` (D-035, D-048): a link to that tag's release page, or `untagged` without a release tag, which is a plain `<span>` because there is no release to open; the owner's name and role from the config; the repository link from `config.links`; the run state (`data-part="run-state"`, `data-s="idle"`, text from section 7.6); the REPLAY badge (`data-part="replay-badge"`) | `BootReplay`, `RunStateLabel`, `ReplayBadge` |
| **Context cards** | `<section>`, seven `<div data-context="…">` | keys `who`, `profile`, `question`, `rules`, `tools`, `format`, `limits`, in that order, each with its title and idle line from `config.contextCards`; the question card's idle line names the prompt cap and "no history" from `config.model`; the limits card's names `step 0 / <maxSteps>` and `<maxOutputTokens> tokens out` | `ContextCardState` |
| **Ask box** | `<section>` with a `<form>` | spec 03 §3 | `AskBox` |
| **Gate card** | `<div role="group">` | the label, the check names in `config.gate.checks` order (four: `length`, `injection`, `on-topic`, `personal-data`, each with the label the config gives it), the verdict slot reading `armed` | `GateState` |
| **Agent card** | `<section>` | the core mark, the agent's name and model line from the config, the step counter slot (`data-part="round"`, `idle`), the loop as four `<div data-step>` (`plan`, `call`, `read`, `answer`) with their config captions, the think line (`data-part="think"`, the config's idle sentence) and the meter (`data-part="meter"`, empty) | `LoopState` |
| **Run timeline** | `<section>` with a `<figure>` | the header (`Run timeline`, `data-part="run-meta"` reading `no run yet`), the empty-state sentence from the config, the axis reading `0 ms` | `RunTimeline` |
| **Tool cards** | `<section>`, six `<button data-tool="…">` | one per `config.tools` entry in config order: the code name, the `MCP` tag where `config.tools[n].mcp` is `exposed`, the status dot, title and caption (`config.tools[n].caption`); `get_lab` carries `data-s="later"`, `aria-disabled="true"` and its caption `after launch`, which is how the v19 board writes D-029's "later" (U-2); `draft_contact` carries the human-in-the-loop accent | `ToolCardState` |
| **Drawer** | `<section data-drawer>` | the tab bar and four panels (spec 03 §5); the status line (`data-part="drawer-status"`) with the config's idle sentence; the Answer panel holds the welcome pane | `DrawerTabs`, `AnswerPane`, `TracePane` |
| **Boot overlay** | `<div>` | nothing visible: `hidden` in the HTML (section 12) | `BootOverlay` |
| **Wires layer** | `<svg>` and a ticket layer | empty in the HTML (section 11) | `Wires` |

- **The tool card's contract** (input, output, MCP exposure, from `config.tools[n].contract`) appears on hover **and** on focus, beside the card, after `motion.duration.fast`. It is never the only place the contract is stated: the MCP tab lists the same rows (spec 03 §5.4). It is off on phones.
- **Nothing in a region is a literal in a component.** Titles, captions, check labels, chip texts, the URIs and the tool names come from the config or the registry (rule 15). The words that are the page's own rather than content — region names, headings, the loop's captions, the drawer's tabs, the welcome pane — are `config.ui` (spec 01 §1.3).
- **Headings** (D-041). The page's one `<h1>` is `config.identity.name`, visually hidden because no board draws one. The context and tool columns' heads (`config.ui.context.title`, `config.ui.tools.title`) and the timeline's title are `<h2>` elements styled exactly as the boards' text; the drawer's panels have their own headings (spec 03 §5).
- **The regions' accessible names are the board's**: `What the agent always knows`, `Ask`, the gate's label, `The agent`, `Run timeline`, `Tools: the portfolio` and `Answer, trace, MCP and colophon`, all from `config.ui`, so spec 08's board selectors and the page name the same thing.
- **The REPLAY badge is visible at every width** (rule 4). Before any run it reads `REPLAY`; spec 03 §2 gives its words during a run.

## 2. Attributes tests may read

This section is the single definition. Specs 03, 07, 08 and 09 and both project skills use exactly these names and values; nothing invents another.

| Attribute | Where | Values |
|---|---|---|
| `data-region` | each design region | `top-bar`, `board`, `context`, `ask`, `gate`, `agent`, `timeline`, `tools`, `drawer`, `boot` (spec 08 matches board regions by it) |
| `data-part` | a named element inside a region that has no accessible name of its own | `run-state`, `replay-badge`, `version`, `round`, `think`, `meter`, `run-meta`, `gate-verdict`, `drawer-status`, `live-region`, `card-line` (a context card's line), `ticket` |
| `data-run` | `main.board` | `idle`, `running`, `awaiting-approval`, `finished`, `error` — the run status of section 5 (spec 01 §1.2's `RunStatusSchema`), written by one island |
| `data-s` | the run state, the gate, each loop step, each context card, each tool card | per element, section 7, and exactly spec 01 §1.2's derived lists: run state `idle`, `busy`, `done`, `error` (`RunLabelStatusSchema`); gate `idle`, `listen`, `active`, `pass`, `refuse`, `quiet` (`GateStatusSchema`); loop step `idle`, `active`, `done` (`LoopStepStatusSchema`); context card `idle`, `active`, `done`, `quiet` (`ContextCardStatusSchema`); tool card `idle`, `quiet`, `active`, `done`, `error`, `awaiting`, `sending`, `denied`, `later` (`ToolCardStatusSchema`). The agent card has none; it follows `data-run` (spec 07 §3.5) |
| `data-context` | each context card | `who`, `profile`, `question`, `rules`, `tools`, `format`, `limits` |
| `data-tool` | each tool card | the tool's name, for example `get_skills` |
| `data-step` | each loop step | `plan`, `call`, `read`, `answer` |
| `data-check` | each gate check | the check's name, for example `on-topic`; carries `data-pass` (`true` or `false`) once `gate-result` names it |
| `data-drawer` | the drawer root | `closed`, `open` |
| `data-tab` | each drawer tab, and its panel's `id` is `panel-<tab>` | `answer`, `trace`, `mcp`, `colophon` |
| `data-chip-id` | each suggestion or follow-up chip | the featured query's id |
| `data-command` | each command chip | the command, for example `/whoami` |
| `data-lane` | each timeline row | `gate`, `context`, `agent`, `tools-<n>`, `events`; the lanes `<figure>` and the last tick carry `data-open` while the run is live (D-044) |
| `data-seg` | each timeline segment | `gate`, `context`, `plan`, `read`, `compose`, `tool`, `hitl`; an open one carries `data-open`, one closed by a `tool-error` or left open when the run ended carries `data-error` (D-044) |
| `data-wire` | each wire's `<path>`, and each ticket on it | the wire's key (section 11.1): `ctx-<key>`, `guard`, `tool-<tool>`, `answer` (D-055) |
| `data-lit` | each lit wire and trail over a wire (section 11.2) | the wire's key, as `data-wire` |
| `data-ticket` | each ticket (`data-part="ticket"`) | `question`, `context`, `call`, `result`, `answer`, `heartbeat` (D-055) |
| `data-dot` | the dot of a labelled ticket, its own element under every label (section 11.2) | the ticket's kind, as `data-ticket` (D-055) |

There is no `data-source` or `data-mode` on the root: only the badge knows whether a run is a replay (rule 4).

## 3. Layout

**Layout is CSS only** (D-027, rule 9). No JavaScript decides which layout applies; the server's HTML is the same at every width. Spec 07 owns the token values; the figures below are v18's and are attributed so.

### 3.1 Desktop, 1024 px and wider

- `main.board` is a grid with the areas `"ctx mid tools"`. v18's columns are `clamp(196px, 17vw, 250px) minmax(0, 1fr) clamp(212px, 19vw, 272px)` with a column gap of `clamp(36px, 5vw, 80px)`.
- The board's height is the viewport less the top bar (`100dvh`), and **the board never scrolls**. The context cards and the tool cards spread over the full height; inside `.mid` the ask box, gate, agent card and timeline stack, and the timeline takes the remaining height.
- The drawer is positioned at the bottom of the board, over it, inset from both sides; closed, it is the tab bar alone (`size.bar-h`, 52 px in v18). The board reserves that bar's height in its bottom padding, so nothing is ever laid under the closed drawer.
- All wires are drawn (section 11) and the idle heartbeat runs.
- **Short screens** (`max-height: 820px` and at least 768 px wide): smaller gaps and padding, and the tool cards' captions are hidden, so at desktop widths the board still does not scroll. A tablet's stack is taller than that and scrolls the page instead (section 3.2). The captions are still in the accessible name of each card (section 1).

### 3.2 Tablet, 768 to 1023 px

- Areas `"mid tools" / "ctx tools"`: the tools column on the right (224 px in v18), the context cards as a two-column grid under the centre column, the last card spanning both.
- The timeline has a fixed height (250 px in v18). The owner's name in the top bar and the tool captions are hidden (still in each card's accessible name).
- Wires: the gate, tool and answer wires only; the context cards' wires are not drawn and there is no heartbeat.
- **The board fills the viewport under the top bar and grows past it when its content is taller.** The stack of ask box, gate, agent, timeline and context grid ends near 930 px (v19 at 820 px wide), so any tablet viewport shorter than about 1000 px would cut the context cards off. There the page scrolls, never the board (D-041), and the board's bottom padding still reserves the drawer's bar, so the last card scrolls clear of it.
- The drawer is drawn as on desktop, but fixed to the bottom of the viewport, so its bar stays in view while the page scrolls; where the board fits the viewport, its box is the desktop one.

### 3.3 Phone, below 768 px

- One column in this order: ask box, gate, agent, timeline (250 px in v18), tool cards (two-column grid), context cards (two-column grid), drawer. The page scrolls; it never scrolls sideways (`overflow-x: clip` on the board).
- No wires, no tickets, no heartbeat, no tool contracts (the `Wires` island renders nothing).
- The loop is a two-by-two grid. Hidden: the owner's name, the meter, the `MCP` tags and the tool captions. **The REPLAY badge stays** (rule 4; v18 hides it, section 13).
- The drawer is in the page flow at the end of the column, full width and edge to edge, always expanded, with no toggle (v18; spec 03 §5.1). Safe-area insets pad the board and the drawer.
- Controls are at least 44 px tall where v18 makes them so (the chips, the tabs, the top bar's links).

### 3.4 The gate's container queries

The gate card is a size container (`container-type: inline-size`). Below 520 px of its own width the label is hidden; below 380 px the checks are hidden and the label returns. The verdict slot is always shown. The checks remain in the accessible tree at every width (visually hidden, not `display: none`), because they are what the card claims to have checked.

### 3.5 What needs `matchMedia` after hydration

Two phone behaviours, and nothing else, read the viewport in JavaScript, each in an effect after hydration and each re-reading on change:

1. **Follow the working card.** Below 768 px, when a card becomes active (the agent on `step-start`, a tool card on its `tool-call`, the drawer on `run-finish`), the page scrolls it into view: `behavior: 'smooth'`, or `'auto'` under reduced motion. Never during a fixture state (spec 03 §9).
2. **Packets off.** Below 768 px the `Wires` island draws nothing and starts no ticket, and the pacer uses the phone cost table (section 10.2).

## 4. What renders where

### 4.1 Server

`page.tsx` and every region component are Server Components that read the config and the registry. They render the idle state of section 1 with the idle `data-s` values, so a test of the HTML without JavaScript sees every region complete.

### 4.2 Client islands

Each island subscribes to one slice through one selector hook (section 9) and writes `data-s` or text on its own region. It renders that region's element itself, from a view component that `/e2e/states` renders too (`src/components/board/card-views.tsx`; D-042), and never reaches an element with a document query. The look of each status is CSS.

| Island | File | Subscribes to | Writes |
|---|---|---|---|
| `RunAttributes` | `src/components/board/RunAttributes.tsx` | `useRunStatus()` | `data-run` on the board |
| `RunStateLabel` | `src/components/shell/RunStateLabel.tsx` | `useRunStateLabel()` | the top bar's run state: `data-s` and its text |
| `ReplayBadge` | `src/components/shell/ReplayBadge.tsx` | `useRunMode()` and the trace envelope (spec 03 §2) | the badge text; the only reader of the mode (rule 4) |
| `ContextCardState` | `src/components/board/ContextCardState.tsx` | `useContextCard(key)` | one card's `data-s` and line |
| `GateState` | `src/components/board/GateState.tsx` | `useGate()` and the UI store's ask text | the gate's `data-s`, each check's `data-pass`, the verdict |
| `LoopState` | `src/components/board/LoopState.tsx` | `useLoop()`, `useStepCounter()`, `useMeter()`, `useThinkLine()` (the run-error's message; the answer accumulator's text for the current step while the run is `running`, D-045); the stage's typing switch (`useStageTyping()`, `useTyped()`, D-053, D-056; not the whole snapshot, which changes on every frame of the clock) | the four steps' `data-s`, the counter, the think line (typed while a paced run is `running`), the meter |
| `ToolCardState` | `src/components/board/ToolCardState.tsx` | `useToolCard(tool)` | one card's `data-s` and line |
| `RunTimeline` | `src/components/board/RunTimeline.tsx` | `useLanes(answer)`; the stage clock (`useStageSnapshot()`, D-056) | the rows, segments, ticks, axis and meta, drawn by `drawTimeline()` (`src/lib/run/timeline.ts`) through `TimelineView`, which `/e2e/states` renders too; between two released events, at the stage time (`atStage()`, section 8); the lanes' tab stop while they scroll (section 8, D-061) |
| `AnswerPane`, `TracePane` | `src/components/drawer/AnswerPane.tsx`, `TracePane.tsx` | spec 03 §6 and §7 | their panels. The Answer tab renders the contact draft card (`DraftCard.tsx`, no directive of its own, from the view `draft-views.tsx`), which calls the approval module (spec 03 §8, D-057) |
| `CopyButton` | `src/components/drawer/CopyButton.tsx` | — (its own copied state); the UI store's `announce` | the MCP tab's Copy button: writes the install command to the clipboard and says `Copied` for `fast` plus a hold, and announces it through the live region, only after the write resolved (spec 03 §5.4, D-052) |
| `McpReplay` | `src/components/drawer/McpReplay.tsx` | `useMcpCall()` | the MCP tab's "Replay an MCP call", which plays the featured MCP query through `usePlayQuery()`, and the recorded call under it (spec 03 §5.4, spec 05 §6, D-052) |
| `AskBox`, `DrawerTabs` | `src/components/ask/AskBox.tsx`, `src/components/drawer/DrawerTabs.tsx` | the UI store; spec 03 | the ask box, the drawer's state |
| `BootOverlay` | `src/components/shell/BootOverlay.tsx` | the UI store's `bootRequest`; the run store's status, read when a replay is asked for | section 12; writes `bootSeen`, `data-boot` on `<html>`, and opens the drawer on the welcome pane after an assembly |
| `BootReplay` | `src/components/shell/BootReplay.tsx` | — | the top bar's brand button: calls `requestBoot()` (section 12) |
| `Wires` | `src/components/board/Wires.tsx` | `useTicketEvents(listener)`, `useAnswerTransition()` (the answer ticket), the run status and the rendered boxes | the wires, lit wires, trails, tickets and heartbeat of section 11 (D-055) |
| `LiveRegion` | `src/components/board/LiveRegion.tsx` | `useAnnouncements(words)` and the UI store's `announcement` | the page's one `aria-live` region: one paragraph per announcement (spec 03 §7.2, D-051) |
| `RunPlayer` | `src/components/replay/RunPlayer.tsx` | — (renders nothing of its own; wraps the page) | holds the page's one player, runs traces through the pacer into `apply` and writes the badge's envelope (spec 03 §1); tells the stage when a paced run begins and passes it each wait the pacer decides (`onSchedule`, section 10.1, D-056); the controls that start a run call `usePlayTrace()` |
| `FixtureRunner` | `src/components/replay/FixtureRunner.tsx` | — (renders nothing) | the test-only state route (spec 03 §9) |

**`'use client'` appears in these files and nowhere else** (rule 9), plus the five store modules the islands share: `src/lib/run/store.ts`, `src/lib/ui/store.ts`, `src/lib/run/answer.ts`, `src/components/shell/trace-meta.ts` (the trace's envelope, which the player writes and the badge reads, spec 03 §2) and `src/lib/replay/stage-store.ts` (the stage of section 8, D-056). `scripts/check-rules.mjs` holds the same list as `CLIENT_FILES`; a new island changes this table and that list in one pull request. Every other component is a Server Component.

### 4.3 Without JavaScript

The page is complete (rule 9): every card at rest with its config text, the timeline's empty sentence, the drawer showing its four panels. A `<noscript><style>` block in the document head opens the drawer and shows all four panels one after another under their tab names as headings, because a tablist cannot switch without script. The ask box says that it needs JavaScript and links to `/resume`. The boot overlay never appears.

## 5. Run state

`src/lib/run/state.ts`. Every field is set from an event field and from nothing else (rule 3). Field names of the events are spec 01's.

```
RunState = {
  runId:    string | null
  mode:     'replay' | 'live' | null        // read by the REPLAY badge only (rule 4)
  source:   'web' | 'mcp' | null
  prompt:   string | null
  queryId:  string | null
  status:   'idle' | 'running' | 'awaiting-approval' | 'finished' | 'error'
  gate:     { verdict: 'pass' | 'refuse'; checks: readonly GateCheck[]; atMs: number } | null
  context:  { promptChars: number; toolCount: number; atMs: number } | null
  steps:    readonly StepState[]            // in step order
  calls:    Record<string, CallState>       // keyed by callId
  callOrder: readonly string[]              // callIds in tool-call order
  approval: { callId: string; draft: ContactDraft; state: 'pending' | 'sending' | 'sent' | 'failed' | 'denied' } | null
  eval:     { checks: readonly EvalCheck[]; verdict: 'verified' | 'failed' | 'ungrounded' } | null
  usage:    RunUsage | null                 // run-finish's usage, as carried
  totalMs:  number | null
  finishedAtMs: number | null               // run-finish's or run-error's atMs
  errorMessage: string | null
  dropped:  number                          // events the reducer could not place
  events:   readonly AgentEvent[]           // every event the reducer accepted, in order
}

StepState = { step: 1 | 2 | 3 | 4; startMs: number; finishMs: number | null
              finishReason: string | null
              usage: { inputTokens: number | null; outputTokens: number | null
                       cachedInputTokens: number | null } | null }   // step-finish's usage, as carried

CallState = {
  callId: string; tool: ToolName; step: number | null; seq: number; input: unknown   // step null: an MCP call
  status: 'open' | 'done' | 'error' | 'awaiting-approval' | 'sending' | 'denied'
  startMs: number                            // the tool-call's atMs
  endMs: number | null                       // the tool-result's or tool-error's atMs
  durationMs: number | null                  // as the result or error carried it
  summary: string | null; itemCount: number | null
  sourceIds: readonly string[]; message: string | null
}
```

- **The three status fields are spec 01 §1.2's stored statuses**: `status` is `RunStatusSchema`, a call's `status` is `CallStatusSchema` and `approval.state` is `ApprovalStatusSchema`. They are the reducer's, not the page's: what a card shows is derived from them in section 7, and a call's `awaiting-approval` is its card's `awaiting`.
- **Calls are keyed by `callId`.** A tool may be called twice in one run and several calls may run in one step, so a card's status is derived from all of its calls (section 7.4), never stored.
- **`events` holds only what the reducer accepted.** `text-delta` and `block` are the answer channel and never enter run state (rule 2); the answer accumulator keeps them with their `seq` (section 9.3), and the Trace tab interleaves the two lists by `seq` (spec 03 §7).
- **`initialState()`** has every field `null`, empty or zero and `status: 'idle'`. It takes no argument: unlike the graph state, run state needs no index of the config.

## 6. The reducer

`reduce(state: RunState, event: AgentEvent): RunState` in `src/lib/run/reducer.ts`. Pure: no clock, no randomness, no browser API. It **returns the same object by reference when an event changes nothing**, so a subscription does not re-render, and an untouched call or step keeps its own object (rule 2). An accepted event is appended to `events`.

The table is **total**: every event type has a row for its guard and a row for everything else. "Dropped" means `dropped += 1` and nothing else changes; "ignored" means the state is returned by reference and nothing is counted. "During the run" means `status` is `running`.

| Event | Guard | Effect |
|---|---|---|
| `run-start` | `runId` differs from the current one, or there is none | a fresh state from `initialState()`, then `runId`, `mode`, `source`, `prompt`, `queryId` set and `status: 'running'`. A `run-start` during a run, while awaiting approval or after one has finished is a restart: there is no resume (D-018) |
| `run-start` | the same `runId` | ignored |
| `gate-result` | during the run, `source: 'web'`, `gate` is `null` | `gate` set. A `refuse` changes nothing else: the run's next event is `run-finish` with zero steps |
| `gate-result` | otherwise (a second one, an MCP run, idle, finished) | dropped |
| `context-ready` | during the run, `gate.verdict` is `pass`, `context` is `null` | `context` set |
| `context-ready` | otherwise | dropped |
| `step-start` | during the run; for a web run `context` is set; `step` is 1 when `steps` is empty, else the last step's number plus one and the last step has finished | a new `StepState` appended |
| `step-start` | otherwise (out of order, repeated, before context, after a refusal, an MCP run, which has no steps) | dropped |
| `tool-call` | during the run; `callId` is new; for a web run the last step is open and `step` equals its number; for an MCP run `step` is `null` | `calls[callId]` with `status: 'open'`, `startMs: atMs`; `callId` appended to `callOrder` |
| `tool-call` | otherwise (duplicate `callId`, no open step, a step number that is not the open one, an MCP call with a step, idle) | dropped |
| `tool-result` | `calls[callId]` is `open`, or `sending` (after `run-finish`, below), and its `tool` matches | that call → `done` with `endMs`, `durationMs`, `summary`, `itemCount`, `sourceIds`; if it was `sending`, `approval.state` → `sent`, and `status` → `finished` if it was `awaiting-approval` |
| `tool-result` | the call is already `done`, `error` or `denied` | ignored: a repeated result is idempotent and cannot fire a second ticket |
| `tool-result` | unknown `callId`, a `tool` that does not match the call's, or a call `awaiting-approval` (the human has not decided) | dropped |
| `tool-error` | `calls[callId]` is `open` or `sending`, and its `tool` matches | that call → `error` with `endMs`, `durationMs`, `message`; if it was `sending`, `approval.state` → `failed`, and `status` → `finished` if it was `awaiting-approval`. During the run the run continues |
| `tool-error` | the call is already `error` or `denied` | ignored |
| `tool-error` | unknown `callId`, a `tool` that does not match the call's, or a call `done` or `awaiting-approval` | dropped |
| `step-finish` | the last step is open and `step` equals its number | that step's `finishMs`, `finishReason` and `usage` set |
| `step-finish` | otherwise | dropped |
| `approval-request` | during the run, `calls[callId]` is `open` and its tool is `draft_contact` | that call → `awaiting-approval`; `approval = { callId, draft, state: 'pending' }` |
| `approval-request` | otherwise | dropped |
| `approval-response` | the run is `awaiting-approval` (after `run-finish`), `calls[callId]` is `awaiting-approval`, `approved: true` | that call → `sending`; `approval.state` → `sending`. `status` is unchanged until the result arrives |
| `approval-response` | the same, `approved: false` | that call → `denied`; `approval.state` → `denied`; `status` → `finished`. **A denial leaves the run done, not awaiting approval** (the ruling on #66 and #90): nothing was sent and nothing failed |
| `approval-response` | otherwise, during the run or idle. That includes a call already `awaiting-approval` before `run-finish`: the human answers only after the run has finished (spec 03 §8.3), so `run-finish` never meets a call in flight | dropped |
| `text-delta`, `block` | any | ignored, by reference. The answer channel only (rule 2) |
| `eval-result` | during the run, `source: 'web'`, `eval` is `null` | `eval` set |
| `eval-result` | otherwise | dropped |
| `run-finish` | during the run, and some call is `awaiting-approval` | `status` → `awaiting-approval`; `usage`, `totalMs`, `finishedAtMs` set |
| `run-finish` | during the run, otherwise | `status` → `finished`; the same fields set. A call still `open` stays `open`: no result arrived, and the card says so (section 7.4) rather than marking it done |
| `run-finish` | idle | dropped |
| `run-error` | it carries a `runId` that differs from the current one, or there is none; in any status | **a run of its own** (D-049): a fresh state from `initialState()`, then `runId`, `status: 'error'`, `errorMessage` and `finishedAtMs` set and the event as the only one in `events`. `mode`, `source`, `prompt` and `queryId` stay `null`: no `run-start` said them. This is the loader's failure, when a query's trace cannot be loaded (spec 03 §2); like a `run-start`, it replaces a run in progress, a pending approval or a finished run |
| `run-error` | no `runId`, or the current one; idle or during the run | `status` → `error`; `errorMessage`, `finishedAtMs` set; every `open`, `awaiting-approval` or `sending` call → `error`, and a `pending` or `sending` approval → `failed`, because nothing will be sent. Idle is allowed so that a trace that fails to load under the state route surfaces as a `run-error` with no run behind it (spec 03 §9) |
| `run-error` | no `runId`, or the current one; after `run-finish` or `run-error` | ignored: a late arrival, as below |

**After `run-finish` or `run-error`** only the contact run's own sequence is accepted (D-018): `approval-response` for a call that is `awaiting-approval`, then `tool-result` or `tool-error` for that call once it is `sending`. A `run-start` is always accepted, because it is a restart, and so is a `run-error` that carries another `runId` (D-049). **Every other event after a finished run is ignored without being counted**: it is a late arrival, not a malformed run. That includes a second `APPROVE` while the send is in flight (spec 03 §8).

An event type the reducer does not know cannot reach it: every event is parsed by `AgentEventSchema` at the source, and a value that fails parsing is counted by the source (spec 03 §1), not here. `dropped` is shown in the Trace tab, so a malformed run is visible rather than silently partial.

## 7. Selectors

`src/lib/run/selectors.ts`. Pure functions of `RunState` (and, where named, of the config). **Derived, never stored** (D-028): nothing here is kept in the store, timed, or set by a component.

### 7.1 Loop phase

`loopPhase(state): 'plan' | 'call' | 'read' | 'answer' | null`, evaluated in this order:

1. The run is `idle` → `null`.
2. The run has finished (`finished`, `awaiting-approval` or `error`) → `null`; the step statuses below still say what was reached. This comes before rule 3 so that a call left `open` by `run-finish` (no result arrived) does not keep Call active after the run.
3. Some call is `open` → `call`. An MCP run, which has no steps, is only ever `call` (D-030).
4. No step has started → `null`. This covers the gate and context moments, a refused gate (which never starts a step) and an MCP run outside its call.
5. The last step has finished with `finishReason` `tool-calls` → `read`, until the next `step-start`.
6. The last step has finished with any other reason → `answer`, until `run-finish`.
7. The last step is open and has had no `tool-call`: step 1 → `plan`; a later step → `answer`. If that later step then calls a tool, rule 3 makes it `call`: the model decided to look again, and the loop shows it.
8. The last step is open and all its calls have results → `call` still, until its `step-finish`.

`loopSteps(state)` gives each of the four a status: `active` for the current phase; `done` for a phase reached earlier in this run; `idle` for one never reached. Reached is read from run state, not remembered: Plan once step 1 has started, Call once any tool was called, Read once a step finished on `tool-calls`, Answer once a step finished for any other reason. A later step that has not called a tool is Answer while it is open (rule 7), but it has answered nothing until it finishes without a call, so a later step that goes on to call a tool leaves Answer `idle` (D-039; v18's loop does the same, and spec 07 §4.2 has Answer run from the last step only). At the end of a run every reached phase is `done` and an unreached one stays `idle`: an MCP run ends with Call `done` and Plan, Read and Answer `idle`, because no model step ran (rule 4; section 13, item 12).

### 7.2 Step counter, meter and think line

- **The counter** (`data-part="round"`): `idle` before a step; `step N` while step N is the last started; after `run-finish`, `N steps` (`1 step`) from `usage.steps` as `run-finish` carries it. An MCP run shows `mcp call`.
- **The meter** (`data-part="meter"`): after `run-finish`, `<calls> calls · <totalMs>` (`1 call`), the duration formatted as v18's `fmtMs` does (`999 ms`, `2.1 s`); empty before. No "sample timings" wording (section 13).
- **The think line** (`data-part="think"`): the text the model wrote in the current step, read from the answer accumulator (section 9.3) by step; empty when it wrote none (D-028). The config's idle sentence before any run. After a `run-error`, that event's `message` (spec 07 §4.1, D-043), including the loader's `run-error` that has no run behind it. Never a canned phrase. The line shows the current step's text only while the run is `running`, and is empty once it finishes, as the answer board's agent card is (D-045). Like the answer line, it drops the citation markers of the run's sources (spec 03 §6, D-046). The selector is `thinkLine(state, idle, answer)`.

### 7.3 Gate card

`gateCard(state, askText, askUnknown)`, from `gate`, the run's `source` and the UI store's ask text and `askUnknown`, which the gate's island passes in (both default to empty and `false`; the run store never reads the UI store, rule 2). **The ask box's rows win whenever no run is in progress** — while the run is neither `running` nor `awaiting-approval`, so before any run and after one has finished or failed — and the unknown row comes first (D-047):

| State | `data-s` | Verdict slot |
|---|---|---|
| no run, ask box empty | `idle` | `armed` |
| no run in progress, a command that ran nothing | `listen` | `unknown · try /help` until the box changes (spec 03 §3.3) |
| no run in progress, the visitor is typing | `listen` | `N chars` from the UI store's ask text (UI state, not telemetry; spec 03 §3), or `command` when it starts with `/`, leading spaces aside, as the ask box reads one (`isCommandText`, spec 03 §3.2) |
| web run, before `gate-result` | `active` | `screening` |
| a web run that ended with no `gate-result` (a `run-error` first) | `idle` | `armed` |
| `gate-result` pass | `pass` | `pass · 4 checks` — the count is the length of the event's `checks` |
| `gate-result` refuse | `refuse` | `refused · <name of the first failing check>` |
| MCP run | `quiet` | `not used · mcp` |

Each check's `data-pass` is the event's own `pass` for that name. A check the event does not name keeps no `data-pass`. The checks light together when `gate-result` is applied; the scan line is choreography after it (section 10), not a check passing on a timer (section 13).

### 7.4 Tool cards

`toolCardStatus(state, tool, config)`, from that tool's calls only (and the config's `later` flags, rule 1):

1. `get_lab` while `config.tools` marks it `later` → `later`, always.
2. Any call `awaiting-approval` → `awaiting`; any `sending` → `sending`.
3. Any call `open` while the run is `running` → `active`. A live call wins over an earlier error, so a tool the model retries after an error shows as running while the retry runs (rule 7; D-039).
4. Any call `error`, or a call still `open` after the run finished (no result arrived) → `error`; the card's line says which, from `message` or the words `no result`. Once the retry settles, the earlier error shows again.
5. Any call `denied` and none of the above → `denied`.
6. Any call `done` → `done`.
7. No call: `quiet` while the run is `running`, `awaiting-approval` or finished; `idle` when no run has started.

**Quiet is what the run has not used yet**, derived from the calls so far; it is never decided in advance from the recorded run (section 13, item 9). A card leaves `quiet` on its first `tool-call`.

`toolCard(state, tool, config)` returns `{ s, line }`. `line` is `null` except for `error`, where it is the call's `message` or `no result`, and for `sending` and `denied`, where it is that word (D-042). A line takes the caption's place on screen and the caption stays in the card's accessible name; `null` keeps the card's server-rendered description.

### 7.5 Context cards

| Card | Status | Line |
|---|---|---|
| all seven | `idle` before `gate-result`, and after a refusal; `active` from a `pass` to `context-ready` while the run is `running`; `done` after it; `quiet` for an MCP run | the config's idle line unless named below |
| all seven, a web run that ended after a `pass` with no `context-ready` (a `run-error` first) | `idle`: nothing was assembled, and no card stays live after the run (as the gate card, section 7.3) | the config's idle line |
| `question` | as above | after `context-ready`: `<promptChars> / <promptMax> chars · no history` |
| `profile` | as above | the config's idle line, which says nothing about a cache, until a `step-finish` reports `usage.cachedInputTokens` above zero; from then on `cache hit · <tokens> tokens`, the sum over the steps that reported it, its digits grouped in en-US (`7,130`; D-042). The provider reports cached input only at a step's end, so `context-ready` carries no cache field; a `null` or zero says nothing (section 13, item 8) |
| `tools` | `active` while the loop phase is `plan`, else as above | after `context-ready`: `<toolCount> tools · JSON schemas` (D-042) |
| `limits` | `active` while a step is open, `done` after `run-finish` | `step <last step> / <maxSteps> · <maxOutputTokens> tokens out` |
| `format` | `active` while the loop phase is `answer`, `done` after `run-finish` | the config's line |

A refusal and an MCP run override the `active` and `done` of `tools`, `limits` and `format`: after a refused gate every card stays `idle`, because no context was assembled, and for an MCP run every card is `quiet`. The `limits` line is the config's caption until `context-ready` and the step line from then on.

### 7.6 Run state label and status line

The top bar's run state (`data-part="run-state"`):

| Run | `data-s` | Text |
|---|---|---|
| `idle` | `idle` | `ready` |
| `running` | `busy` | `working`; an MCP run `mcp call` |
| `awaiting-approval` | `busy` | `awaiting approval` |
| `finished`, web, `eval.verdict` `verified` | `done` | `answered` |
| `finished`, web, `failed` or `ungrounded` | `error` | `answered · failed checks` or `answered · ungrounded` |
| `finished`, gate refused | `done` | `refused` |
| `finished` after a denial | `done` | `not sent` |
| `finished` after a failed send (`approval.state` `failed`) | `error` | `not sent` |
| `finished`, MCP | `done` | `returned` |
| `error` | `error` | `error` |

The drawer's status line (`data-part="drawer-status"`) is the evaluator's verdict and never more (D-019):

- `eval.verdict` `verified`: `verified · <sources> sources · <calls> calls`.
- `failed`: `failed · <first failing check>: <its detail>`. `ungrounded`: `ungrounded · <detail of tool-use>`.
- Before `eval-result` in a web run: `working · step N`, or `working` before step 1. A refused gate: `refused · <first failing check>: <its detail>`. An MCP run: `mcp · <calls> calls`. `run-error`: `error · <message>`. Idle: the config's sentence, which the server renders; the selector returns `null` there and repeats nothing.
- **The word "grounded" appears only when the `grounding` check passed.** A status line may never claim a check the event did not report as passed.

### 7.7 Counters

- **Calls**: the length of `callOrder`. **Sources**: the number of distinct ids across every `done` call's `sourceIds`. **Step N / max**: the last step's number over `config.model.maxSteps`.
- The call number shown on a ticket and a timeline segment (`#n`) is the call's position in `callOrder`, starting at 1.

## 8. The run timeline: `lanes()`

`lanes(events: readonly AgentEvent[]): Timeline` in `src/lib/run/lanes.ts`, a pure function over `RunState.events`. It reads only `atMs` and event fields, so its axis is **measured run time** (D-028): a paced replay, a fast fixture or reduced motion changes no number on it.

```
Timeline = {
  rows:   readonly Row[]
  ticks:  readonly { atMs: number; type: AgentEvent['type']; seq: number }[]
  nowMs:  number          // the last event's atMs
  axisMs: number          // the right end of the axis
  live:   boolean         // a run has started and sent no run-finish or run-error yet; false for no events
  calls:  number
  totalMs: number | null  // run-finish's totalMs; null before it and after a run-error (D-044)
}
Row = { key: 'gate' | 'context' | 'agent' | `tools-${number}`; label: string; segments: readonly Segment[] }
Segment = { kind: 'gate' | 'context' | 'plan' | 'read' | 'compose' | 'tool' | 'hitl'
            startMs: number; endMs: number | null; label: string; callId: string | null
            error: boolean }   // closed by a tool-error (D-044)
```

**Rows, in order:**

1. **gate** — one segment from `run-start` to `gate-result`, labelled with the verdict (`gate` while it is open). Absent for an MCP run.
2. **context** — from `gate-result` to `context-ready`, labelled `context`. Absent for an MCP run and after a refusal.
3. **agent** — one segment per step boundary:
   - step 1: `plan`, from its `step-start` to its first `tool-call`, or to its `step-finish` when it called nothing;
   - step k ≥ 2: from step k−1's `step-finish` to step k's first `tool-call`, labelled `read`; when step k calls nothing, from step k−1's `step-finish` to step k's `step-finish`, labelled `compose` (open, as `compose`, while step k is open with no call yet).
   - while the run is live and the last step finished on `tool-calls`, an open `read` from that `step-finish`: the model is reading before step k starts. A finished run draws none, because no later step came (a run that stopped at `maxSteps`).
   Absent when no step started.
4. **tools** — one bar per `tool-call`, from its `atMs` to the `atMs` of its `tool-result` or `tool-error`, labelled `#n <tool>`, keyed `tools-1`, `tools-2`, … from 1. Bars are packed greedily: a call goes in the first lane whose last bar ended at or before its start, and a new lane opens otherwise; an open bar never ends. The first lane is labelled `tools`, the others are unlabelled. A `draft_contact` bar has kind `hitl` and ends at its `approval-request`: the draft is the tool's work, and the human's time deciding is not run time.
5. **events** — one tick per event it is given, at its `atMs`. The island passes the run store's events and the answer accumulator's `text-delta` and `block` events merged in `seq` order by `bySeq(run, answer)`, as the boards tick them (D-044); no segment reads the answer channel. `useLanes()` reads the accumulator itself, the current run's events only (#157, D-045).

**Axis.** While the run is live, `axisMs = max(1500, nowMs × 1.12)` (`liveAxisMs()`); once it is done, `max(1000, totalMs ?? nowMs)` (v18's constants, which are layout values, not timings). In the model `nowMs` is the last released event's `atMs`, never the wall clock. The axis shows `0 ms`, `axisMs / 2` and `axisMs`.

**Stage time** (D-053 item 2, D-056). `lanes()` stays pure and its model is unchanged; the island draws it at a display time. Between two released events a paced replay runs a **stage clock** that moves linearly from the last released event's `atMs` toward the next one's over the pacer's wait for it (section 10.1), and never past it: `atStage(timeline, ms)` (`src/lib/run/timeline.ts`) sets `nowMs` to that time and `axisMs` to `liveAxisMs()` of it, so the open segments grow to it, the now line and the axis move, and the meta line counts (`running · 1.4 s`). It never moves the timeline back: a time at or before the last released event, a stale clock (from before that event or from an earlier run) or a finished run draws the model as it is (`displayMs()`, `src/lib/replay/stage.ts`). Live, the clock is the real elapsed time added to the last released event's `atMs`, never past the `atMs` of an event received and not yet released (`follow`; the live adapter, S-1, schedules it). The clock lives in the stage (`src/lib/replay/stage-store.ts`), which is neither the run store nor the UI store and never reaches the reducer (rule 2). There is no clock under reduced motion, in a fixture state (the state route plays through its own instant player and never tells the stage) or after the run: the timeline is then drawn at the last released event's `atMs`.

**Events after `run-finish`** (the contact run's approval and send) are not on the timeline: the axis ends at `run-finish`, or at `run-error`, the first terminal event. They are in the Trace tab.

**What it shows:**

| | While live | Done |
|---|---|---|
| open segments | drawn to `nowMs` or the stage time, `data-open`, in their signal colour | an open bar (no result) drawn to the end with `data-error`, named `· no result` |
| a bar closed by `tool-error` | its dim colour, `data-error` (hitl) | the same, named `· error` |
| finished segments | their dim colour | their dim colour |
| the last tick | `data-open` | plain |
| the now line | at `nowMs`, or the stage time | hidden |
| meta (`data-part="run-meta"`) | `running · <nowMs or the stage time>` | `<calls> calls · <totalMs>` (`1 call` for one; `nowMs` after a `run-error`) |

**Rendering.** `RunTimeline` renders rows as a CSS grid; a segment's `left` and `width` are percentages of `axisMs`, so the timeline needs no measuring. A segment is exactly as wide as its duration: its padding never widens a bar past it (D-044), and v19's 3 px floor is the one exception. A label that does not fit is clipped by CSS (`text-overflow: ellipsis`); each segment carries its full text, duration and offsets in `title` and in its accessible name (`role="img"`), for example `#1 get_roles · 380 ms (t 2400–2780 ms)`. The ticks, grid lines, now line and axis are `aria-hidden`. The lanes are a `<figure>` whose caption is the meta line (its `aria-label`, written from the same `view.meta` in the same render, so the two cannot differ); the ordered, accessible account of the run is the Trace tab (spec 03 §7). A refused run shows the gate row alone.

**Focus where the lanes scroll** (#177, D-061). The rows are a fixed height in CSS, so a run with more rows than its card holds scrolls the lanes down inside it (`overflow-y: auto`; never sideways, `overflow-x` is hidden): the running, answer and trace boards do at 820 and 390, and at 1440 the same runs fit. While they scroll, and only then, the figure is a tab stop (`tabindex="0"`) with the page's focus ring, and `ArrowUp`, `ArrowDown`, `Home` and `End` scroll it; its role stays `figure` and its name the meta line, with no second role or label (the section already carries the timeline's title). The island decides it: `scrollsByKeyboard()` (`src/lib/ui/scroll-region.ts`) reads the figure's box, true when an axis whose overflow is `auto` or `scroll` holds more than one pixel beyond it, measured after every render that changes the number of rows (a run starting, a tool lane opening) and whenever the figure's box resizes (a viewport change, a breakpoint, the short-screen row height). Lanes that hold focus keep the stop until focus leaves them (`blur`), so a resize that stops them scrolling never drops focus to the body; once focus has left, the stop goes with the scrolling. It is UI state about the drawn box, never a field of the run (rule 2), and it shows no telemetry. The server renders no tab stop: with no run the lanes hold the empty sentence and never scroll, at any viewport, so the page without JavaScript has none (rule 9). The sentence sits in one row as tall as four run rows where the box has the room and as tall as the box where it has not (`grid-template-rows: minmax(auto, …)`); the box is at least 59 px on a desktop (the card's 132 px floor) and the sentence at most two lines, 56 px, so it always fits. As a guard, the island never makes the empty drawing a tab stop, whatever the box measures.

**Reduced motion** keeps every real timing: the timeline is the same model, drawn at each released event with no stage clock between them; only the transitions of segments growing are removed.

## 9. The stores

Zustand 5: `createStore` from `zustand/vanilla` for each store, `useStore` from `zustand` and `useShallow` from `zustand/react/shallow` in the hooks (read from the Zustand 5 documentation on 2026-11-28, as the old spec 02 recorded; re-read in Context7 for `zustand@5.0.14` on 2026-12-03 by U-3). Each store is created once per page in a provider, so nothing is shared across navigations.

### 9.1 The run store

`src/lib/run/store.ts`. Holds `RunState` and exports exactly one mutator (rule 2):

```
apply(event: AgentEvent): void   // reduces; sets nothing when reduce returns the same state
```

`apply` is called only by the pacer's output (section 10), and also hands `text-delta` and `block` to the answer accumulator. The store is made by `createRunStore({ onAnswer })`, which lives in `src/lib/run/run-store.ts` (no client directive, so `/e2e/states` can play a fixture through `apply` on the server; D-043) and is re-exported from `store.ts`: `onAnswer(event, run)` receives each `text-delta` and `block` with the run state as it stood when the event arrived, and nothing else does; the provider feeds it to the accumulator of §9.3 (D-045). `RunStoreProvider` takes the config's `model`, `tools` and `contextCards` (`RunConfig`, the slice the selectors read) from the server-rendered page and creates the store once. Hooks, each on the narrowest slice:

| Hook | Returns | Used by |
|---|---|---|
| `useRunStatus()` | `RunState['status']` | `RunAttributes`, spec 03's ask box and chips |
| `useRunMode()` | `'replay' \| 'live' \| null` | **`ReplayBadge` only** (rule 4) |
| `useRunStateLabel()` | `{ s, text }` (section 7.6) | the top bar |
| `useGate(askText, askUnknown)` | the gate card's row of section 7.3; `GateState` passes the UI store's ask text and `askUnknown` | `GateState` |
| `useLoop()`, `useStepCounter()`, `useMeter()` | sections 7.1 and 7.2 | `LoopState` |
| `useContextCard(key)` | `{ s, line }` | one context card |
| `useToolCard(tool)` | `{ s, line }` | one tool card |
| `useLanes(answer = [])` | `Timeline` | `RunTimeline` |
| `useDrawerStatus()` | section 7.6 | the drawer's status line |
| `useApproval()` | `RunState['approval']` | the contact card (spec 03 §8) |
| `useMcpCall()` | `mcpCall(state)`: the current run's first `CallState` when its `source` is `'mcp'`, else null | `McpReplay` (spec 05 §6, D-052) |
| `useEvents()`, `useDropped()` | the log and the count | `TracePane` |
| `useTraceEvents()` | the run's accepted events and the answer accumulator's `text-delta` and `block` of the same run, by `seq` (`bySeq`) | `TracePane` |
| `useAnnouncements(words)` | `runAnnouncements()` over the accepted events (spec 03 §7.2) | `LiveRegion` |
| `useTicketEvents(listener)` | not a selector: a subscription to the run store that calls `listener(accepted, next, restarted)` synchronously with the events each change appended (`acceptedSince()`, `src/lib/run/wires.ts`), or the whole new log after a `run-start` (D-055) | `Wires` |
| `useApply()` | `apply` | the run player and the contact flow |

A hook that builds an object compares it with `useShallow`, so every object a hook builds is flat, its fields strings, numbers or references taken from run state (`useLoop()` returns `{ phase, plan, call, read, answer }`); a nested fresh object would never compare equal. `useLanes()` selects `events`, merges the answer events it is given, and builds the timeline in the hook body, so it re-runs once per accepted event; the React Compiler memoises it, and no `useMemo` is written by hand.

### 9.2 The UI store

`src/lib/ui/store.ts`. What is not telemetry: `drawerOpen`, `tab`, `askText`, `askUnknown` (a command that ran nothing, spec 03 §3.3), `bootSeen`, `traceView` (`events` or `json`), and two requests the ask box's commands make: `bootRequest`, a number `requestBoot()` increments (the top bar's mark calls it too), which the boot overlay replays on (section 12) and which is the one seam between the boot and the slash commands (D-048), and `drawerRequest` (`{ n, tab, anchor }`), which `requestDrawer(tab, anchor)` sets and the drawer's island opens as the visitor's own open (spec 03 §3.3, D-047). A third, `announcement` (`{ n, text }` or `null`), is what `announce(text)` sets: a sentence for the live region that no run produced (the ask box's live-off hint, and `Copied` after the MCP tab's Copy), which the region adds once per `n` and clears when a run starts (spec 03 §7.2, D-051). A fourth, `answerArrival` (`{ n, runId }` or `null`), is what `arriveAnswer(runId)` sets: the wires' island raises it once per run when the answer ticket lands at the drawer, or at the run's first card where no ticket flies, and the drawer's island opens on it, in the same task, when `runId` is still the run store's (section 11.2, spec 07 §4.1; review of batch b-11, finding 1). A fifth, `contactCarry` (the three form fields or `null`), is the draft card's form carried into the next contact run by `Start again`, taken once by the card that starts from it (spec 03 §8.3, D-057). `RunPlayer` writes it at every start: the carry with the replay `Start again` makes, `null` with any other start and when that replay's load fails, so it never reaches a draft card of another run (#190). Components write it directly. **It never holds or shows telemetry**: no count, status or timing of a run is in it, and a component that shows one reads the run store (rule 2). The gate's `N chars` while typing is the one place the UI store's text reaches a run card, and it is shown only while no run is in progress (section 7.3).

### 9.3 The answer accumulator

`src/lib/run/answer.ts`. Holds the answer channel of the current run: the text from `text-delta`, keyed by the step that was open when it arrived, the cards from `block` events, each with its `seq`, and every such event in arrival order (for the Trace tab and the timeline's ticks). It never sees a `run-start`: a `text-delta` or `block` of another `runId` than the one it holds clears it first, and every reader passes the current `runId`, so a new run reads empty until its own answer arrives (D-045). The Answer tab, the think line and the timeline read it; the run store does not. The provider owns one per page, next to the run store.

## 10. The pacer

`src/lib/replay/pacer.ts`. It sits between every event source — the replay player, the scripted contact sequence, the live adapter (spec 03 §1) — and `apply`. **It changes when an event is shown, never what is shown** (rule 3): every `atMs`, duration and count on screen is the recorded or measured one.

### 10.1 The rule

```
wait before event n = max( cost(event n−1), min(atMs[n] − atMs[n−1], gapCapMs), hold(event n−1) ) / speed
```

- The first event waits nothing. `gapCapMs` is 1600 (D-053 item 3; it was 1200, D-005), so the cost and the hold are minimums and the recorded pause a maximum: a run never goes faster than it reads, and never slower than it was recorded, beyond the cap.
- `cost` is a property of the event just applied: the choreography it starts must finish before the next event lands.
- `hold` (`HOLDS`) is the least time an event stays on stage where the model's work could be too quick to see: `run-start` 600, `step-start` 1000, `eval-result` 400; every other event holds nothing (D-053 item 3). It sits in the cost table next to `first` and `later`.
- Under reduced motion every cost and every hold is 0, so a wait is the capped recorded gap alone.
- Each wait the pacer decides between two events is reported to `onSchedule({ fromMs, toMs, waitMs })` as it decides it: the last event's `atMs`, the next one's and the wait. The page's player passes the stage's `schedule`, which runs the stage clock of section 8 over it (D-056). The pacer stays the one place a wait is decided; nothing re-derives one.
- An event the reducer drops still takes its cost; the pacer is upstream of the reducer and does not know.
- `speed` divides the whole wait. Cancel aborts the pending release and emits nothing more (spec 03 §2).
- The live adapter's events pass through the same pacer, so a live run reads like a recorded one with no second implementation; a live event that arrives later than its cost is released at once.

### 10.2 Costs

Every cost is a sum of motion tokens, written once as the exported constant `COSTS`, so retuning a token retunes the pacing. Spec 07 owns the tokens and their values; the values in the table are v18's, quoted so the run length can be checked, and the tokens they name are the ones spec 07 is asked to define.

| Event just applied | Waits for | Cost | v18 |
|---|---|---|---|
| `run-start` | the board dimming | `dim` | 400 ms |
| `gate-result` | the scan line, then the question ticket to the agent | `gate-scan + ticket-short` | 900 + 650 ms |
| `context-ready` | one dot per context wire, staggered | `ticket-short + 6 × stagger` | 650 + 6 × 90 ms |
| `step-start` | the loop step's status change | `status` | 300 ms |
| `tool-call` | the call ticket reaching the tool card | `ticket-call` | 950 ms |
| `tool-result` | the result ticket back to the agent | `ticket-result` | 850 ms |
| `tool-error` | the card's status change | `status` | 300 ms |
| `step-finish` | the loop step's status change | `status` | 300 ms |
| `approval-request` | the contact card's status change | `status` | 300 ms |
| `approval-response` | the status change, then, approved, the call ticket to the `draft_contact` card (section 11.2) | `status + ticket-call`, the ticket on the `tool` wire | 300 + 950 ms |
| `text-delta` | nothing: the text is written into the pane as it comes | 0 | — |
| `block` | the first: the answer ticket to the drawer, then the card landing; each later one: one stagger | first `ticket-answer + card-land`, later `stagger` | 800 + 420 ms; 90 ms |
| `eval-result` | the status line's change | `status` | 300 ms |
| `run-finish` | the drawer opening | `drawer` | 520 ms |
| `run-error` | the status change | `status` | 300 ms |

- The context count `6` is the number of context wires less one, read from the config's context cards (seven in v18), not typed.
- **The table is chosen when a run starts, from the width and the motion preference:** a ticket cost whose wire is not drawn at that width (the context wires on a tablet, every wire on a phone, section 3) is replaced by `hold` (420 ms in v18, the wait v18 uses when a wire is not drawn); under reduced motion every cost is 0 and a run takes its recorded time with capped gaps. A change of width during a run does not change its table.
- A `text-delta` storm is not coalesced: the Trace tab shows each one.
- `approval-response` and the contact call's result are the browser's own events after `run-finish` and do not pass through the pacer (spec 03 §1). The approval module reads `approval-response`'s cost from the page's table and applies the result no sooner than that after the decision, so the result ticket never leaves before the call ticket has landed; a denial holds nothing (D-057).

## 11. Wires, tickets and the heartbeat

`src/components/board/Wires.tsx`, one client island. All of it is decoration: `aria-hidden`, not in the tab order, and absent on phones and under reduced motion (except the static wires, which reduced motion keeps). The timeline and the Trace tab carry the same information as text (D-027).

### 11.1 Wires

- **Measured after hydration.** The island reads the rendered boxes of the cards (`getBoundingClientRect`, relative to the board) and writes one `<path>` per wire into the SVG. It re-measures on a `ResizeObserver` on the board and when fonts finish loading. There is no layout module: the cards are where CSS put them, and the wires follow.
- **The wire set**, each with a key: `ctx-<key>` from each context card's right edge to the agent's left edge, spread down it (desktop only); `guard` from the gate's bottom centre to the agent's top centre; `tool-<tool>` from the agent's right edge to each tool card's left edge; `answer` from the timeline's bottom centre to the top of the closed drawer. v18's paths are horizontal cubic curves whose control points sit half the horizontal distance out, at least 24 px; the vertical wires are straight.
- **Drawing in.** When the board assembles (section 12), each wire draws in by `stroke-dashoffset` over `wire-draw`, one `wire-stagger` apart (v18: 900 ms, 40 ms), in the order of the wire set above, with `ease-standard`. While the boot covers the board and while it assembles (`html[data-boot]`), the wires and tickets are hidden; the island starts the draw-in when `data-boot` goes from `assemble` to absent. A load without the boot (the key set, the state route) shows the wires at once. Under reduced motion the wires are simply there.
- Every path has `pathLength="1"`, so a dash offset of 1 is a whole wire at any length. The geometry is pure (`wirePaths()`, `src/lib/run/wires.ts`); the island only measures and writes (D-055).

### 11.2 Tickets

A ticket is a dot and, where it has one, a label travelling one wire. It is a `<div data-part="ticket">` in the ticket layer with `offset-path: path("<the wire's d>")`, animated by **one Web Animations API animation of `offset-distance`** from `0%` to `100%` (or back), with the ticket's duration token and `easing.packet` (D-010, rule 8). `offset-path: path()` takes its lengths in pixels and cannot be built from a `var()`, so the path string is written onto the element when the ticket starts. The wire behind it lights to its signal colour for the flight and keeps a faint trail that fades over `trail-fade` (v18: 600 ms).

| Event applied | Ticket | Wire, direction | Label | Duration |
|---|---|---|---|---|
| `gate-result` pass | `question` | `guard`, down | the prompt from `run-start`, truncated by CSS | `ticket-short` |
| `context-ready` | one dot per wire, no label, staggered | each `ctx-<key>`, in | — | `ticket-short` |
| `tool-call` | `#n CALL` | `tool-<tool>`, out | the tool name; second line the input as compact JSON, truncated by CSS | `ticket-call` |
| `tool-result` | `#n RESULT` | `tool-<tool>`, back | the result's `summary` | `ticket-result` |
| `approval-response` approved | `#n CALL`, after `after-status` | `tool-draft_contact`, out | the tool name, no second line | `ticket-call` |
| the first `block` | `answer` | `answer`, down | the word `answer` | `ticket-answer` |
| anything else | none | | | |

- The colour is the wire's signal: the gate's evaluator green, context cyan, tools violet, `draft_contact` rose, the answer agent amber (spec 07). Signal colours mark these live states only (rule 7).
- An MCP run sends its `tool-call` and `tool-result` tickets and nothing else.
- The words `question`, `answer`, `CALL` and `RESULT` are the config's `ui.tickets` (spec 01); every other value on a label is a field of an event (rule 3). The table is `ticketsFor()` and `answerTicket()` in `src/lib/run/wires.ts`. The `question` ticket leaves `after-gate-scan` after its event; the context dots one `stagger` apart (D-055).
- **One ticket per accepted event.** `useTicketEvents(listener)` subscribes to the run store and calls the island synchronously with the events each change appended to the log, so events the instant pacer applies in one task are each seen (D-055). An event the reducer ignored or dropped leaves the log unchanged and starts none, so a repeated result cannot fire a second flight. Concurrent labelled tickets stack upward one lane each so their labels do not overlap (v18: 44 px per lane, `value-ticket-lane`).
- **The dot is its own element** (`data-dot`). `offset-path` makes each ticket a stacking context, so a dot inside a later ticket would paint over an earlier ticket's label; a labelled ticket's dot is a second element on the same path and timing, in a layer under every label. Unlabelled tickets (the context dots, the heartbeat) carry their dot inside (D-055).
- **The answer reaches the drawer when its ticket lands.** The `answer` ticket flies to the closed drawer; when it lands (or is interrupted), the island raises the UI store's `answerArrival` (section 9.2), on which the drawer opens on the Answer tab, so the drawer never covers the ticket (spec 07 §4.1, the first `block`; review of batch b-11, finding 1). Where no ticket flies (a phone, reduced motion, an `answer` wire not measured, the state route's own fixture) it is raised at the first card, as the drawer opened before.
- **The lit wire** is a second path over the wire with `stroke-dasharray: 1`, filled by `stroke-dashoffset` from 1 to 0 (from −1 for a returning ticket) on the ticket's duration, easing and delay; when the ticket arrives the lit wire fades to `opacity-trail` over `trail-fade` and stays there as the trail.
- A `run-start` (and a `run-error`) ends every ticket and fades every lit wire and trail out over `fast`; on a phone or under reduced motion they are removed at once.
- **The state route** (spec 03 §9.2) plays its fixture through the instant player, so every ticket starts at once: a call still open at the pause is held part-way, at 72 %, 50 % and 30 % of its wire in the order of the open calls (v18's running board), its `currentTime` found from `easing.packet`; a result ends its call's held ticket; every other ticket is shown as its trail. This is the route's own fixture only: a run the visitor starts afterwards, which the page's player begins on the stage (the stage's `runs`, section 8, D-056), flies its tickets as on `/` (review of batch b-11, finding 3).

### 11.3 Heartbeat

While the run is `idle`, the page is visible, the boot is over and the width is desktop, one unlabelled dot (`data-ticket="heartbeat"`) travels one context wire chosen at random every `heartbeat-interval`, over `heartbeat` with `easing.packet`, at `opacity-heartbeat`, with a segment of light 18 % of the wire long travelling with it (v18: every 3400 ms, over 1700 ms). It does not run in the state route. It writes nothing to any store and claims nothing (rule 3). It stops when a run starts and never starts under reduced motion; the island checks the media query itself so no timer runs.

## 12. The boot sequence and the board's assembly

`src/components/shell/BootOverlay.tsx`, with its lines, timing and head script in `src/lib/boot.ts` (D-048).

- **Once per tab.** `sessionStorage` holds one key, `ag-boot`, read and written inside a `try`; a browser that refuses storage plays the sequence every time, which is cosmetic and not an error. The key is set when the sequence ends or is skipped. A client-side navigation into `/` (the back link of `/resume`, spec 05 §3) runs no head script, so it plays no boot and leaves the key unset; the boot then plays on the tab's next document load of `/` (D-048's known limits; measured by the review of batch b-21, correctness 2).
- **Off under reduced motion**, and never in a fixture state other than `boot` (spec 03 §9). The board is then simply there.
- **No flash and no JavaScript dependency.** The server renders the board visible and the overlay `hidden` and empty. A small inline script in the document head (`bootScript`, rendered by `src/components/shell/BootScript.tsx` as the `<script>` element's string child, never with `dangerouslySetInnerHTML`, rule 17), before first paint and only on `/`, sets `data-boot` on `<html>` when the key is unset and reduced motion is not requested; CSS (`src/components/shell/boot.css`) then shows the overlay's canvas and holds the board's regions at their pre-assembly state. Without JavaScript the script does not run and the page is complete (section 4.3). `<html>` carries `suppressHydrationWarning`, because the attribute is the script's. The island moves the attribute through `play`, then `assemble`, then removes it. If the island unmounts before the sequence ends (a remount of its subtree, an error boundary) — at any time from the first frame until the assembly's last timer removes the attribute, including the stretch after the overlay has faded out while the board still assembles — its cleanup leaves the page as the end of the sequence would: the attribute removed, the key set and the boot marked seen, but no welcome, which follows a whole assembly only; the held frame (`hold`) stays. React's development Strict Mode, which mounts, cleans up and mounts the island again, still plays the boot once from the start, and its synthetic cleanup leaves the key unset: a cut during the lines sets the key a microtask later, and a mount of the same island in the same pass cancels that, so the key is set only when the boot ends or at a real cut (#192, review of batch b-16, finding 5; the sequence is `src/components/shell/boot-sequence.ts`, tested in `tests/unit/boot-sequence.test.ts`). If the island has not taken over by the time the whole sequence would have ended (its bundle never arrived), the script removes the attribute itself, so the board is never left covered (D-048).
- **Skippable.** Any key, click or tap ends it at once: the overlay fades over `boot-fade` and the board assembles. The overlay is `aria-hidden` and takes no focus, so a screen reader user meets the page, and a keyboard user's first key both skips it and does its own work: the listener never calls `preventDefault` (D-048 settles spec 03 §3.4's wording to this). The click or key that asked for a replay is older than the replay and never skips it; the first boot, which the head script started before the first paint, takes any key or click since the page began, including one pressed before the island hydrated that made React hydrate inside its own dispatch, so that the island mounted after it (#217). A key that reaches the page before any listener exists, and does not make React hydrate, is lost: it neither skips the boot nor does its own work (#229, open).
- **The lines.** One line every `boot-line` (v18: 230 ms) after `boot-lead`, each fading in over `fast` with its value `boot-result` later, a progress bar by `scaleX` over `boot-bar`, then the fade `boot-hold` after the last line. **Every line states only a true thing known at build time**, from the config, the registry and `src/lib/version.ts`, with a value that is a count or a name — never `ok`, `ready`, `armed`, `signed`, `tagged` or `listening`, because nothing is checked while it plays (section 13). Counts are grouped as en-US numbers.

  | Line | Value | Value's colour (D-054) |
  |---|---|---|
  | `identity` | `config.identity.uri` | agent |
  | `content` | `<n> items · <s> sample` from the registry | context |
  | `tools` | `<n>` from the config, then the tool names on two lines | tool (the names stay muted) |
  | `input gate` | `<n> checks` from the config | eval |
  | `mcp /api/mcp` | `<n> tools exposed`: the registry's `mcpTools` | tool |
  | `model` | the configured model id | agent |
  | `limits` | `<promptMax> chars · <maxSteps> steps · <maxOutputTokens> tokens` | agent |
  | `release` | the release tag from `src/lib/version.ts`, or `untagged` (D-035, D-048) | `text-primary` |

  **Colours** (D-054). Each value takes the signal colour of the board part its line names, as the table says: `BootLine.signal` in `src/lib/boot.ts`, written as `data-k` on the value and coloured by `boot.css` from the signal tokens. The labels, the dots and the two lines of tool names stay muted. The colour previews the part that lights a moment later when the board assembles; it stands for no result, and no line says one (section 13.6). The mark (`.boot__id .mark`) is the agent's amber while the boot plays, in the held frame and under reduced motion alike. The boot boards draw the values in `text-primary`; the difference is a typed waiver in `design/manifest.ts` until the canvas is re-pinned.

- **The held frame.** The state route's `boot` (spec 03 §9.2) is the head script's `data-boot="hold"`: the first six lines, the bar at 75% (v18's frame, not a moment of the sequence), no timer, no animation and no blinking mark, not skippable and never setting the key.
- **Assembly.** When the overlay starts to fade, the board's nineteen assembling elements (the context column's head and seven cards, the ask box, the gate, the agent card and the timeline, the tool column's head and six cards) fade and slide in, one `assemble-stagger` apart in that order, each over `assemble` (v18: 55 ms, 520 ms); then the wires draw in (section 11.1). After assembly, on desktop and tablet (768 px and wider), the drawer opens on the Answer tab's welcome pane (spec 03 §5.2), unless it is already open or a run has started. The welcome follows an assembly only: a reload with the key set, reduced motion and the state route show the idle page with the drawer closed, as the idle boards draw it (D-048).
- **Replay.** The top bar's mark and `/replay` (spec 03 §3.3) call `requestBoot()`; the overlay plays the sequence again, ignoring the key and closing the drawer, but not while a sequence is showing and not while a run is in progress (`running`, or `awaiting-approval`). A replay that starts first stops a live question still waiting for the server, through `RunPlayer`'s `useStopLive()`, so its run never plays over the boot (D-077 item 3; finding 2 of the review of batch b-25). Under reduced motion it shows the overlay with every line already present and no animation, dismissed by any key or click, and the board is not touched: an open drawer stays open (the review of batch b-9, finding 3).

## 13. What v18 does that the app does not copy

v18 is the design reference for layout, type, colour and motion. Its behaviour was driven by timers and canned strings, and where that breaks a rule the app does not copy it. Each item is a ruling; later specs and reviews cite it by number (for example "spec 02 §13.5").

1. **The skill-match card** ("6 of 7 the role asks for", with a gap the content does not hold) is invented. Answer cards come only from tool results through the card registry (D-003, spec 01).
2. **The fit answer's prose is hard-coded.** The answer line is the model's text, or the recorded text of a recorded run.
3. **The gate ticks its checks on a timer.** The checks change only on `gate-result`, all at once, each from its own `pass`; the scan line is choreography after the event (section 7.3).
4. **The think and reread lines are canned.** The think line shows only text the model wrote in that step, and is empty otherwise (D-028). In a paced run it is typed out at one character every `type-char`, continuing when the text extends, and only ever shows a beginning of that text; the whole text is its accessible text at once, and under reduced motion and in fixture states it shows whole (D-053 item 4).
5. **"Grounded" is shown whenever there are sources.** The status line follows `eval-result`; "grounded" appears only when the grounding check passed (section 7.6, D-019).
6. **The boot claims `signed`, `tagged`, `listening`, `armed` and `ready`** with nothing checked. The lines state counts and names known at build time (section 12).
7. **The MCP reply's JSON-RPC id 7 is hard-coded.** The MCP tab plays a recorded MCP trace (spec 03 §5.4, spec 05).
8. **"Cache hit" is shown without a provider signal.** The profile card shows a cache hit only once a `step-finish` has reported `usage.cachedInputTokens` above zero, and otherwise says nothing about a cache (section 7.5).
9. **Unused tools are dimmed at the start of a run**, which requires knowing the run in advance. A card is quiet only until its first call (section 7.4).
10. **Its timings measure animation**, and it labels them "sample timings". Every timing is a recorded `atMs` or `durationMs` (rule 3); the label is gone. Between two released events the timeline's stage clock shows a time between them, never past the next (D-053 item 2, section 8): when a value is shown is presentation, what it is stays measured.
11. **The REPLAY badge is hidden on phones.** It is visible at every width (rule 4).
12. **An MCP run animates Plan, Read and Answer** although no model step ran. An MCP run shows Call only, the gate `not used · mcp` and the context cards quiet (D-030).
13. **Signal colours are used statically**: the amber brand mark and skill gaps, green "expert" levels and boot results, cyan JSON keys and "cache hit", violet card ids. Static text uses the text tokens; signal colours mark live states only (rule 7). The one exception is the boot overlay (D-054): its values take the signal of the board part each line names and its mark is amber, a preview of the board coming up and never a verdict; green `ok` results are still not copied (section 12).
14. **A radial-gradient dot grid and large drop shadows.** No gradients and no glow blurs (rule 7); whether a dot grid without a gradient exists, and which shadows, is spec 07's.
15. **Tickets move on `requestAnimationFrame` with a hand-written cubic**, and the canvas tokens disagree with the page (650 against 950 ms). Tickets are the Web Animations API on `offset-path` with token durations and easings (section 11.2, rule 8).
16. **Contact has no Deny, "awaiting approval" never clears, and there is no approval event.** Spec 03 §8.
17. **The tablist has no panels, no `aria-controls` and no arrow keys; nothing manages focus on the answer or the approval.** Spec 03 §5 and §8.
18. **The tool contract appears on mouse hover only.** It also appears on focus (section 1).
19. **`/` focuses the ask box and swallows the slash.** Spec 03 §3.
20. **A typed question plays "the closest recorded run".** With live mode off the ask box takes slash commands only (D-031).
21. **Event payloads are display strings.** Events are typed objects (spec 01); display strings are built from their fields.
22. **The board is invisible until script assembles it.** The server renders it visible; only the boot's inline gate hides it, and only when script runs (section 12).
23. **The gate lists three checks.** The app lists the four the gate runs, `length` included (D-030, rule 24); at narrow container widths they hide as section 3.4 says.
24. **The phone drawer is kept as v18 has it**: in the page flow at the end of the column, full width, always expanded, with no toggle and no focus trap; its tabs still work (spec 03 §5.1).

Three more, found by U-2 against the v19 idle boards and settled by D-040; the first two are typed waivers in `design/manifest.ts`, and the first ends when `get_lab` is built (#152):

25. **The Tool list card says `6 tools`.** The model is given five while `get_lab` is `later`, and the card shows the config's count (rule 3): `5 tools · JSON schemas`.
26. **The ask input inherits a 22 px line height.** The input uses the pinned `type-input` style, 17/24; its 60 px height fixes the box, so nothing moves.
27. **The phone board's placeholder is shorter** (`Ask, or type / for commands`). A static page has one placeholder at every width, the config's; swapping it on a phone would be `AskBox`'s (spec 03 §3), and nothing asks for that yet.

## 14. How this is verified

| Claim | How |
|---|---|
| Every region is complete in the HTML with JavaScript off | `tests/e2e/no-js.spec.ts` (spec 00 rule 9's name) with `javaScriptEnabled: false` at 1440, 820 and 390: every region of section 1 by its `data-region`, each card with its config text and idle `data-s`, the four drawer panels visible, the ask box's `/resume` link, no boot overlay. U-2's "done when" |
| The attributes are the ones section 2 lists | `tests/e2e/attributes.spec.ts`: each attribute exists with a value from its list, at idle and in the `running` and `answer` states |
| The layout follows the breakpoints in CSS alone | `tests/e2e/page.spec.ts` at 1440, 1024, 1023, 820, 768, 767 and 390: the grid areas, the board not scrolling at desktop widths (short screens at 1440 × 800 included), a short tablet (820 × 700 and 900 × 700) scrolling the page until its last context card is clear of the drawer's bar while the board itself never scrolls, nothing laid under the closed drawer, no sideways scroll at any width from 360 to 1920 |
| The gate's container queries | the same suite resizes the gate's container across 520 and 380 px and asserts which parts are visible, and that the checks stay in the accessibility tree |
| Every row of the reducer's table | `tests/unit/reducer.test.ts`, one case per row, named by event and guard; a totality sweep applying every event type in every status; `reduce(s, textDelta) === s` and the same for `block`; a repeated `tool-result` returns the state by reference; two calls to one tool with the first result arriving after the second call both land and nothing is dropped. U-3's "done when" |
| The contact sequence after `run-finish` | the same suite: approve then `tool-result` → `finished`, approval `sent`; approve then `tool-error` → `finished`, approval `failed`; deny → `finished`, call `denied`, never `awaiting-approval`; any other event after `run-finish` is ignored and `dropped` stays the same; a `run-error` with another `runId` after a finished run is a fresh run in `error`, and one with the current `runId` is ignored (D-049) |
| The selectors are derived from events alone | `tests/unit/selectors.test.ts` over every fixture of spec 03 §9: the loop phase after each event index, with rules 1 to 8 of section 7.1 each covered; an MCP run ends with Call alone `done`; a refused gate never starts the loop; tool cards are `quiet` until their first call; the status line says "grounded" only when grounding passed |
| `lanes()` follows the recorded offsets | `tests/unit/lanes.test.ts`: each segment's start and end equal the fixture's `atMs` values; three concurrent calls pack into three lanes and a later call reuses the first free one; a `draft_contact` bar ends at its `approval-request`; events after `run-finish` are absent; the axis formulas; the output is identical whether the trace was replayed at 1×, with the pacer off or under reduced motion; `bySeq` ticks the answer channel and changes no segment. `tests/unit/timeline.test.ts`: `drawTimeline()` places every segment and tick at `atMs / axisMs`, each tool bar's width is its result's `durationMs`, and the meta, axis and names equal the running, trace and MCP boards'. `tests/e2e/timeline.spec.ts`, with and without reduced motion: every drawn bar's name, inline percentages and box against its track equal the fixture's `atMs` and `durationMs`, at rest, live, after the run and at mid-run pauses; live and final are `data-open` and its absence; under reduced motion nothing animates and the drawing is identical. U-6's "done when". The lanes' tab stop (D-061): `tests/unit/scroll-region.test.ts` over the lanes' boxes at 1440, 820 and 390; `tests/e2e/timeline.spec.ts` at 820 and 390 in the running, answer and trace states, from the ask box `Tab` lands on the lanes, ringed in `color-focus-ring`, `ArrowDown`, `End`, `ArrowUp` and `Home` scroll them, the next `Tab` is the first tool card and axe's `scrollable-region-focusable` passes; at 1440 they take no focus; the stop follows a resize and a run that outgrows the card; the server's HTML has none |
| The stores | `tests/unit/store.test.ts`: one mutator, per-provider isolation, `apply` hands `text-delta` and `block` to the accumulator and not to the reducer; the UI store holds none of the run's fields |
| The pacer | `tests/unit/pacer.test.ts`: each cost equals its token sum, asserted against the token module and never a literal; the holds are D-053's and every other event holds nothing; the longest of cost, capped gap and hold wins, over every event of the main run; the cap is 1600; the first event waits nothing; the phone and reduced-motion tables, every cost and hold 0 under reduced motion; `speed` divides the wait; `onSchedule` reports each wait with the two `atMs` it lies between. `tests/e2e/pacing.spec.ts`: a featured replay's wall-clock length is within a loose band of the sum of its costs and capped gaps |
| The stage clock and the typing (D-053, D-056) | `tests/unit/stage.test.ts`: the clock moves linearly from one `atMs` to the next over the wait and never past it, over every release of the main run; a live `follow` clock never passes its ceiling; a stale or absent clock draws the last released event; `atStage()` moves the now line, axis and meta of a live run only and leaves the rows and ticks alone; typing reveals one character a `type-char`, continues when the text extends and only ever shows a beginning of the text. `tests/unit/run-player.test.ts`: the player begins the stage and passes it one wait per pair of events. `tests/e2e/stage.spec.ts` at 1440, sampling every frame of a paced `fit` replay: the meta line and the now line move between two events and never pass the next event's `atMs`; the think and answer lines type only the run's text; under reduced motion every timing is the last released event's and no line is typed. `tests/e2e/boot.spec.ts`: the values' and the mark's colours are their tokens' (D-054) |
| Tickets are WAAPI, from tokens, one per accepted event | `tests/e2e/motion.spec.ts` with spec 09's collector over a run: every ticket animation is `offset-distance` with its token's duration and easing; a duplicated `tool-result` starts no second ticket (`tests/unit/wires.test.ts`, because `TraceSchema` refuses a trace with a repeated result, so no fixture can carry one); at 390 px and under reduced motion no ticket starts, and under reduced motion no animation runs at all. U-10's "done when" |
| Wires follow the rendered boxes | the same suite: each wire's end points lie on the edges of the two boxes it joins, within 1 px, at 1440 and 820, and after a resize |
| The boot runs once, skips, says only true things | `tests/e2e/boot.spec.ts`: on a first load the overlay shows and ends by itself, sets the key, assembles the board and opens the welcome; the lines arrive `boot-lead`, then `boot-line` apart; a key (which still does its own work) or a click ends it; a reload in the same tab shows none; under reduced motion there is none, the mark shows every line at once, and a replay by the mark or `/replay` leaves an open drawer open; a fixture state other than `boot` has none and `boot` holds the frame; the assembly's delays and durations are the tokens; the mark replays it, but not while a run is in progress; without JavaScript there is no overlay. `tests/unit/boot.test.ts`: every line's value equals the config, the registry or `version.ts`, no line contains `ok`, `ready`, `armed`, `signed`, `tagged` or `listening`, and the head script's branches. `tests/unit/version.test.ts`: the version script over throwaway repositories, archive and milestone tags reading `untagged`. U-11's "done when" |
| Nothing animates a layout property | spec 09's choreography check: only `transform`, `opacity`, colours, `stroke-dashoffset` and `offset-distance` animate. The drawer opens by `transform`, not by animating its height (spec 03 §5.1) |
| Each state matches its board | spec 08's comparison over the 24 boards (D-032). Not this spec's check |
