# 02 — Graph and shell

Serves: **G-2** layout, **G-3** reducer and store, **G-4** graph view, **G-5** node components (with spec 07), **G-6** run choreography (with spec 07), **G-7** top strip, **G-8** command dock, **G-9** mobile timeline, **G-10** idle heartbeat, and the interface half of **L-2** live mode (with spec 06).
Relies on: **D-001** (one union, pure reducer), **D-002** (memory reads are tool calls), **D-010** (CSS and WAAPI, no SMIL), **D-012** (our own HTML and SVG graph), **D-013** (live prompts off at launch).

**G-1** (tokens and global styles) is spec 07's, not this spec's. Every duration, easing and colour named here is named by token, never by value (rule 7, rule 8).

## 1. The shell

`/` is a static Server Component. In the first HTML, before any JavaScript: the top strip, the whole graph (nodes and edge paths), the mobile timeline markup, the command dock, the JSON-LD, and the stage closed. Nothing on the page needs a client component to be readable (D-012).

```
<body>
  <header class="strip">            G-7, server
  <main class="shell" data-stage="closed" data-mode="human">
    <div class="graph-wrap">        G-4, server; the shift target (section 6)
      <GraphView />
    </div>
    <ol class="timeline">           G-9, server; the accessible run log on desktop (spec 03)
    <aside class="stage">           spec 03
  </main>
  <footer class="dock">             G-8, server shell + one client input
</body>
```

`data-stage` and `data-mode` on `main` are set by two small client components and drive layout in CSS. No viewport check in JavaScript: desktop and mobile are a media query (D-012, rule 9).

## 2. G-2 · `layout.ts`

`src/lib/graph/layout.ts`. A pure function. No browser API, no `Math.random`, no `Date`. It runs on the server and in unit tests.

```
layout(config: AgentConfig): GraphLayout

GraphLayout = {
  nodes: readonly {
    slug: string; kind: NodeKind
    x: number; y: number          // top-left, layout units
    w: number; h: number
    cx: number; cy: number        // centre, for edge endpoints
  }[]
  edges: readonly {
    id: string; from: string; to: string
    d: string                     // SVG path data, layout units
    length: number                // path length, for the packet's duration
  }[]
  bounds: { w: number; h: number }
}
```

Rules:

- **Units.** Output is in layout units, which are CSS pixels at the design size. The view scales them (section 4); the function knows nothing about the viewport.
- **Sizes by kind,** from spec 07's node blueprints: agent, memory, tool and evaluator each have one fixed `w` and `h`. The sizes are constants in `layout.ts`, imported from the generated tokens where spec 07 provides them.
- **Placement.** The agent node is at the centre. Memory nodes sit on a left arc and tool nodes on a right arc, ordered by each node's `order` field, spread evenly over a fixed angular span. The evaluator sits on the centre line to the right of the agent, between it and the stage edge. Angles and radii are constants, so the same config always gives the same numbers.
- **Adding a node to the config needs no layout edit.** The arcs recompute from the count of nodes in each ring. With more nodes the span stays fixed and the gap shrinks.
- **Edge paths** are cubic Béziers from the agent's edge to the target's edge, with control points offset along the ring's radius so an edge leaves the agent horizontally. `d` is rounded to one decimal place so the string is stable across platforms (rule: a layout test compares strings).
- **`length`** is computed from the Bézier control points by a closed-form approximation in the same file, not by `getTotalLength()`, which needs a DOM.
- **`bounds`** is the union of every node box plus a fixed margin, so the SVG `viewBox` and the fit unit come from one number pair.

Edge cases: a ring with one node places it on the ring's centre line. A ring with none is allowed and contributes nothing. Two nodes with the same `order` are placed in config order and the config check does not forbid it.

Unit tests (`tests/unit/layout.test.ts`): the same input twice gives deeply equal output; a snapshot of the shipped config; adding a tenth node changes only the right ring's coordinates; no node box overlaps another; every edge's endpoints sit on the boundary of its two node boxes.

## 3. G-3 · Reducer and store

### 3.1 State

`src/lib/graph/state.ts`:

