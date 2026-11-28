# 02 — Graph and shell

Serves: **G-2** layout, **G-3** reducer and store, **G-4** graph view, **G-5** node components (with spec 07), **G-6** run choreography (with spec 07), **G-7** top strip, **G-8** command dock, **G-9** mobile timeline, **G-10** idle heartbeat, and the interface half of **L-2** live mode (with spec 06).
Relies on: **D-001** (one union, pure reducer), **D-002** (memory reads are tool calls), **D-010** as amended by **D-026** (CSS and WAAPI, no SMIL, with the stage spring and the camera as the two exceptions), **D-012** as amended by **D-026** (our own HTML and SVG graph, now with pan and zoom), **D-013** (live prompts off at launch), **D-018** (contact is draft, then approve), **D-020** as amended by **D-026** (one scaled layer, which is now the camera's layer; approval reserves its space), **D-026** (the world, the camera, the pacer and the four new surfaces — now a written decision, which section 4 already followed from the orchestrator's rulings of 2026-11-28).

**G-1** (tokens and global styles) is spec 07's, not this spec's. Every duration, easing, colour and size named here is named by its token, never by its value (rule 7, rule 8); spec 07 section 2 is where those names are defined.

**Spec 11 is the world and the camera (D-026).** This spec keeps the shell, the attribute list, the reducer's table and the node markup contract. Everything about the world's geometry, the camera, the pacer, the inspector, the opening sequence, the palette and the reading view is spec 11's, and where this spec described version 1's nine-node radial layout it now points there instead.

## 1. The shell

`/` is a static Server Component. In the first HTML, before any JavaScript: the top strip, the whole world (every node and every edge path), the mobile timeline markup, the command dock, the JSON-LD, and the stage closed. Nothing on the page needs a client component to be readable (D-012).

```
<body>
  <header class="strip">                                 G-7, server
  <main class="shell" data-mode="human" data-source="replay" data-run="idle">
    <div class="canvas">                                 the dot grid; overflow: clip
      <div class="viewport">                             pan and zoom input (spec 11 §4.6)
        <div class="world">                              the one transformed layer — the camera's (D-020, D-026)
          <GraphView />                                  G-4, server: edges, zones, packets, nodes
    <ol class="timeline">                                G-9, server; the accessible run log on desktop
    <div class="minimap">                                spec 11 §4.7, client
    <div class="viewcontrol">                            spec 11 §4.6: RECENTER
    <aside class="stage" data-stage="closed">            spec 03, and the inspector (spec 11 §6)
    <section class="reading" data-open="false">          spec 11 §10
    <div class="palette">                                spec 11 §9
  </main>
  <footer class="dock">                                  G-8, server shell + one client input
</body>
```

`data-mode`, `data-source` and `data-run` live on the app root (`main`); `data-stage` lives on the stage root. The camera has no mode and so no attribute (spec 11 §4). Small client components write them and the rest is CSS. No viewport check in JavaScript: desktop and mobile are a media query (D-012, rule 9).

**The shell and the canvas use `overflow: clip`, never `hidden` (D-026).** A panel parked off-screen at `translateX(100%)` — the stage, the reading view — adds scrollable overflow, and with `hidden` the shell would scroll sideways the moment focus moved into that panel. `clip` clips without creating a scroll container, which is the whole difference and the reason it is named here rather than left to a stylesheet.

## 2. Attributes tests may read

This section is the single definition. Specs 03, 07, 08 and 09 and both skills cite it and use exactly these names and values; nothing invents another.