```
RunState = {
  phase:    'idle' | 'planning' | 'routing' | 'synthesizing' | 'verified' | 'failed' | 'error'
  mode:     'replay' | 'live' | null        // null while idle
  runId:    string | null
  queryId:  string | null
  prompt:   string | null
  paused:   boolean                          // true between approval-request and approval-response
  nodes:    Record<string, NodeState>        // keyed by node slug, one entry per config node
  edges:    Record<string, EdgeState>        // keyed by edge id
  events:   readonly AgentEvent[]            // the run so far, for the trace view and the run log
  evalChecks: readonly EvalCheck[] | null
  verdict:  'verified' | 'failed' | 'ungrounded' | null
  usage:    Usage | null
  totalMs:  number | null
  errorMessage: string | null
  dropped:  number                           // events the reducer could not place
}

NodeState = {
  status: 'idle' | 'active' | 'done' | 'error' | 'awaiting-approval' | 'denied'
  callId: string | null
  telemetry: string | null                   // built by src/lib/telemetry/, from event fields only
}

EdgeState = { outbound: number; inbound: number }   // monotonic counters; a change triggers one packet
```

`initialState(config)` sets every node to `idle` and every edge to `{ outbound: 0, inbound: 0 }`.

### 3.2 The reducer

`reduce(state: RunState, event: AgentEvent): RunState`. Pure. Returns the **same object by reference** when an event changes nothing, so a selector-based subscription does not re-render (rule 2).

The edge of a `tool-call` or `tool-result` is the edge whose `from` is the agent slug and whose `to` is the event's `nodeSlug`. If no such edge exists the event is dropped.

| Event | Guard | Phase after | Node after | Other |
|---|---|---|---|---|
| `run-start` | any phase | `planning` | every node → `idle`, telemetry cleared | fresh state from `initialState`, then `mode`, `runId`, `queryId`, `prompt` set; `events` reset to `[event]`. A `run-start` during a run is a restart, not an error |
| `tool-call` | phase `planning`, `routing` or `synthesizing`; node exists | `routing` | that node → `active`, `callId` set | `edges[e].outbound += 1`; telemetry → the tool's name and its input summary |
| `tool-call` | node unknown, or phase `idle`, `verified`, `failed`, `error` | unchanged | unchanged | `dropped += 1` |
| `tool-result` | a `tool-call` with the same `callId` is the node's current `callId` | unchanged | that node → `done` | `edges[e].inbound += 1`; telemetry → `summary`, `itemCount`, `durationMs` |
| `tool-result` | `callId` unknown or stale | unchanged | unchanged | `dropped += 1` |
| `tool-error` | `callId` matches | unchanged | that node → `error` | telemetry → `message`; the run continues |
| `approval-request` | `callId` matches, node is `active` | unchanged (stays `routing`) | that node → `awaiting-approval` | `paused = true`; the stage shows the draft; focus moves to the buttons (spec 03) |
| `approval-request` | node not `active` | unchanged | unchanged | `dropped += 1` |
| `approval-response` | `approved: true`, node `awaiting-approval` | unchanged | that node → `active` | `paused = false` |
| `approval-response` | `approved: false`, node `awaiting-approval` | unchanged | that node → `denied` | `paused = false` |
| `approval-response` | node not `awaiting-approval` | unchanged | unchanged | `dropped += 1` |
| `synthesis-start` | phase `planning` or `routing` | `synthesizing` | unchanged | — |
| `synthesis-start` | any other phase | unchanged | unchanged | `dropped += 1` |
| `text-delta` | any | unchanged | unchanged | **nothing**, by reference. Stage channel only (rule 2) |
| `block` | any | unchanged | unchanged | **nothing**, by reference. Stage channel only |
| `eval-result` | phase not `idle` | unchanged | evaluator node → `done` when `verdict === 'verified'`, else `error` | `evalChecks`, `verdict` set; evaluator telemetry → the failing check's name, or the count of passes |
| `run-finish` | phase not `idle` | `verified` when `verdict === 'verified'`, else `failed` | every `active` node → `done` | `usage`, `totalMs` set; the stage opens (spec 03) |
| `run-error` | any | `error` | every `active` or `awaiting-approval` node → `error` | `errorMessage` set; `paused = false` |
| an unknown `type` | — | — | — | cannot happen: the event was parsed by `AgentEventSchema` before it reached the reducer. A value that fails parsing is counted by the source, not here |

Every event except a dropped one is appended to `events`. `dropped` is shown in the trace view, so a malformed run is visible rather than silently partial.

### 3.3 The store

`src/lib/graph/store.ts`. Zustand 5: `createStore` from `zustand/vanilla` for the store, `useStore` from `zustand` in the selector hooks. Verified against the Zustand 5 documentation on 2026-11-28.

The store is created once per page, in a provider, so two runs cannot share state across a navigation. It exports exactly one mutator (rule 2):

```
apply(event: AgentEvent): void      // calls reduce and sets the result
```

Selectors, each subscribing to the narrowest slice:

| Hook | Returns | Used by |
|---|---|---|
| `useAgentPhase()` | `RunState['phase']` | the agent node's phase pill, the dock |
| `useNodeStatus(slug)` | `NodeState['status']` | each node's client part, which sets `data-status` |
| `useNodeTelemetry(slug)` | `string \| null` | the node's telemetry line |
| `useEdgePackets(edgeId)` | `EdgeState` | the edge's packet client part |
| `useRunMode()` | `'replay' \| 'live' \| null` | **the mode badge only** (rule 4) |
| `useRunMeta()` | `{ runId, queryId, prompt, totalMs, usage }` | the top strip, the trace view |
| `usePaused()` | `boolean` | the stage's approval state, the dock's disabled state |
| `useEvalChecks()` | `readonly EvalCheck[] \| null` | the evaluator node, the stage's verdict line |
| `useEvents()` | `readonly AgentEvent[]` | the trace view (spec 03), the run log |
| `useStepList()` | derived step rows for the timeline | the mobile timeline and the accessible run log |

`useStepList()` derives from `events` with `useShallow` (from `zustand/react/shallow`), so the timeline re-renders once per event rather than once per field.

Unit tests (`tests/unit/reducer.test.ts`): one case per row of the table above; a whole fixture trace replayed and the final state asserted; the approval path for both outcomes; a trace with a stale `callId` asserting `dropped` increments and nothing else changes; `reduce(s, textDelta) === s` and `reduce(s, block) === s` by reference.

## 4. G-4 · `GraphView`

`src/components/graph/GraphView.tsx`, a Server Component. It calls `layout(registry.config)` and renders:

```html
<div class="graph" style="--gw:1240; --gh:720">
  <svg class="graph-edges" viewBox="0 0 1240 720" aria-hidden="true" focusable="false">
    <path id="edge-tool_adr_retriever" class="edge" d="M…" data-edge="tool_adr_retriever" />
    …one path per edge…
  </svg>
  <div class="graph-nodes">
    <article class="node" data-node="tool_adr_retriever" data-kind="tool" data-status="idle"
             style="--x:860; --y:250; --w:210; --h:76">
      <ToolNode node={node} />            <!-- server; spec 07 has the blueprint -->
      <NodeStatus slug="tool_adr_retriever" />   <!-- client; sets data-status and the telemetry text -->
      <EdgePacket edge="tool_adr_retriever" />   <!-- client; runs the packet animation -->
    </article>
    …
  </div>
</div>
```

- **`data-status`** on the `article` is the only thing a status change writes. Every visual difference between statuses is CSS on `[data-status="…"]` (D-012). `NodeStatus` is a client component with no markup of its own: it reads `useNodeStatus(slug)` and writes the attribute on its parent through a ref, and writes the telemetry string into a `<span>` the server rendered.
- **Fit to container.** The wrapper declares one unit and everything is expressed in it:

  ```css
  .graph { container-type: inline-size; aspect-ratio: var(--gw) / var(--gh); }
  .graph-nodes { --u: calc(100cqw / var(--gw)); }
  .node { position: absolute;
          left: calc(var(--x) * var(--u)); top: calc(var(--y) * var(--u));
          width: calc(var(--w) * var(--u)); height: calc(var(--h) * var(--u)); }
  ```

  The SVG scales by its own `viewBox`, so edges and nodes stay aligned at any width with no JavaScript and no resize observer. A `max-width` from spec 07 stops the graph growing past its design size on a wide screen; below that it shrinks with the container.
- **The dot grid and crosshairs** are a CSS background on `.graph`, built from the grid tokens. They are decoration and carry `aria-hidden` by being background, not elements.
- **Accessibility.** The SVG is `aria-hidden`. Each node is an `<article>` with a heading, so a screen reader meets nine labelled regions; the ordered run of a run is the timeline (spec 03, R-6), not the graph.
- **JavaScript off.** Every node renders with `data-status="idle"`, every edge path is present, the grid is drawn. G-4's "done when" is exactly this, checked with the browser's JavaScript disabled.

## 5. G-5 · Node components

Four components, one per kind, all Server Components. Spec 07 owns every measurement, colour and state style; this section fixes the markup contract they share.

```
<article class="node" data-node data-kind data-status style="--x --y --w --h">
  <header>  <h3>{label}</h3>  <p class="uri">{uri}</p>  </header>
  <p class="caption">{caption}</p>
  <p class="telemetry" data-telemetry>{server default}</p>
  {kind === 'agent'    && <span class="phase-pill" data-phase>IDLE</span>}
  {kind === 'tool' && slug === contact && <ApprovalButtons />}   {/* spec 03, R-4 */}
</article>
```