| Attribute | Where | Values |
|---|---|---|
| `data-node-id` | each node element | the node's id, for example `tool_adr_retriever`; for a configured node it is the config's own slug |
| `data-kind` | each node element | `agent`, `memory`, `chip`, `tool`, `evaluator`, `check`, `output`, `registry`, `protocol` — the nine kinds of the version 2 world (section 3) |
| `data-status` | each node element | that kind's status (spec 01, section 1.1.1); `idle`/`pass`/`fail` on a check node, `idle`/`active`/`done` on the output, and the chips carry `data-lit` instead |
| `data-lit` | each item chip | `idle`, `lit` — whether a tool result of this run returned that content id |
| `data-phase` | the agent node only | the agent phase: `IDLE`, `PLANNING`, `ROUTING`, `SYNTHESIZING`, `AWAITING_APPROVAL`, `VERIFIED`, `FAILED`, `ERROR` |
| `data-telemetry` | the telemetry line inside a node | present as a marker; the line's text is its content |
| `data-edge-id` | each edge path | the edge's id |
| `data-mode` | app root | `human`, `trace`, `mcp` |
| `data-source` | app root | `replay`, `live` |
| `data-run` | app root | `idle`, `running`, `awaiting-approval`, `finished` |
| `data-stage` | stage root | `closed`, `open` |
| `data-chip-id` | each featured query chip | the featured query's id |
| `data-region` | each design region | the region name (spec 08) |
| `data-part` | a named element inside a region that has no accessible name | the part name, for example `telemetry` or `caption` (spec 08, section 5.1's matching rule) |

`data-run` is derived from the phase: `idle` for `IDLE`; `running` for `PLANNING`, `ROUTING` and `SYNTHESIZING`; `awaiting-approval` for `AWAITING_APPROVAL`; `finished` for `VERIFIED`, `FAILED` and `ERROR`. One client component writes it, so the CSS has one attribute to select on instead of eight.

## 3. G-2 · `layout.ts`

`src/lib/graph/layout.ts`. A pure function. No browser API, no `Math.random`, no `Date`. It runs on the server and in unit tests.

**The world is larger than the nine nodes this section first described** (D-026). It holds 28 boxes in seven zones: the agent with its `PLAN → ROUTE → SYNTHESIZE` rail, three memory clusters, one item chip per cluster membership of each ADR and case study, four tool nodes each with an `IN / OUT` strip, the evaluator's verdict node with its four check nodes below it, the answer output, the content registry, and one node per machine protocol. Three of those groups are **derived** — the chips from the content registry, the checks from the evaluator's check names, the protocol nodes from `config.protocols` — so nothing is typed twice and adding content or a protocol needs no edit here.

```
layout(config: AgentConfig, items: readonly ContentItem[]): GraphLayout

GraphLayout = {
  world:  { w: number; h: number }      // the coordinate space the nodes are placed in
  nodes:  readonly LayoutNode[]
  edges:  readonly LayoutEdge[]
  zones:  readonly LayoutZone[]
  bounds: Box                           // every zone bracket: the whole drawn world
  nodeBounds: Box                       // every node box: what a camera frames
}

LayoutNode = {
  id: string                            // what data-node-id carries; a config node's own slug
  kind: 'agent'|'memory'|'chip'|'tool'|'evaluator'|'check'|'output'|'registry'|'protocol'
  zone: 'agent'|'memory'|'tools'|'evaluator'|'output'|'registry'|'protocols'
  uri: string; label: string; caption: string | null
  x: number; y: number; w: number; h: number    // the whole box, top-left, design units
  bodyH: number                         // the drawn body; h - bodyH is always-reserved space
  cx: number; cy: number                // the whole box's centre, which is where an edge aims
  tool | cluster | itemId | checkName | snippet // set on the kinds that have one, else null
}

LayoutEdge = {
  id: string; from: string; to: string
  kind: 'memory'|'tool'|'eval'|'output'|'static'
  live: boolean                         // true where a signal packet travels this edge
  d: string                             // SVG path data, design units
  start: Point; end: Point              // both exactly on a border
}

LayoutZone = { key; label; x0; y0; x1; y1; labelX; labelY; d }   // d is the four corner brackets
Box        = { x0; y0; x1; y1; w; h }
```

Rules:

- **Units.** Output is in design units, which are CSS pixels at the design size. One transform moves and scales the whole layer (section 5); the function knows nothing about the viewport.
- **Sizes by kind** come from spec 07's size tokens — `size.node-agent-w`, `size.node-chip-h`, `size.node-check-w` and so on for each kind — imported from the generated token module. `layout.ts` holds no measurement of its own.
- **One position table.** Every coordinate of the world is one object in the file, or derived from a named offset in it, so re-laying the world out is a one-file change. **No test asserts a coordinate from it** (section 12).
- **Reserved space is part of `h`.** The agent reserves `size.agent-rail-h`, every tool reserves `size.tool-io-h`, and the node whose `tool` is `contact_dispatch` reserves `size.contact-panel-h` on top of that, always, in every status. Each one fades into space that is already there, so revealing it moves nothing (D-020). A node's `cy` is the centre of the whole box, reserved space included, which is what edges aim at.
- **Adding a node, a content item or a protocol needs no layout edit.** The memory and tool rings read their placements from the table and repeat the last offset's step beyond it; the chips, checks and protocol nodes are derived.
- **The item chips are one column**, in cluster order, with each cluster's chips contiguous and the whole column centred on the agent. Centring each cluster's own group on its own cluster node is what the prototype draws, and it only works while every cluster holds three or four items: with the real registry's distribution (3 / 5 / 2 memberships) two groups overlap. One column keeps every cluster's chips beside its node, never overlaps whatever the distribution is, and grows with the content.
- **The check nodes are a two-by-two block**, filled left to right and then top to bottom. A four-wide row cannot clear the memory and the tool columns once the world is compact enough for the camera to hold still.
- **Edge paths** are cubic Béziers that leave and arrive on the two sides the boxes actually face — decided by comparing the horizontal and the vertical distance against the boxes' own half-widths and half-heights — so two boxes side by side are joined left to right and two stacked boxes top to bottom, whatever their sizes. Both endpoints sit exactly on a border. The start is held `edgeInset` inside the side it leaves, so a fan of edges out of one box does not collapse onto its corners. `d` is rounded to one decimal place, so the string is stable across platforms.
- **The agent's own edges are the config's**, with the config's ids, because the reducer bumps `edges[id]` by that id and the view reads the same one (section 4.1). Every other edge — cluster to chip, registry to cluster, check to verdict, registry to protocol, agent to output — is derived, has an id of its own and carries no `EdgeState`. The agent → output packet fires on `output.blocks` increasing instead (section 4.1).
- **No path length.** The layout returns none, because nothing needs one: the packet's duration is one fixed token (section 6), not a function of distance. A cubic Bézier has no closed-form arc length anyway — only approximations — so computing one would have been an error budget with no consumer.
- **Zones are computed from the nodes they hold**, padded by `zonePad`, so a bracket can never be out of date with the layout. A zone's **label sits inside its own bracket's padding band**, at its top-left corner, so it can never land on a node and no frame needs extra room above a bracket for it. The label is the URI **scheme of one of its own nodes** rather than a literal, which keeps `agent://`, `memory://`, `tool://` and `eval://` out of this file (rule 15) and means a renamed scheme cannot leave a bracket mislabelled. The protocols zone is the one plain word, because its three nodes are an MCP address, a path and a request header and share no scheme.
- **Two boxes, two questions.** `nodeBounds` is the union of the node boxes and is what a camera frames: a bracket is decoration, and a frame that had to hold every bracket would zoom out for no content. `bounds` is the union of the brackets, the whole drawn world. The SVG `viewBox` is `world` instead of either, so a node near an edge of the world is never clipped.
- **Two URIs are this file's own**: `artifact://answer` for the output and `registry://content` for the registry, plus `check://<name>` for a check node. None is one of rule 15's four schemes, and none has a config node: the output is a slice of run state (section 4.1) and the registry and the checks are world furniture. A protocol node's URI is its `config.protocols[n].address`.
- **The output node's id is `OUTPUT_ID`**, the id the reducer frames, so `focus.ids` resolve straight to boxes. `focusIndex(layout)` is the map from a focus id — a node slug, a content id or a check name — to the boxes it names; a content id in two clusters names two chips.

Edge cases: a ring with one node places it at the table's first offset. A ring with none is allowed and contributes nothing. A cluster with no items contributes no chips. Two nodes with the same `order` are placed in config order, which the config check does not forbid.

Unit tests (`tests/unit/layout.test.ts`) assert **relations, never coordinates**, because the world's positions are still being tuned and a pinned number would be rewritten with them: the same input twice gives deeply equal output and survives a JSON round trip; every config node and config edge is in the world under its own id; every edge's two endpoints sit on the borders of its two boxes and join two facing sides; the path string begins and ends at its own endpoints; no two boxes overlap; every id is unique; every box takes its size from the tokens; the agent, the tools and the contact node reserve exactly their tokens; a node's centre is its whole box's centre; the chips match the registry's cluster memberships and a new content item adds a chip and its edge; the checks match the evaluator's names and the protocol nodes the config's list; every zone contains its own members and is labelled from one of them; the content box holds every bracket and label; every box is inside the world; a focus id resolves to its boxes; and the module's code names no browser API, clock or randomness.

## 4. G-3 · Reducer and store

**The graph is a larger world with a camera** (D-026). The state therefore carries four things this
spec did not have when it was drafted, and every one of them is derived from event fields and from
nothing else: which content **items** a result returned, each evaluator **check**'s own result, the
**focus** the camera frames, and the **output** the answer's blocks arrive at. The call record grew
a start offset and a duration, so the run waterfall is a view of the run's own calls.

### 4.1 State

`src/lib/graph/state.ts`:

```
RunState = {
  phase:    AgentPhase                       // spec 01, section 1.1.1
  source:   'replay' | 'live' | null         // null while idle
  runId:    string | null
  queryId:  string | null
  prompt:   string | null
  finished: boolean                          // run-finish or run-error has been seen
  calls:    Record<string, CallState>        // keyed by callId — every call of the run
  nodes:    Record<string, NodeState>        // keyed by node slug, one entry per config node
  edges:    Record<string, EdgeState>        // keyed by edge id
  items:    Record<string, boolean>          // content id → returned in this run
  checks:   Record<EvalCheckName, CheckState>    // the evaluator's four checks
  output:   OutputState
  focus:    Focus
  events:   readonly AgentEvent[]            // the run so far, for the trace view and the run log
  evalChecks: readonly EvalCheck[] | null
  verdict:  'verified' | 'failed' | 'ungrounded' | null
  usage:    Usage | null
  totalMs:  number | null
  errorMessage: string | null
  dropped:  number                           // events the reducer could not place
  graph:    GraphIndex                       // built once from the config; never changes
}

CallState = {
  callId:   string
  nodeSlug: string
  tool:     string
  state:    'open' | 'done' | 'error' | 'awaiting-approval' | 'denied'
  approvalId: string | null
  draft:    ContactDraft | null              // the approval-request's draft, or null (ruling P1)
  seq:      number                           // the tool-call's position in the run
  startMs:  number                           // the tool-call's atMs
  durationMs: number | null                  // the tool-result's durationMs, null until it arrives
}

NodeState = {
  status: MemoryStatus | ToolStatus | EvaluatorStatus    // by kind, spec 01 section 1.1.1
  telemetry: string | null                   // built by src/lib/telemetry/, from event fields only
}

EdgeState   = { outbound: number; inbound: number }   // monotonic; a change triggers one packet
CheckState  = { status: 'idle' | 'pass' | 'fail'; detail: string | null }
OutputState = { status: 'idle' | 'active' | 'done'; blocks: number }
Focus       = { kind: 'idle' | AgentEvent['type']; ids: readonly string[]; at: number }
GraphIndex  = { agentSlug: string; evaluatorSlug: string | null
                kindBySlug: Record<string, NodeKind>
                edgeIds: readonly string[]; edgeIdByTarget: Record<string, string> }
```

**Calls are keyed by `callId`, not held one-per-node.** The model may call a tool twice in one run,
and AI SDK 7 emits parallel tool calls within a step, so a single `callId` on the node would make
the first result arrive against a stale id and be dropped. A node's status is **derived** from its
own calls: `error` if any is `error`; else `awaiting-approval` if any is; else `denied` if any is
and none is open; else `active` if any is `open`; else `done` if it has any call; else `idle`.

**`items` is keyed by content id, not by a node slug.** A `tool-result`'s `sourceIds` are content
ids, the view lights the item chips of the ids it names, and the config does not enumerate content,
so an id absent from the record was not returned. `useItemLit(id)` is therefore a boolean and needs
no entry to exist first.

**`focus` is what the camera frames**, and its `ids` hold node slugs, content ids and check names
together, because those three are what can be active. An **empty `ids` is the overview**: frame the
whole world. That is the idle state and the state after `run-finish`. `at` is the number of events
accepted when the focus was set, so a camera can tell a repeat of the same frame from a new one.

**`output` is a slice, not a node.** The answer's output has no entry in `agent.config.ts` until
D-026 lands, so the reducer keeps its status and its block count and frames it by the id
`OUTPUT_ID` (`"output"`), which the camera resolves itself. Nothing bumps an edge for it: the view
fires its agent → output packet on `blocks` increasing, exactly as `EdgePacket` does on an
`EdgeState`.

**`graph` is the config, indexed.** `reduce` keeps the signature this spec gives it — `(state,
event) => state`, with no second argument — and a restart needs a fresh run without being handed
the config again, so `initialState(config)` builds the index once and every state carries it.

`initialState(config)` sets every node to `idle`, every edge to `{ outbound: 0, inbound: 0 }`, every
check to `{ status: 'idle', detail: null }`, `output` to `{ status: 'idle', blocks: 0 }`, `focus` to
the idle overview, and `calls` and `items` to `{}`.

### 4.2 The reducer

`reduce(state: RunState, event: AgentEvent): RunState`. Pure. Returns the **same object by
reference** when an event changes nothing, so a selector-based subscription does not re-render
(rule 2). An untouched node, edge, call or check keeps its own object too, which is what lets one
node re-render alone.

The edge of a `tool-call` or `tool-result` is the edge whose `from` is the agent slug and whose `to`
is the event's `nodeSlug`. If no such edge exists the event is dropped.

The table is **total**: every event type has a row for its guard and a row for everything else.

| Event | Guard | Phase after | Calls and nodes | Other |
|---|---|---|---|---|
| `run-start` | `runId` differs from the current one, or there is none | `PLANNING` | fresh from `initialState` | `source`, `runId`, `queryId`, `prompt` set; `events` reset to `[event]`; focus → the agent. A `run-start` during a run **or after one has finished** is a restart (D-018: there is no resume, so nothing else resets a run) |
| `run-start` | `runId` equals the current one | unchanged | unchanged | ignored, not counted as dropped |
| `tool-call` | phase is `PLANNING`, `ROUTING` or `SYNTHESIZING`; the node exists; an agent → node edge exists; `callId` is new | `ROUTING` | `calls[callId] = { nodeSlug, tool, state: 'open', seq, startMs }`; the node's status re-derives to `active` | `edges[e].outbound += 1`; telemetry → the tool's name and its input summary; focus → the agent and the node |
| `tool-call` | otherwise (unknown node, no edge, duplicate `callId`, phase `IDLE` or a finished phase) | unchanged | unchanged | `dropped += 1` |
| `tool-result` | `calls[callId].state === 'open'` | unchanged, unless the run has finished and the call carries an `approvalId` — then **`VERIFIED`**, the contact run's own send (ruling P3) | that call → `done`, `durationMs` set; the node re-derives | `edges[e].inbound += 1`; telemetry → `summary` or `itemCount`, with `durationMs`; every id in `sourceIds` → `items[id] = true`; focus → the agent, the node, then those ids in the order the result lists them |
| `tool-result` | the call is already `done` or `error`, or is `denied` | unchanged | unchanged | ignored, **not** counted and **no** packet: a repeated result is idempotent, so a duplicate cannot fire a second animation, and a `denied` call is never reopened (spec 03, section 5) |
| `tool-result` | `callId` unknown | unchanged | unchanged | `dropped += 1` |
| `tool-error` | `calls[callId]` is `open` or `awaiting-approval` | unchanged, unless the run has finished and the call carries an `approvalId` — then **`FAILED`**: the human approved and the send did not happen (D-018, ruling P3) | that call → `error`; the node re-derives to `error` | telemetry → `message`. The run continues |
| `tool-error` | `callId` unknown | unchanged | unchanged | `dropped += 1` |
| `tool-error` | the call is already `error`, or is `denied` | unchanged | unchanged | ignored, not counted |
| `approval-request` | `calls[callId].state === 'open'` | unchanged | that call → `awaiting-approval`, `approvalId` and `draft` set; the node re-derives | the stage opens the contact form, pre-filled from `draft` when the event carries one and empty when it does not (ruling P1); `Approve and send` stays disabled until the form is valid, and it is the same one action as the node's `APPROVE` (ruling P2) |
| `approval-request` | otherwise | unchanged | unchanged | `dropped += 1` |
| `approval-response` | `calls[callId].state === 'awaiting-approval'`, `approved: true` | unchanged | that call → `open` again, so the node reads `active` while the request runs | telemetry → sending |
| `approval-response` | the same, `approved: false` | **`VERIFIED`** when the run has finished, else unchanged | that call → `denied`; the node re-derives to `denied` | no request is made (D-018). A denial is the human's choice, not a run failure: nothing was sent and the run did what it was asked to do (ruling P3), and the card returns to its form with the visitor's text kept |
| `approval-response` | otherwise, during a run | unchanged | unchanged | `dropped += 1` |
| `synthesis-start` | phase is `PLANNING` or `ROUTING` | `SYNTHESIZING` | unchanged | focus → the agent |
| `synthesis-start` | phase is already `SYNTHESIZING` | unchanged | unchanged | ignored, **not** counted: a multi-step run that writes text in two steps is normal, not malformed |
| `synthesis-start` | phase is `IDLE` or a finished phase | unchanged | unchanged | `dropped += 1` |
| `text-delta` | any | unchanged | unchanged | **nothing**, by reference. Stage channel only (rule 2) |
| `block` | phase is not `IDLE` | unchanged | unchanged | `output.blocks += 1`, and `output.status` → `active`, or `done` when the run has already finished; focus → the agent and `OUTPUT_ID`. The view sends one agent → output packet and opens the stage (spec 03, section 3). It still changes no node and no edge |
| `block` | phase is `IDLE` | unchanged | unchanged | `dropped += 1` |
| `eval-result` | phase is not `IDLE` | unchanged | the evaluator node → `verified`, `failed` or `ungrounded`, matching the verdict | `evalChecks` and `verdict` set; `checks[name]` → `pass` or `fail` with that check's own `detail`; the evaluator's telemetry → every check's mark and the first failing check's `detail`; focus → the four check rows, the evaluator and the agent |
| `eval-result` | phase is `IDLE` | unchanged | unchanged | `dropped += 1` |
| `run-finish` | phase is not `IDLE`, and some call is `awaiting-approval` | `AWAITING_APPROVAL` | every `open` call → `done` | `usage`, `totalMs` and `finished` set; focus → the overview; the stage opens on the contact card (D-018) |
| `run-finish` | phase is not `IDLE`, and no call is `awaiting-approval` | `VERIFIED` when `verdict === 'verified'`, else `FAILED` | every `open` call → `done` | the same, plus `output.status` → `done` **when a block arrived**; a run that produced none leaves the output `idle`, because nothing arrived |
| `run-finish` | phase is `IDLE` | unchanged | unchanged | `dropped += 1` |
| `run-error` | any phase, `IDLE` included | `ERROR` | every `open` or `awaiting-approval` call → `error` | `errorMessage` and `finished` set. `IDLE` is allowed on purpose: a trace that fails to load surfaces as a `run-error` with no run behind it (spec 03, section 7.2) |
| an unknown `type` | — | — | — | cannot happen: the event was parsed by `AgentEventSchema` before it reached the reducer. A value that fails parsing is counted by the source, not here |

The evaluator node is never re-derived from calls, because it has none: its status is its verdict.

**After `run-finish` or `run-error`.** Four events are still accepted. Three are the contact run's
own (D-018): `approval-response` for a call that is `awaiting-approval`, then `tool-result` or
`tool-error` for a call that carries an `approvalId`. The fourth is `block`, which is how the
contact card's `'sent'` and `'failed'` states arrive after the run has ended (spec 03, section 5).
A `run-start` is always accepted, because it is a restart. Every other event after a run has
finished is ignored **without being counted** — it is not evidence of a malformed run, it is a late
arrival. That includes a second `APPROVE` while the send is in flight, which spec 03 section 5
requires to be ignored. Once the contact call leaves `awaiting-approval` the phase becomes
`VERIFIED` (the request succeeded, or the human denied and nothing was sent) or `FAILED` (the human
approved and the request failed). Only a failed send is a `FAILED` run; a denial is not.

Every accepted event is appended to `events`. `dropped` is shown in the trace view, so a genuinely
malformed run is visible rather than silently partial.

### 4.3 The store

`src/lib/graph/store.ts`. Zustand 5: `createStore` from `zustand/vanilla` for the store, `useStore`
from `zustand` and `useShallow` from `zustand/react/shallow` in the selector hooks. Read from the
Zustand 5 documentation on 2026-11-28.

The store is created once per page, in `GraphStoreProvider`, so two runs cannot share state across a
navigation. The provider lives in the same file and is one `createElement` call rather than JSX,
because rule 2 names this file as the only one that may write the store. It exports exactly one
mutator (rule 2):

```
apply(event: AgentEvent): void      // reduces, and sets nothing at all when reduce returns the
                                    // same state by reference
```

Selectors, each subscribing to the narrowest slice:

| Hook | Returns | Used by |
|---|---|---|
| `useAgentPhase()` | `AgentPhase` | the agent node's phase pill, the dock |
| `useRunAttr()` | `'idle' \| 'running' \| 'awaiting-approval' \| 'finished'` | the one client part that writes `data-run` |
| `useNodeStatus(slug)` | that node's status | each node's client part, which sets `data-status` |
| `useNodeTelemetry(slug)` | `string \| null` | the node's telemetry line |
| `useEdgePackets(edgeId)` | `EdgeState` | the edge's packet client part |
| `useItemLit(id)` | `boolean` | an item chip, lit when a result returned that content id |
| `useCheck(name)` | `CheckState` | one evaluator check row |
| `useFocus()` | `Focus` | the camera |
| `useCalls()` | `readonly CallState[]`, in the order they were made | the run waterfall |
| `useOutput()` | `OutputState` | the output node and its packet |
| `useRunSource()` | `'replay' \| 'live' \| null` | **the mode badge only** (rule 4), and `data-source` |
| `useRunMeta()` | `{ runId, queryId, prompt, totalMs, usage }` | the top strip, the trace view |
| `usePendingApproval()` | `{ callId, approvalId, draft } \| null` | the stage's approval state, the dock's disabled state |
| `useEvalChecks()` | `readonly EvalCheck[] \| null` | the evaluator node, the stage's verdict line |
| `useVerdict()` | `EvalVerdict \| null` | the verdict line |
| `useEvents()` | `readonly AgentEvent[]` | the trace view (spec 03), the run log |
| `useDropped()` | `number` | the trace view |
| `useRunErrorMessage()` | `string \| null` | the dock's error line |
| `useStepList()` | derived step rows for the timeline | the mobile timeline and the accessible run log |
| `useApply()` | `(event: AgentEvent) => void` | the replay player and the contact flow |

A hook that returns a fresh object or array — `useEdgePackets`, `useCheck`, `useCalls`, `useOutput`,
`useRunMeta`, `usePendingApproval` — compares it with `useShallow`. `useStepList()` instead selects
`events`, whose array identity changes once per accepted event, and builds its rows in `useMemo`: a
selector that built fresh row objects would be unequal to its own previous result on every store
change, however it was compared.

Unit tests (`tests/unit/reducer.test.ts`): one case per row of the table above; the contact path for
all three outcomes including the events after `run-finish`; **two calls to one node, with the first
result arriving after the second call**, asserting both results land and `dropped` stays at zero; a
repeated `tool-result` asserting `inbound` does not increase; a trace with an unknown `callId`
asserting `dropped` increments and nothing else changes; `reduce(s, textDelta) === s` by reference;
and a totality sweep applying every event type to every reachable phase.
`tests/unit/store.test.ts` covers the one mutator, the per-store isolation and the step rows.
`tests/unit/fixture-replay.test.ts` replays every trace in `tests/fixtures/` whole and asserts that
nothing was dropped; it discovers the files rather than naming them, so the fixtures are covered the
moment they land.

## 5. G-4 · `GraphView`

`src/components/graph/GraphView.tsx`, a Server Component. It calls `layout(registry.config)` and renders **the one world layer** holding the edges, the zones, the packets and the nodes. That layer is the camera's (D-020, as amended by D-026): the camera is the only thing that writes its `transform`.

```html
<div class="canvas">                               <!-- the dot grid; overflow: clip -->
  <div class="viewport">                           <!-- pan and zoom input (spec 11 §4.6) -->
    <div class="world" style="--ww:{world.w}; --wh:{world.h}">
      <svg class="world-edges" viewBox="0 0 {world.w} {world.h}" aria-hidden="true" focusable="false">
        <path class="ag-zone" d="M…" />            <!-- one per zone: four corner brackets -->
        <path class="ag-edge" data-edge-id="tool_adr_retriever" data-kind="tool" d="M…" />
        …one path per edge…
      </svg>
      <div class="world-zones" aria-hidden="true"><!-- the zone labels --></div>
      <div class="world-packets" aria-hidden="true"><!-- EdgePacket client parts, one per live edge --></div>
      <div class="world-nodes">
        <div class="node-at" style="--x:1605; --y:736">
          <article class="ag-node ag-node--tool" role="group" aria-label="tool://adr-retriever"
                   data-node-id="tool_adr_retriever" data-kind="tool" data-status="idle">
            <ToolNode node={node} />               <!-- server; spec 07 has the blueprint -->
            <NodeStatus slug="tool_adr_retriever" /><!-- client; writes data-status and the telemetry text -->
          </article>
          <div class="ag-io" aria-hidden="true">…</div>   <!-- always reserved -->
        </div>
        …
      </div>
    </div>
  </div>
</div>
```

- **One transform on one layer, and it is the camera's.** The layer is the world's own size in pixels with `transform-origin: 0 0`; the camera writes `translate(…) scale(…)` on it (spec 11, section 4). The width-step `--graph-scale` defaults of version 1 are gone, and so is the resize observer that refined them: there is nothing to fit, because the camera decides what is on screen. Because the whole layer scales, font size, padding, hairlines, radii and the packets' `offset-path` geometry all scale together.
- **The first paint, with no JavaScript, is the overview.** The server writes the overview's transform as an inline style on the layer, computed from `bounds` and a default viewport, so the world is framed before any script runs. The camera takes over on hydration and its first act is to retarget to the real overview. A visitor with JavaScript off sees the whole world, which is what rule 9 asks for.
- **The packets are in the world layer, not inside a node.** `offset-path: path("…")` takes its lengths in pixels and cannot be assembled from a `var()`, so the packet's path is the layout's own `d` string in world units, written into the stylesheet the server renders. A packet inside a node's `<article>` would be positioned against that node instead of the world. One packet per **live** edge; a static edge gets none.
- **The dot grid and the crosshairs belong to the frame, not to the scaled layer** (G-7). `main.shell` carries the `.canvas` dot grid, and the crosshairs are two 1px pseudo-elements on `.shell` in `--color-grid-crosshair`. Two reasons they moved out of `.graph-scale`: a hairline inside the scaled layer would be 0.54px at the smallest step and disappear, and rule 7's gradient carve-out names `--color-grid-dot` alone, so a crosshair drawn as a `linear-gradient` would fail the check. They are decoration either way and are not in the accessibility tree. `GraphView` draws neither.
- **Accessibility.** The SVG and the zone labels are `aria-hidden`. Each node is exposed as a `group` named by its URI (section 6), so a screen reader meets twenty-eight labelled groups; the ordered run of a run is the timeline (spec 03, R-6), not the world. A node that exists only to be inspected — an item chip, a check — is a plain `<button>` named by its URI (spec 11, section 6).
- **JavaScript off.** Every node renders at rest (`data-status="idle"`, a chip `data-lit="idle"`), every edge path and every zone is present, the grid is drawn, and the world is framed by the server's inline transform. G-4's "done when" is exactly this, checked with JavaScript disabled.

## 6. G-5 · Node components

One component per kind — the four of version 1 and the five of D-026 (`chip`, `check`, `output`, `registry`, `protocol`) — all Server Components. Spec 07 owns every measurement, colour and state style; spec 11 owns what each one shows and what it is derived from; this section fixes the markup contract they share.

```
<article class="node" role="group" aria-label={uri} data-node-id data-kind data-status style="--x --y --w --h">
  <header>  <h3>{label}</h3>  <p data-part="uri">{uri}</p>  </header>
  <p data-part="caption">{caption}</p>
  <p data-part="telemetry" data-telemetry>{server default}</p>
  {kind === 'agent' && <span data-part="phase-pill" data-phase="IDLE">IDLE</span>}
  {kind === 'tool' && tool === 'contact_dispatch' && <ApprovalPanel />}   {/* spec 03, R-4 */}
</article>
```

- The server renders the idle text of the telemetry line (the node's static caption, never a fabricated number — rule 3). The client part replaces it when an event supplies one.
- The phase pill has a **fixed width**, that of its longest value `AWAITING_APPROVAL`, so a phase change swaps text and colour inside a box that never moves.
- `data-phase` is on the **agent node only**; `data-status` is on every node. The evaluator's statuses are `idle`, `verified`, `failed` and `ungrounded` (spec 01, section 1.1.1): `verified` and `failed` are an evaluator status *and* an agent phase, and they are not interchangeable — the evaluator node has no phase and the agent node has no status.
- **Every node is an `<article role="group">` with `tabIndex={0}`, including an item chip and a check node.** Spec 11 section 6 asks for those two to be plain `<button>`s, because they exist to be inspected; G-5 built them that way, **measured it, and changed them back**, for two reasons that both have to be answered before the role changes:
  1. The inspector is spec 11's and is not built, so a `<button>` there opens nothing. A control that does nothing is the less honest role, not the more.
  2. As a `<button>` the chip **fails WCAG 2.5.3** and axe reports it as serious — `label-content-name-mismatch`, six chips on the idle page — because a control's accessible name must contain its visible text, and the name is the URI exactly (`adr://adr-002`), which does not contain the item's title. The rule does not apply to a `group`.

  So when the inspector lands, the role and the accessible-name contract below have to move together: a control named only by its URI cannot have a visible title.
- **The agent reserves its rail and every tool reserves its IN/OUT strip**, in the server HTML and in the layout's height, exactly as the contact node reserves its panel. Both are `aria-hidden`: the rail repeats the phase the pill already names, and the IN/OUT lines repeat the telemetry line.
- **The node's role is `group` and its accessible name is its URI, exactly** — `tool://adr-retriever`, not the label — because `docs/design/BRIEF.md` section 7.3's anatomy contract fixes both and spec 08 section 5.1 matches a board element to a page element by those two values.
- `data-part` names the elements inside a node that have no accessible name of their own, which is how spec 08 matches a board region to the page.
- **The approval panel is always in the layout** and always in the server HTML, hidden by CSS until `data-status="awaiting-approval"`. Its height is reserved by `layout.ts` (section 3), so revealing it changes no size (D-020), and focus can move to `APPROVE` without waiting for hydration.
- Every status in a kind's enum has a style. A kind can only be given a status from its own enum, which is a type error rather than a styling gap.
- **An item chip carries `data-lit`, not `data-status`, and the output node's status is the output slice's** (`idle`, `active`, `done`). A chip is never active, never errors and makes no call, and the output is a slice of run state rather than a node with calls (section 4.1), so neither borrows another kind's enum.
- **One client part per slice, and each renders the text it owns.** `src/components/graph/state/`: `NodeStatus` (a node's `data-status` and its telemetry line), `AgentState` and `AgentRail` (the phase, the pill, the footer, the rail), `ItemChipState` (`data-lit`), `CheckState` (a check's mark and detail), `ToolIoState` (the `IN` and `OUT` lines), `OutputState`. Each reaches the element above it with `closest()` from its own ref, never a document query, so a node rendered twice on a page — the component sheet — never has one part writing another node's attribute. `useAncestorAttribute` in `node-attribute.ts` is the one place that writes one.
- **A check node is one line** — its name and its mark — and it fits (ruling P15). The prototype puts the check's own `detail` beneath the name, clamped to two lines in a box that holds one, and cuts it mid-line. The detail is not lost: it is the evaluator's words and is already on the verdict node's telemetry line beside it, and spec 11 section 6's inspector shows it in full.
- **A coral state is coral *and* its icon *and* its words** (ruling P16, spec 07 section 3.7). `StatusIcon` puts the triangle on an errored tool, a failed or ungrounded verdict, a failed check and a `FAILED` or `ERROR` agent, and the hand on anything awaiting a human. Taking the colour away is not a fix for "coral alone": the icon and the words are what is added.
- **No margin on anything a node styles** (ruling P12). A node's title is an `<h3>` and its lines are `<p>`s, and the browser's default margins on those crushed the URI and the telemetry line to a few pixels on almost every node of the prototype. Tailwind's preflight already zeroes them here, so the application never showed it — which is why the reset is written down rather than left to a stylesheet that could be displaced, and why `tests/e2e/node-states.spec.ts` measures every line of every node on three pages rather than trusting it.

## 7. G-6 · Run choreography

All of it is CSS or WAAPI (D-010). Every token below is a name spec 07 section 2 defines; this spec states no value.

**Only four kinds of property animate anywhere in this project**: `transform`, `opacity`, colours, and `offset-distance`. Nothing animates a layout property — no `width`, `height`, `top`, `left`, `margin` or `padding` — which spec 09's choreography check enforces by reading each animation's keyframes.

| Moment | What happens | Mechanism | Tokens |
|---|---|---|---|
| run starts | Nodes that are not active dim; the agent node gains focus | CSS transition of `opacity` and `filter`, selected by `main[data-run="running"] .node[data-status="idle"]` | `motion.duration.dim`, `motion.easing.exit` |
| `tool-call` | A packet travels agent → node | `EdgePacket` sees `outbound` increase and runs one WAAPI animation of `offset-distance` from `0%` to `100%` | `motion.duration.packet`, `motion.easing.packet` |
| `tool-result` | A packet travels node → agent | the same, `100%` to `0%`, on `inbound` | `motion.duration.packet`, `motion.easing.packet` |
| `tool-result` with `sourceIds` | Each named item chip lights, in the result's order | CSS transition of colours and `transform` on `[data-lit]`, staggered | `motion.duration.status`, `motion.duration.stagger` |
| `eval-result` | Each check node takes its verdict, staggered | the same, on `[data-status]` | `motion.duration.status`, `motion.duration.stagger` |
| `block` | The output node lights and a packet travels agent → output | as `tool-call`'s packet, on the `output_answer` edge | `motion.duration.packet`, `motion.easing.packet` |
| any event | **The camera does not move.** The world is laid out to hold every run at the idle zoom (spec 11, §2.2) | — | — |
| every event | The next event waits for this one's choreography | **the pacer** (spec 11, section 5) | the choreography costs of spec 11 section 5.1 |
| any status change | The node's status style changes | CSS transition of colours on `[data-status]` | `motion.duration.status`, `motion.easing.standard` |
| `synthesis-start` | The agent's pill changes | CSS transition of `color` and `border-color` only, with the text swapped. **The pill has a fixed width — that of its longest value, `AWAITING_APPROVAL` — so nothing about it animates a size** | `motion.duration.pill` |
| `eval-result` | The evaluator node flashes its verdict, then takes the verdict style | a CSS animation of `opacity` and colour on the node | `motion.duration.eval-flash` |
| stage opens | **The one automatic camera move**: the agent's pin moves to the centre of the remaining area and the zoom follows, in one retarget. There is no separate graph shift | the camera's spring, outside CSS and WAAPI by name (spec 11 §4.5) | `motion.spring.camera.*`, settling inside `motion.duration.camera-settle-cap` |
| stage opens | The drawer itself | the one `motion` spring | `motion.spring.stage.*`, settling inside `motion.duration.stage-settle-cap` |
| idle | The heartbeat packet | section 11 | `motion.duration.heartbeat`, `motion.easing.packet`, at the heartbeat opacity |
| reduced motion | No packets, no heartbeat, no spring; statuses change at once; the run ends in the same final state | a `@media (prefers-reduced-motion: reduce)` block sets `animation: none` and `transition: none`, and `EdgePacket` and `IdleHeartbeat` return before animating | — |

- **Reduced motion is `animation: none` and `transition: none`, not a zero duration.** A zero-duration CSS animation still exists as a running animation and would be collected by the test, so the assertion "no animation with a duration above zero starts" would pass while the real assertion — that nothing animates — went unchecked. Removing the animation is what makes the check meaningful.
- **The packet's duration is one fixed token** (650 ms for both directions). It is not scaled by the edge's length: spec 09 compares the animation's duration with the token exactly, and a computed duration could not pass that comparison.
- **Sequenced steps use the derived delay tokens.** `motion.delay.after-<name>` is generated from each duration, so "the stage opens after the evaluator has flashed" is a token and not a number typed into a stylesheet.
- **One packet per counter increment.** `EdgePacket` keeps the last counter it drew in a ref and starts one animation on an increase, without queueing. The reducer makes repeated results idempotent (section 4.2), so a duplicate event cannot fire a second packet.
- **Opening the stage reframes the camera** rather than translating the layer by half the stage's width: the camera recomputes its target with `viewW` reduced by `size.stage-w` (spec 11, section 4.2). There is no `.graph-wrap`, no `GraphShift.tsx` and no scale observer any more — one layer, one transform, one writer. On mobile the stage is a bottom sheet and there is no camera at all.
- **Reduced motion makes the stage shift instant** (spec 11, §4.4). There is no other camera movement to switch off, because nothing else moves it.

G-6's "done when" is a browser test that collects every animation during a run and compares its duration and easing with the tokens, then runs the same interaction under reduced motion and asserts that no animation with a duration above zero started and the end state is the same (rule 8, spec 09's collector).

## 8. G-7 · Top strip

Server-rendered, one client part for the mode switcher.

| Region | Content | Source |
|---|---|---|
| Left | `agent://giorgi-shubitidze`, a status dot, and the runtime label | `registry.config.identity.uri`; the label from `publicEnv` (spec 06, section 1) |
| Centre | the mode switcher: `HUMAN UI`, `AGENT TRACE`, `MCP` | three buttons; the active one sets `data-mode` on the app root to `human`, `trace` or `mcp` |
| Right | the links from `config.links`, the `/resume` link, and the `Cmd+K` hint | `registry.config.links` (D-011) |

- Each mode's panel is in the HTML and shown by CSS, so switching mode needs no fetch and no hydration wait. `trace` is spec 03 R-5, `mcp` is spec 05 P-4. Until those two panels exist the tabs carry no `aria-controls`: pointing it at an id that is not in the page is a defect of its own.
- The runtime label is read from the environment, never a literal (rule 3). Spec 06 section 1 says what it is, why it is a build-time constant, and why the strip reads it through `runtimeLabel` rather than through `publicEnv`. When the variable is unset the strip prints `ONLINE` with no region, because a region nobody configured is not a measurement.
- The status dot reads `data-run`, so it has the same four states and no logic of its own: `idle` is `color-text-faint`, `running` `color-signal-agent`, `awaiting-approval` `color-signal-hitl`, `finished` `color-signal-eval`. `data-run` is on the app root, which is the strip's **sibling**, so the stylesheet reaches it with `body:has(.shell[data-run="…"]) .ag-strip .ag-dot` rather than by copying the attribute onto the dot. One attribute, one place (section 2), and the dot still holds no logic.
- The source tag is the mode badge of spec 03 section 2 and carries `data-part="mode-badge"`. Before a run there is no trace and no recording date, so the idle page's tag says `REPLAY` alone; R-1 gives it the full `REPLAY · recorded <date>` words.

## 9. G-8 · Command dock

Server shell, one client input.

- **Chips.** One `<button data-chip-id="<query-id>">` per `config.featuredQueries` entry, in config order, in tab order, each starting its run. A chip calls `startRun(id)` and nothing else; `src/components/replay/RunPlayer.tsx` is what registers the starter with `setRunStarter` (G-5) and plays `traces/<id>.json` through the player and the pacer. **Every featured query has a file**, the contact one included, so there is one path and not two: the contact sequence is a recording like the others (spec 03 section 5 drives what the stage then does with it). A missing or malformed file surfaces as a `run-error` through the loader, never as a throw.
- **How a trace reaches the browser.** `src/lib/replay/trace-modules.ts` globs `/traces/*.json` **without** `eager`, so each recording is its own lazy chunk: nothing is in the first load and a chip fetches the one run it plays. A glob rather than a list of literal imports, so adding a recording needs no edit and the queries are named in `agent.config.ts` alone. This is not the fixture hook's path: `tests/fixtures/` may not be imported at all (rule 19) and is served by a route that exists only under the end-to-end flag.
- **Prompt input.** Present always. Disabled when `config.features.livePrompts` is `false` (D-013), with the reason beside it as visible text, not a tooltip: live prompts are off and the chips play recorded runs. When live prompts are on (L-2), submitting posts to `/api/agent` (spec 04); the `LIVE` badge and the resting state are in spec 06 section 5.
- **While a run is in flight** (`data-run="running"`) the dock shows a cancel control, which cancels the player or aborts the fetch. **The chips stay enabled throughout, and a click restarts the run** (ruling P4, 2026-11-28, which supersedes this section's earlier "the input and the chips are disabled"): the restart path already exists, because a `run-start` with a new `runId` resets the state (section 4.2), and a dock that goes dead for the length of a run is the worse of the two. The prompt input's enabled state follows `config.features.livePrompts` alone and not `data-run`. While `data-run="awaiting-approval"` the run is waiting for the human and the way out is `APPROVE` or `DENY` (D-018); the chips are still live, and clicking one abandons the pending approval by starting a new run.
- **`Cmd+K`** (and `Ctrl+K`) **opens the command palette** (spec 11, section 9), which carries the prompt input's action as one of its items. It no longer focuses the input: one key reaches every run, node, decision, mode and camera setting instead of one field (D-026). The dock's `⌘K` hint reads as the palette's. `Esc` in the input blurs it; spec 03 section 3 owns what `Esc` does elsewhere.
- The listener is on `window` in one client component, added in an effect and removed on cleanup, and it does nothing when the event's target is already an input.

Edge cases: a chip clicked while its own run is playing restarts that run, because the new `run-start` carries a new `runId` (section 4.2). A chip whose trace file is missing shows a `run-error` through the normal path rather than throwing.

## 10. G-9 · Mobile timeline

`src/components/graph/MobileTimeline.tsx`, a Server Component, plus `TimelineSteps.tsx` for the live part.

- The markup is an `<ol>`, one `<li>` per step, rendered on the server with the config's nodes as the idle skeleton. Below 768px it is the view; at and above 768px it is present but visually hidden and is the accessible run log (spec 03, R-6). One markup, switched by a media query, so there is no hydration mismatch and no viewport check in JavaScript (rule 9).
- A step row carries the node label, its URI, its status and its telemetry line, from `useStepList()`.
- Steps appear in event order, which is the run's real order. The list grows; nothing is reordered after the fact.
- The stage on mobile is a bottom sheet (spec 03), and the graph shift does not apply.

## 11. G-10 · Idle heartbeat

`IdleHeartbeat.tsx`, a client component, rendered once inside the scaled layer.

- While `useAgentPhase() === 'IDLE'` and `config.features.idleHeartbeat` is true, it waits a jittered interval from the heartbeat tokens, picks one node at random, and runs one packet animation at the heartbeat opacity.
- It stops on any other phase: the effect's cleanup cancels the pending timer and the running animation.
- Under `prefers-reduced-motion: reduce` it does nothing at all — it checks the media query itself rather than relying on the stylesheet, so no timer runs and no animation is started.
- It writes nothing to the store. The heartbeat is not a run and produces no events, so nothing on screen claims a measurement (rule 3).

G-10's "done when" is a browser test that sees a heartbeat animation while idle and none after a chip starts a run.

## 12. How this is verified

| Claim | How |
|---|---|
| `layout.ts` is deterministic and browser-free | `tests/unit/layout.test.ts`: equal output for equal input, no overlapping boxes, every edge endpoint on a border, every zone containing its members, the reserved heights, and the derived nodes following the registry and the config. **It asserts no coordinate**: the world's positions are still being tuned, so a pinned number would have to be rewritten with every change to the one position table, and the relations are what must hold whatever that table says. The module imports nothing from `react` or the DOM, which rule 9's script checks. |
| Every event in the contract has a tested transition, and the table is total | `tests/unit/reducer.test.ts`, one case per row of section 4.2, listed by event name and guard. G-3's "done when". |
| Two calls to one node both land | the same suite, with the first result arriving after the second call; `dropped` stays at zero. |
| A duplicate result fires no second packet | the same suite asserts `edges[e].inbound` does not increase. |
| `text-delta` changes nothing | the same suite, asserted by object identity. `block` no longer qualifies: since D-026 it moves the output slice and nothing else (section 4.2), which the same suite asserts node by node and edge by edge. |
| The item chips, the check rows, the focus and the waterfall are derived from events alone | the same suite: `sourceIds` light exactly the ids a result named, each `eval-result` check writes its own row with its own `detail`, the focus is the overview when idle and after `run-finish`, and the waterfall lists each call with the `atMs` and `durationMs` the run recorded. |
| The contact run's events after `run-finish` are accepted, and nothing else is | the same suite: `approval-response` then `tool-result` move the phase to `VERIFIED`; `tool-error` instead moves it to `FAILED`; `approval-response` with `approved: false` leaves the phase `VERIFIED` and the node `denied`; a `tool-call` after `run-finish` is ignored and `dropped` stays at zero. |
| The world is complete in the HTML with JavaScript off | `tests/e2e/world.spec.ts` with `javaScriptEnabled: false`: every node of every kind, counted by kind from the same `layout()` the page renders from, each named by its URI and idle; every edge path byte-identical to the layout's own `d`; every zone bracket, label and packet track; and a transform from the width step. G-4's "done when". |
| The world fits its canvas at any width, with type and packets scaling too | the same suite at 1440 and 1280: **every node box and zone label** is inside the canvas — the check is on the content, not on the `.world` layer, which is the whole coordinate space and is larger than what it holds — nothing overflows the document sideways, and `.shell` and `.shell__graph` both compute `overflow: clip`. The width-step default is checked with JavaScript disabled, the observer with it on. `tests/unit/world-fit.test.ts` checks the arithmetic: the pin is the agent's body centre, every node is inside the free area, a zoom change slides nothing, the zoom stays between its bounds, and the frame equals the prototype's measured one at 1440 × 900. |
| Below 768px the world is not shown and the timeline slot is | the same suite at 390 × 844. |
| The camera, the pacer, the inspector, the palette, the opening sequence and the reading view | spec 11 section 11. Not this spec's checks. |
| Every node reacts to the store by status | `tests/e2e/node-states.spec.ts`, reaching each state through the fixture hook: `adr-run` ends `VERIFIED` with its two nodes `done`, the evaluator `verified`, the four checks `pass` with their own details, exactly the chips the results named `lit` and the untouched tools still `idle`; `eval-fail-run` ends `FAILED` with grounding failed and the other three passed; `contact-run` ends `AWAITING_APPROVAL`; `tool-error-run` puts its tool in `error` and the run goes on; `pause=1` is mid-flight. A memory node's line is the result's own `itemCount` and `durationMs`, a tool's `IN`/`OUT` the call's own input and summary, the agent's footer `run-finish`'s own totals. G-5's "done when". |
| No line of text on a node is crushed, clipped or too small | the same suite, on the idle world, a finished run and the component sheet: every `h1`–`h4`, `p` and `span` inside every node is measured for its font size, whether its own box is shorter than one line of it, whether it is wider than its box without an ellipsis to say so (ruling P15), whether the node's content overflows the box its size token gives it, and its size after the world's zoom. Ruling P12's floor holds for every reading line — the 11px telemetry line renders at 8.99px at the default frame — with one exclusion the suite names and bounds: the 10px `type.mono-badge` of the agent's role badge and phase pill, which is the design system's and F-7's to raise. |
| Nothing is laid under the dock at any width | `tests/e2e/world.spec.ts` at 768, 900, 1024, 1099, 1440 and 1920, each with a short viewport: no node box and no zone label intersects the dock, and nothing overflows sideways (ruling P14). |
| A query chip plays a committed recording | the same suite: a click on `adr-tradeoffs` reaches `data-run="finished"` and `data-phase="VERIFIED"`, and the mode badge says `sample run` rather than a date. |
| Each node state matches its board region | spec 08's board comparison, per state, from `/e2e/states` (D-021). Not this spec's check. |
| Animation durations and easings equal the tokens, and reduced motion ends in the same state | `tests/e2e/motion.spec.ts` using spec 09's collector (rule 8): every collected animation's duration and easing equals its token, and under reduced motion no animation with a duration above zero starts. G-6's "done when". |
| No animation touches a layout property | spec 09's choreography check reads each collected animation's keyframes and allows only `transform`, `opacity`, colours and `offset-distance`; the pill's `color` and `border-color` pass, a `width` would fail. |
| The runtime label is never a hard-coded string | rule 3's script, plus `tests/e2e/strip.spec.ts` asserting the label changes when the variable changes between builds. |
| Every chip is reachable by keyboard and starts its run | `tests/e2e/keyboard.spec.ts`: tab to each `[data-chip-id]`, `Enter`, assert a `run-start` reached the store through the trace view. G-8's "done when". |
| A run on a phone viewport shows every step in order | `tests/e2e/mobile-timeline.spec.ts` at 390×844, comparing the list's text order with the fixture's event order. G-9's "done when". |
| The heartbeat starts when idle and stops on run start | `tests/e2e/heartbeat.spec.ts` using the same collector. G-10's "done when". |
| The attributes of section 2 are the ones the page actually carries | `tests/e2e/attributes.spec.ts` asserts each attribute exists with a value from its list, in the idle state and in one paused run state. Specs 03, 07, 08 and 09 select on nothing else. |