- The server renders the idle text of the telemetry line (the node's static caption, never a fabricated number — rule 3). The client part replaces it when an event supplies one.
- `data-phase` on the agent's pill is written by one client part from `useAgentPhase()`; the pill's text is the phase in upper case, from a map in `src/lib/telemetry/`.
- `data-status="awaiting-approval"` on the contact node is what reveals the `APPROVE` / `DENY` buttons; the buttons are in the server HTML and hidden by CSS, so focus can move to them without waiting for hydration.
- Every status named in `NodeState` has a style. A status with no style is a design gap and is caught by the board comparison (spec 08), not by this spec.

## 6. G-6 · Run choreography

All of it is CSS or WAAPI (D-010). Durations and easings come from `src/lib/motion/tokens.ts` by name; this spec never states a number.

| Moment | What happens | Mechanism | Token |
|---|---|---|---|
| `run-start` | Nodes that are not `active` dim; the agent node gains focus | CSS transition on `.shell[data-run="running"] .node[data-status="idle"]` | `dim`, `ease-dim` |
| `tool-call` | A packet travels agent → node | `EdgePacket` sees `outbound` increase and runs one WAAPI animation of `offsetDistance` from `0%` to `100%` on a packet element whose `offsetPath` is the edge's `d` | `packet-out`, scaled by the edge's `length` |
| `tool-result` | A packet travels node → agent | the same, `100%` to `0%`, on `inbound` | `packet-in` |
| `tool-call` / `tool-result` | The node's status style changes | CSS transition on `[data-status]` | `status` |
| `synthesis-start` | The agent's pill morphs | CSS transition on the pill's width and text swap | `pill` |
| `run-finish` | The evaluator flashes, then the stage opens | CSS animation on the evaluator node, then spec 03's drawer spring | `eval-flash`, then `stage` |
| stage opens | The graph shifts and shrinks so the agent node stays centred in the space left | CSS transform on `.graph-wrap`, driven by `data-stage="open"` on `main` | `graph-shift`, `ease-shift` |
| reduced motion | No packets, no heartbeat, no spring; statuses change at once; the run ends in the same final state | a `@media (prefers-reduced-motion: reduce)` block sets every duration token to `0s` and `EdgePacket` returns before animating | — |

- **One packet per counter increment.** `EdgePacket` keeps the last counter it drew in a ref; on an increase it starts one animation and does not queue. Two calls to the same node in a row produce two animations in sequence, not a growing queue, because the second starts when the counter changes and the element is reused.
- **The shift keeps the agent centred.** `--stage-w` is the stage's width token; the wrapper translates by half of it towards the left and scales by the ratio the remaining width allows. On mobile the stage is a bottom sheet and the shift does not apply.
- `GraphShift.tsx` is the client part that sets `data-stage` on `main`; it holds no graph state.

G-6's "done when" is a browser test that reads every animation on the page during a run and compares its duration and easing with the tokens, then runs the same interaction under reduced motion and asserts no animation and the same end state (rule 8).

## 7. G-7 · Top strip

Server-rendered, one client part for the mode switcher.

| Region | Content | Source |
|---|---|---|
| Left | `agent://giorgi-shubitidze`, a status dot, and the runtime label | `registry.config.identity.uri`; the label from `publicEnv` (section 9) |
| Centre | the mode switcher: `HUMAN UI`, `AGENT TRACE`, `MCP` | three buttons; the active one sets `data-mode` on `main` |
| Right | the links from `config.links`, the `/resume` link, and the `Cmd+K` hint | `registry.config.links` (D-011) |

- The three modes are a single `data-mode` value on `main`; each mode's panel is in the HTML and shown by CSS, so switching mode needs no fetch and no hydration wait. `AGENT TRACE` is spec 03 R-5, `MCP` is spec 05 P-4.
- The runtime label is read from the environment, never a literal (rule 3). The value is a `NEXT_PUBLIC_*` variable set from the platform's region at build time (spec 06). When it is unset the strip shows `LOCAL`.
- The status dot has three states: `idle`, `running` (during a run), `error`. It reads `useAgentPhase()`.

## 8. G-8 · Command dock

Server shell, one client input.

- **Chips.** One `<button>` per `config.featuredQueries` entry, in config order, in tab order, each starting its run: `kind: 'trace'` loads `traces/<id>.json` and plays it through the replay player (spec 03); `kind: 'contact'` plays the contact sequence.
- **Prompt input.** Present always. Disabled when `config.features.livePrompts` is `false` (D-013), with the reason beside it as visible text, not a tooltip: live prompts are off and the chips play recorded runs. When live prompts are on (L-2), submitting posts to `/api/agent` (spec 04); the `LIVE` badge and the resting state are in spec 06 section 5.
- **While a run is in flight** the input and the chips are disabled and the dock shows a cancel control, which cancels the player or aborts the fetch (spec 03 section 2, spec 04 section 2).
- **`Cmd+K`** (and `Ctrl+K`) focuses the input, even when it is disabled, so the explanation is reachable by keyboard. `Esc` in the input blurs it; `Esc` elsewhere closes the stage (spec 03).
- The listener is on `window` in one client component, added in an effect and removed on cleanup, and it does nothing when the event's target is already an input.

Edge cases: a chip clicked while its own run is playing restarts that run (the reducer treats a second `run-start` as a restart). A chip whose trace file is missing shows a `run-error` through the normal path rather than throwing.

## 9. G-9 · Mobile timeline

`src/components/graph/MobileTimeline.tsx`, a Server Component, plus `TimelineSteps.tsx` for the live part.

- The markup is an `<ol>`, one `<li>` per step, rendered on the server with the config's nodes as the idle skeleton. Below 768px it is the view; at and above 768px it is present but visually hidden and is the accessible run log (spec 03, R-6). One markup, switched by a media query, so there is no hydration mismatch and no viewport check in JavaScript (rule 9).
- A step row carries the node label, its URI, its status and its telemetry line, from `useStepList()`.
- Steps appear in event order, which is the run's real order. The list grows; nothing is reordered after the fact.
- The stage on mobile is a bottom sheet (spec 03), and the graph shift does not apply.

## 10. G-10 · Idle heartbeat

`IdleHeartbeat.tsx`, a client component, rendered once inside the graph.

- While `useAgentPhase() === 'idle'` and `config.features.idleHeartbeat` is true, it waits a jittered interval from the heartbeat tokens, picks one node at random, and runs one faint packet animation along that edge.
- It stops on any phase other than `idle`: the effect's cleanup cancels the pending timer and the running animation.
- Under `prefers-reduced-motion: reduce` it does nothing at all — it checks the media query itself rather than relying on a zeroed duration, so no timer runs.
- It writes nothing to the store. The heartbeat is not a run and produces no events, so rule 3 is not at risk: nothing on screen claims a measurement.

G-10's "done when" is a browser test that sees a heartbeat animation appear while idle and sees none after a chip starts a run.

## 11. How this is verified

| Claim | How |
|---|---|
| `layout.ts` is deterministic and browser-free | `tests/unit/layout.test.ts`: equal output for equal input, a committed snapshot, no overlapping boxes. The module imports nothing from `react` or the DOM, which rule 9's script checks. |
| Every event in the contract has a tested transition | `tests/unit/reducer.test.ts`, one case per row of section 3.2, listed by event name. G-3's "done when". |
| `text-delta` and `block` change nothing | the same suite, asserted by object identity. |
| The graph is complete in the HTML with JavaScript off | `tests/e2e/no-js.spec.ts` with `javaScriptEnabled: false`: nine nodes with `data-status="idle"`, eight edge paths, the timeline list, the dock. G-4's "done when". |
| Each node state matches its board region | spec 08's board comparison, per state, at the milestone level. Not this spec's check. |
| Animation durations and easings equal the tokens, and reduced motion ends in the same state | `tests/e2e/motion.spec.ts` (rule 8). G-6's "done when". |
| The runtime label is never a hard-coded string | rule 3's script, plus `tests/e2e/strip.spec.ts` asserting the label changes when the variable changes. |
| Every chip is reachable by keyboard and starts its run | `tests/e2e/keyboard.spec.ts`: tab to each chip, `Enter`, assert a `run-start` reached the store through the trace view. G-8's "done when". |
| A run on a phone viewport shows every step in order | `tests/e2e/mobile-timeline.spec.ts` at 390×844, comparing the list's text order with the fixture's event order. G-9's "done when". |
| The heartbeat starts when idle and stops on run start | `tests/e2e/heartbeat.spec.ts` reading `document.getAnimations()`. G-10's "done when". |
| The graph fits its container at any width | `tests/e2e/graph-fit.spec.ts` at three widths: the graph's bounding box stays inside its wrapper and no node overflows. The container-query unit of section 4 is **not verified** against a browser yet; if `cqw` inside an `aspect-ratio` container misbehaves, the fallback is one `ResizeObserver` in `GraphShift.tsx` writing a `--graph-scale` variable, which keeps the server rendering unchanged. |
