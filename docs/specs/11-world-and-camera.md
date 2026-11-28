# 11 — World, camera and depth

Serves: **G-11** camera and minimap, **G-12** explorable graph and inspector, **G-13** opening
sequence, **G-14** command palette, **R-7** sequence, code-compare and waterfall blocks, **R-8**
reading view; and the world half of **G-2** layout, **G-3** reducer, **G-4** graph view and **G-5**
node components.
Relies on: **D-026** (this design, version 2), **D-012** as amended by it (our own HTML and SVG
view, now with pan and zoom), **D-020** as amended by it (the single scaled layer is the camera's
layer), **D-010** as amended by it (the camera is the second exception to "CSS or WAAPI"),
**D-001** (one union, pure reducer), **D-002** (memory reads are tool calls), **D-016**
(`SAMPLE` on sample content), **D-018** (contact is draft then approve), **D-021** (two test-only
routes).

Spec 02 owns the shell, the reducer's table and the attribute list; spec 03 owns the stage, the
replay player and the fixtures; spec 07 owns every token, component and choreography row. This spec
owns the world's geometry, the camera, the pacer, and the four surfaces version 2 adds. Where it
names a number, that number is a token of spec 07 section 2 unless it is a world coordinate, and
world coordinates live here and in `layout.ts` only.

## 1. What version 2 changes

Version 1 was nine nodes on one screen, fitted by one scale. The owner looked at it and asked for
"more complex in general, and canvas style where the view follows the request from the agent to
nodes and back" (D-026). So:

| Version 1 | Version 2 |
|---|---|
| nine nodes, a radial layout inside the viewport | twenty-eight nodes in a 2600 × 1600 world, seven labelled zones (section 2) |
| one `transform: scale()` fitting the whole graph | a camera: a translate **and** a scale on the same single layer (section 4) |
| no pan, no zoom | pan and zoom, with following paused while the visitor steers (section 4.6) |
| the graph is the whole view | the graph is a view **into** a world, with a minimap (section 4.7) |
| a node shows a status and a telemetry line | every node is inspectable, and ten item chips and four check nodes are derived rather than configured (sections 3 and 6) |
| five blocks | eight: a sequence diagram, a code comparison and the run waterfall (section 7) |
| the page is there when it loads | an opening sequence, once per tab, skippable (section 8) |
| `⌘K` focuses the dock | `⌘K` opens the command palette, which contains the dock's action (section 9) |
| the stage is the only panel | the stage, plus a reading view for one decision at length (section 10) |

What has **not** changed: nothing on screen is invented. An item chip lights because a
`tool-result` listed its id in `sourceIds`; a check node changes because an `eval-result` carried
that check; the waterfall's bars are placed by the events' own `atMs` offsets. There is still no
graph library, and the reducer is still the only writer of graph state.

## 2. The world

`src/lib/graph/layout.ts` (G-2) grows a world. It is still a pure function of the config, still
free of browser APIs, and still the single source of every coordinate; the camera reads its output
and never computes a position of its own.

```
GraphLayout = {
  world:  { w: 2600; h: 1600 }              // design units
  nodes:  readonly WorldNode[]
  edges:  readonly WorldEdge[]
  zones:  readonly { label: string; x0: number; y0: number; x1: number; y1: number }[]
  bounds: { x0: number; y0: number; x1: number; y1: number }   // the content box, section 2.4
}

WorldNode = {
  slug: string; kind: NodeKind
  cx: number; cy: number        // the centre of the node's body
  w: number;  bodyH: number     // the body, from the size tokens
  below: number                 // space always reserved under the body (rail, IN/OUT, approval)
  h: number                     // bodyH + below
  x: number; y: number          // cx - w/2, cy - bodyH/2 — the top-left of the body
}

WorldEdge = { id: string; from: string; to: string; kind: EdgeKind; live: boolean; d: string }
```

`NodeKind` gains `chip`, `check`, `output`, `registry` and `protocol` to the four of version 1.
`EdgeKind` is `memory`, `tool`, `eval`, `output` or `static`. **`live`** is the one flag that
matters at run time: a live edge can carry a signal packet and has an entry in the reducer's
`edges`; a static edge is drawn and never animates. There are eight live edges — three memory, four
tool, one output — and twenty-one static ones.

### 2.1 Every node

The agent is at 1270, 850 and every other position is absolute, not relative to it. Sizes are the
size tokens of spec 07 section 2.2; `below` is reserved in every status, so no status change and no
approval moves anything (D-020).

| slug | kind | centre | body w × h | reserved below |
|---|---|---|---|---|
| `agent_giorgi` | `agent` | 1270, 850 | 280 × 140 | 36 · the rail |
| `memory_enterprise_ecommerce` | `memory` | 870, 680 | 220 × 84 | — |
| `memory_solutions_architecture` | `memory` | 830, 850 | 220 × 84 | — |
| `memory_ai_harnesses` | `memory` | 870, 1020 | 220 × 84 | — |
| `chip_adr_001` | `chip` | 470, 628 | 168 × 40 | — |
| `chip_adr_002` | `chip` | 470, 680 | 168 × 40 | — |
| `chip_case_checkout` | `chip` | 470, 732 | 168 × 40 | — |
| `chip_adr_005` | `chip` | 470, 798 | 168 × 40 | — |
| `chip_case_platform` | `chip` | 470, 850 | 168 × 40 | — |
| `chip_stack_pg` | `chip` | 470, 902 | 168 × 40 | — |
| `chip_adr_003` | `chip` | 470, 942 | 168 × 40 | — |
| `chip_adr_004` | `chip` | 470, 994 | 168 × 40 | — |
| `chip_case_harness` | `chip` | 470, 1046 | 168 × 40 | — |
| `chip_stack_aisdk` | `chip` | 470, 1098 | 168 × 40 | — |
| `tool_nextjs_stack` | `tool` | 1670, 650 | 210 × 76 | 34 · IN/OUT |
| `tool_adr_retriever` | `tool` | 1710, 780 | 210 × 76 | 34 · IN/OUT |
| `tool_github_inspector` | `tool` | 1710, 910 | 210 × 76 | 34 · IN/OUT |
| `tool_contact_dispatch` | `tool` | 1670, 1040 | 210 × 76 | 34 + 48 · IN/OUT and approval |
| `eval_engineering_standards` | `evaluator` | 1270, 1050 | 240 × 72 | — |
| `check_schema` | `check` | 1009, 1280 | 150 × 56 | — |
| `check_grounding` | `check` | 1183, 1280 | 150 × 56 | — |
| `check_tool_use` | `check` | 1357, 1280 | 150 × 56 | — |
| `check_completion` | `check` | 1531, 1280 | 150 × 56 | — |
| `output_answer` | `output` | 2180, 850 | 240 × 84 | — |
| `registry_content` | `registry` | 870, 330 | 240 × 72 | — |
| `proto_mcp` | `protocol` | 1330, 190 | 240 × 64 | — |
| `proto_llms` | `protocol` | 1640, 190 | 240 × 64 | — |
| `proto_markdown` | `protocol` | 1950, 190 | 240 × 64 | — |

Every one of these is computed, not typed:

- **Memory clusters** sit at the agent's centre plus `(-400, -170)`, `(-440, 0)`, `(-400, +170)`,
  in the config's `order`.
- **Item chips** stand in one column at `cx` 470, spaced 52 apart and centred on their cluster's
  `cy`: chip *i* of *n* is at `cy + (i - (n - 1) / 2) * 52`. A cluster with one item puts it on the
  cluster's own centre line.
- **Tools** sit at the agent's centre plus `(+400, -200)`, `(+440, -70)`, `(+440, +60)`,
  `(+400, +190)`, in `order`. The contact tool is last by configuration, not by position.
- **The evaluator** is directly below the agent (same `cx`), so its edge leaves the agent
  vertically.
- **Checks** are a row at `y` 1280, centred on the agent's `cx`: check *i* of four is at
  `cx + (i - 1.5) * (150 + 24)`, which is 24 units of gutter between 150-wide nodes.
- **Protocols** are a row at `y` 190 starting at `x` 1330, 310 apart.
- **The registry, the output node and the world's size** are constants of the layout.

Adding a memory item, a tool or a protocol therefore needs no layout edit — the columns and rows
recompute from the count, exactly as version 1's arcs did.

### 2.2 Zones

A zone is a label and a box, drawn as four corner brackets and one mono label 18 units above the
box's top-left corner (spec 07, the `ZoneLabel` component). Zones are `aria-hidden` decoration: the
nodes carry the meaning.

| label | box |
|---|---|
| `memory://` | 350, 575 – 1040, 1150 |
| `registry` | 720, 265 – 1020, 395 |
| `protocols` | 1180, 140 – 2110, 240 |
| `agent` | 1100, 755 – 1440, 990 |
| `tool://` | 1540, 585 – 1840, 1180 |
| `eval://` | 920, 1000 – 1620, 1340 |
| `artifact://` | 2030, 795 – 2330, 905 |

### 2.3 Every edge

The edge from the agent to a node is named by that node's slug, as in version 1, so the reducer
finds a `tool-call`'s edge by `nodeSlug` and nothing else. Every other edge carries a prefix.

| id | from | to | kind | live |
|---|---|---|---|---|
| `<cluster slug>` ×3 | `agent_giorgi` | the cluster | `memory` | yes |
| `<tool slug>` ×4 | `agent_giorgi` | the tool | `tool` | yes |
| `output_answer` | `agent_giorgi` | `output_answer` | `output` | yes |
| `eval_engineering_standards` | `agent_giorgi` | the evaluator | `eval` | no |
| `<chip slug>` ×10 | the chip's cluster | the chip | `memory` | no |
| `e_<check slug>` ×4 | the check | the evaluator | `eval` | no |
| `reg_<cluster slug>` ×3 | `registry_content` | the cluster | `static` | no |
| `p_<protocol slug>` ×3 | `registry_content` | the protocol | `static` | no |

Twenty-nine edges. Path geometry, unchanged in spirit from version 1 and rounded to one decimal so
a layout snapshot compares exactly:

- **Vertical** when the two centres differ by less than 40 units in `x` (the agent to the evaluator,
  a check to the evaluator): the path leaves the source's bottom edge — **below its reserved space**
  — and enters the target's top edge, with both control points offset 40 units along `y`.
- **Horizontal** otherwise: it leaves the source's left or right edge at
  `cy + clamp(dy * 0.2, ±(bodyH / 2 - 16))` and enters the target's edge at the target's `cy`, with
  control points offset `min(140, |ex - sx| * 0.55)` along `x`. That is what makes an edge leave the
  agent horizontally and arrive level.

### 2.4 Bounds, and what they are for

`bounds` is the box of every node's full height, which is **386, 158 – 2300, 1308**: the chips'
left edge, the protocols' top edge, the output node's right edge and the checks' bottom edge. It is
not the world box: the world is 2600 × 1600 and the content sits inside it with a margin, so a
camera move near an edge does not run out of canvas.

Nothing scales the world to fit a container any more. `bounds` exists for exactly two readers: the
camera's overview (section 4.3) and the minimap (section 4.7).

### 2.5 What to build

`layout.ts` returns the structure above from `registry.config`, importing every size from
`src/lib/motion/tokens.ts`. `GraphView` renders one world layer holding, in order: the edge SVG
(`viewBox="0 0 2600 1600"`), the zone brackets inside that SVG, the zone labels, the packet layer,
and the nodes as absolutely positioned boxes at `--x` / `--y`. The layer's size is the world's, in
pixels, with `transform-origin: 0 0`; the camera sets its `transform` (section 4).

**Edge cases.** A cluster with no items contributes no chips and no chip edges. A config with one
memory cluster still draws the `memory://` zone, around the one cluster. Two nodes with the same
`order` keep config order. The world's size is a constant, so a config with more nodes than fit
would overlap — `layout.ts` therefore asserts that `bounds` is inside the world and fails the build
with the node that broke it, rather than drawing an overlap.

**Verified by** `tests/unit/layout.test.ts`: a committed snapshot of the whole structure for the
shipped config; equal output for equal input; no two node boxes overlap; every edge's endpoints lie
on the boundary of its two boxes; `bounds` equals the table above; adding an eleventh item adds one
chip and one chip edge and moves only that cluster's chips; the contact node's `h` is
`node-tool-h + tool-io-h + contact-panel-h`.

## 3. The chips and the checks are derived

Neither is in `agent.config.ts`, and neither can be.

**Item chips** come from the content registry: one chip per item of each memory cluster, in the
cluster's own item order, with the item's `id` as its label's first line and the item's `short`
title as its second. The chip's slug is `chip_` plus the id with every `-` replaced by `_`; its
accessible name is `<kind>://<id>`. So the chips are a picture of what the corpus actually holds —
add an ADR to `content/` and a chip appears, with no config and no layout edit.

**Check nodes** come from the evaluator's check list: one node per check the evaluator runs, in its
own order, `schema`, `grounding`, `tool-use`, `completion` (D-019). The slug is `check_` plus the
name with `-` replaced by `_`; the accessible name is `check://<name>`. The evaluator is the single
source: a fifth check would appear as a fifth node, and a check removed there disappears here.

**Why this matters.** A chip that lit from a list typed into the config would be decoration, and the
first rule of this project is that it is not. Both derivations are a function of data the build
already validates, so the only way to get a chip or a check on screen is to have the item or the
check.

**Verified by** `tests/unit/layout.test.ts`: the chip slugs equal the registry's item ids
transformed, in cluster order; the check slugs equal the evaluator's exported check names; a test
that adds an item to a fixture registry and asserts a chip appears with no other change.

## 4. The camera

One camera, one layer, one spring. `src/lib/graph/camera.ts` holds the maths (pure, unit-testable)
and `src/components/graph/Camera.tsx` holds the one `requestAnimationFrame` loop.

### 4.1 State

```
Camera = { x: number; y: number; z: number }   // translate, then scale, on the world layer

CameraState = {
  mode:     'frame' | 'track' | 'off'   // 'frame' is the default
  paused:   boolean                     // true after a manual pan or zoom, until a run or RECENTER
  touched:  readonly string[]           // the slugs this run has touched, in event order
  target:   Camera
  current:  Camera
  velocity: { x: number; y: number; z: number }
}
```

`current` is what the layer wears; `target` is where the spring is going; `velocity` is what makes a
retarget continuous. `touched` is the camera's own memory of the run and is reset by `run-start`.

The shell carries `data-follow` with the mode, so the view control and the CSS agree on one value.

### 4.2 The view the camera may use

```
viewW = shell.clientWidth - (stage open and not mobile ? size.stage-w : 0)
viewH = max(200, shell.clientHeight - size.dock-band-h)
```

`size.dock-band-h` is 176 px: **the camera never aims into the band the dock occupies.** Without
that subtraction every framing move centres its subject behind the dock, which is exactly where a
visitor is not looking.

### 4.3 The framing rule

For a box in world units and a padding `p`:

```
z = clamp(min(viewW / (boxW + 2p), viewH / (boxH + 2p)), floor, value.camera-max-scale)
x = viewW / 2 - boxCx * z
y = viewH / 2 - boxCy * z
```

`floor` is `value.camera-run-min-scale` (0.6) while a run is in progress and
`value.camera-min-scale` (0.16) otherwise. `p` is `value.camera-padding` (160) unless a caller names
another. **The overview** is this rule over `bounds` with `p` 60, which is where the camera rests
when nothing is running. **The overview shifted for the stage** is the same box recomputed with the
narrower `viewW`, so opening the stage reframes rather than translating blindly.

### 4.4 FRAME — an expanding frame

FRAME is the default mode and it does not shuttle. The camera frames the union of the agent and
**every node this run has touched so far**, and that union only grows:

1. `run-start` sets `touched` to `[agent]` and targets the agent alone, padded.
2. Every later event appends the nodes it touched (section 4.5) and targets the union of their
   boxes with the agent's.
3. The frame therefore **never returns to the agent between calls**: once a memory cluster is in
   the frame it stays in it for the rest of the run.
4. **Zoom only decreases during a run.** A new target's `z` is `min(z_target, z_current)`, clamped
   into `[camera-run-min-scale, camera-max-scale]`. A later call can only widen the view.
5. `run-finish` settles to the overview shifted for the stage, which is the one move of a run that
   may zoom out past `camera-run-min-scale`.

That is the whole mode. The old design's "out to the node, back to the agent" is what the owner saw
as jumping, and an expanding frame removes the mechanism rather than slowing it down.

### 4.5 Which nodes an event touches

The reducer derives this, in the same pass that derives everything else, and puts it in
`state.focus = { kind, slugs, at }`. The camera reads `focus` and nothing else, so what the camera
does is a function of events (spec 02, section 4.1).

| Event | `focus.slugs` |
|---|---|
| `run-start` | the agent |
| `tool-call` | the agent and the called node |
| `tool-result` | the agent, the node, **and every chip whose id the result listed in `sourceIds`**, in that order |
| `tool-error` | the agent and the node |
| `approval-request` | the agent and the contact node |
| `approval-response` | the agent and the contact node |
| `synthesis-start` | the agent |
| `block` | the agent and `output_answer` |
| `eval-result` | the evaluator, every check the event carried, and the agent |
| `run-finish` | empty — the camera goes to the overview |
| `run-error` | the agent |
| `text-delta` | unchanged, by reference: it touches nothing (rule 2) |

### 4.6 The spring, and manual input

**One critically damped spring, advanced in one `requestAnimationFrame` loop over `x`, `y` and `z`
together.** Critically damped means `damping = 2 * sqrt(stiffness * mass)`: it approaches the target
and stops, with no overshoot and so no reversal. A new target **retargets the same spring and keeps
its velocity**, which is why a run that touches four nodes is one continuous movement rather than
four moves. It settles inside `duration.camera` (900 ms), which is a **cap on a move, not an
animation duration**.

The spring's parameters are `spring-camera-stiffness`, `spring-camera-damping` and
`spring-camera-mass`. Their values come from prototype v3 and are added to
`design/source/design-system/tokens.json` by G-11; until then the camera is unimplemented, which is
why G-11 is the task that both receives the numbers and builds the loop.

**This is the second exception to "all choreography is CSS or the Web Animations API" (D-010), after
the stage spring.** A camera retargeted mid-flight cannot be expressed as a WAAPI animation with a
duration and an easing, so it is not one, and `document.getAnimations()` will not show it. Section
11 says how it is verified instead: by end state, by settle time, and by a smoothness check.

**Manual input pauses following.** A pointer drag on the canvas pans the camera directly and, on
release, carries **light inertia** — the drag's final velocity continues into the spring and decays
through the same damping, so letting go does not stop dead. A wheel or pinch zoom is smoothed
through the same spring and **anchored at the cursor**: the world point under the pointer stays
under the pointer. Either one sets `paused: true` and cancels the move in flight. A drag that moves
less than 3 px is a click, not a pan, and does not pause anything.

While `paused`, no event moves the camera. It is cleared by the next `run-start` and by RECENTER.

**RECENTER** clears `paused` and targets the overview. It is a control in the view control
(section 4.7), an item in the command palette, and nothing else: there is no gesture for it.

### 4.7 The view control and the minimap

The **view control** is a small floating group in the canvas's top-left: the three follow modes as
`aria-pressed` buttons — FRAME, TRACK, OFF — and RECENTER. TRACK and OFF are options here and
nowhere else; FRAME is pressed when the page loads.

- **TRACK** rides the packet: the camera's target follows the point at the current `offset-distance`
  along the active edge's own path, at a fixed zoom, through the **same spring and the same pacer**,
  and on arrival retargets to the agent and the node together. It is the literal reading of "the
  view follows the request from the agent to nodes and back", and it is an option rather than the
  default because it is the version that moves most.
- **OFF** is the overview and stays there. Events do not move the camera at all.

The **minimap** is the world at `size.minimap-w` with the camera's rectangle on it (spec 07, the
`Minimap` component). It is `aria-hidden`, hidden below 768 px, hidden in `trace` and `mcp` mode,
and it moves with the camera frame by frame rather than animating.

### 4.8 Reduced motion, mobile, and the stage

- **`prefers-reduced-motion: reduce`: the camera does not move.** It is set once to the overview and
  stays there for the whole session — not a faster move, no move. The visitor can still pan and zoom
  by hand (a deliberate action is not motion done to them), and that still pauses following, which
  changes nothing because nothing was following. The minimap's rectangle still tracks what is on
  screen.
- **Below 768 px there is no camera.** The canvas, the view control and the minimap are not
  rendered; the vertical timeline is the view (spec 02, section 10). The world is still in the HTML,
  because the server renders one markup for both.
- **Opening the stage** recomputes the overview with the narrower `viewW` and retargets. There is no
  separate "graph shift" transform any more: the shift *is* a camera move, so
  `motion.duration.graph-shift` now times the stage drawer's companions and the reading view, and
  the world layer's transform is the camera's alone (D-020, as amended).

### 4.9 What to build

`camera.ts` exports pure functions — `frameFor(box, view, padding, floor)`, `overview(bounds,
view)`, `boxOf(slugs, layout)`, `step(state, dtMs, spring)` — and holds no DOM. `Camera.tsx` owns
the loop, the pointer and wheel handlers, `data-follow`, and the minimap's rectangle. It writes
`transform` on the world layer and nothing else, so one property on one element is the whole
rendering of the camera.

**Edge cases.** A resize recomputes the target and, while not `paused`, retargets without animating.
A box of one node still gets `camera-padding`, so a single node does not fill the screen. An empty
`focus.slugs` list means the overview. A `focus` naming a slug the layout does not have is ignored,
not an error. A second `run-start` while a move is in flight keeps the velocity, so a visitor who
clicks two chips in a row sees one continuous movement.

## 5. The pacer

A run is a sequence of moments, and moments that overlap read as noise. **A pacer sits between the
event source and the reducer** and releases each event no sooner than the previous event's
choreography has finished.

```
createPacer(opts: {
  apply: (event: AgentEvent) => void
  steps: Readonly<Record<AgentEvent['type'], number>>
  signal?: AbortSignal
}): { push(event: AgentEvent, sourceDelayMs: number): void; drain(): Promise<void> }
```

- Every source feeds it: `playTrace`, `playContactSequence` and the live adapter (spec 03 section 1,
  spec 04). Nothing calls `store.apply` directly any more.
- An event is released at `max(the source's own delay, the previous release + steps[previous
  event's type])`. The replay player's gap cap (1.2 s) still applies to the source's side, so the
  pacer's step is a **minimum** and the recorded pause is a maximum.
- **The pacer changes when things are shown, never what is shown.** Every duration, token count and
  offset on screen is still the recorded or measured one (rule 3). The trace view's `t` column is
  the event's own `atMs`, not the time the pacer released it, and the waterfall is laid out from
  `atMs` too.
- Target: a featured run reads as one gesture over roughly **8 to 12 seconds at 1×**.
- Cancel aborts the pending release and emits nothing more; the store keeps the state the run
  reached.

### 5.1 The steps

Each step is a named token; **the values come from prototype v3** and are added to `tokens.json` by
G-11 together with the camera spring. They are derived from the motion tokens — a step is the
choreography it waits for, not a number chosen freely — and the table says which.

| Token | Waits for | Value |
|---|---|---|
| `pace-run-start` | the dim and the first camera move | from prototype v3 |
| `pace-tool-call` | the pill, then the packet out | from prototype v3 |
| `pace-tool-result` | the packet back, the status change, and the chip stagger where chips lit | from prototype v3 |
| `pace-synthesis-start` | the pill | from prototype v3 |
| `pace-text-delta` | nothing in the graph; the stage's own typing | from prototype v3 |
| `pace-block` | the output packet and the block's fade | from prototype v3 |
| `pace-approval-request` | the status change, the panel's fade and focus moving | from prototype v3 |
| `pace-eval-result` | the four checks' stagger | from prototype v3 |
| `pace-run-finish` | the verdict flash, then the stage and the camera | from prototype v3 |

**Edge cases.** A `text-delta` storm is paced by its own step, which is the smallest; the pacer does
not coalesce events, because the trace view must show each one. An event the reducer drops still
takes its step: the pacer is upstream of the reducer and does not know. Under reduced motion the
steps still apply — pacing is not motion, and a run that fired every event at once would be
unreadable with or without animation. `steps` all zero is how a unit test replays a whole trace
synchronously.

**Verified by** `tests/unit/pacer.test.ts` with fake timers: a source that pushes ten events with
zero delay releases them at the step boundaries; a source delay longer than the step wins; an abort
mid-run releases nothing further; `steps` all zero releases everything in one tick. And
`tests/e2e/pacing.spec.ts`: the `adr-run` fixture's wall-clock time from `run-start` to `run-finish`
is between 8 and 12 seconds at 1×.

## 6. The explorable graph

Every node in the world is a control. Click it, or press Enter or Space on it, and the stage shows
what it is (spec 07, the `Inspector` component).

- **Markup.** A node whose only purpose is to be inspected — an item chip, a check — is a plain
  `<button>`, **with no `role` override**, so its role is `button`; every other node stays an
  `<article role="group">` with `tabIndex={0}`. Both carry the node's URI as their accessible name,
  exactly as in version 1, so spec 08 still matches by role and accessible name — it is only the
  role that differs for those two kinds, and `button` is the honest one. (The prototype wrote
  `role="group"` on those buttons, which takes a control's semantics away from it and which the
  project's own lint rules reject; it is not copied.)
- **What each kind shows** is the `Inspector` README's list: a cluster lists its items as chips that
  inspect in turn; a chip shows the item itself with a **Read** button into the reading view; a tool
  shows its name, its input and output signatures, its status and this run's `IN` / `OUT`; a check
  shows what it compares and this run's detail; the evaluator shows all four; a protocol node shows
  its one copyable snippet; the registry lists the clusters and their counts; the output node shows
  the block count; the agent shows the identity and its footer.
- **Before a run** every run-derived field says so in words — `Not run yet.`, `—` for an unfilled
  `IN` line — and never a zero (rule 3).
- **Hover peek.** Hovering a node shows a one-line preview beside it: the item's kind and title, the
  tool's name and input signature, the check's sentence, the cluster's item count and caption.
  It is `aria-hidden`, animates `opacity` only, and carries nothing that is not also in the node or
  its inspector — a hover is never the only way to learn something.
- **Keyboard.** Tab order follows the DOM, which is the layout's node order: the agent, the
  clusters, their chips, the tools, the evaluator, the checks, the output node, the registry, the
  protocols. Enter or Space inspects. `Esc` closes the reading view if it is open, else the stage,
  and does neither while an approval is pending (spec 03, section 3).
- **Inspecting pauses following** and frames the inspected node, so the thing being read about is
  the thing on screen. The next run clears it.

**Edge cases.** Inspecting while a run plays is allowed and does not cancel the run: the run keeps
driving the graph, the camera stays where the inspection put it, and `run-finish` replaces the
stage's content with the answer. A chip for an item whose kind has no inspector body shows the
item's title and its id and says nothing else.

## 7. Three more blocks

Two are blocks a tool's output produces, through the registry, exactly like the other five (D-003);
the third is a view of the run itself.

| Block | Where its data comes from |
|---|---|
| `sequence-diagram` | the ADR's own `sequence` field: `lanes` (participant names) and `steps` (`from` and `to` as lane indexes, and a `label`). Validated by its own schema and carried by the block, so the diagram cannot be drawn from anything the corpus does not hold. |
| `code-compare` | the ADR's `naive.code` and `enterprise.code`, with the two variant labels. The same two strings the ADR card's variants show, so the block and the card cannot disagree. |
| the run waterfall | **not a block**: the run's own events. One row per `tool-call`, placed at that event's `atMs` over `run-finish.totalMs` and sized to its `tool-result`'s or `tool-error`'s `atMs`, with the measured `durationMs` beside it where the result carried one. |

The waterfall renders at the foot of the stage once `state.finished` is true, and only when the run
had at least one tool call and a `totalMs`. The two new blocks join `UiBlockSchema`, which is spec
01's; R-7 adds them there and to the block registry, and adds the `sequence` and `code` fields to
the ADR schema.

**Edge cases.** A sequence with two lanes draws two lanes; the SVG's width is the lane count times
118, in a horizontally scrollable wrapper, so four lanes in the 520 px stage scroll rather than
shrink. A code comparison stands in one column in the stage and two in the reading view, by a rule
on the container (spec 07 section 3). A call still open at `run-finish` gets a minimum-width bar at
its start offset. A run with no tool call renders no waterfall at all.

**Verified by** `tests/unit/blocks.test.tsx` per block; `tests/unit/waterfall.test.ts` asserting
each bar's left and width against `tests/fixtures/adr-run.json`'s own offsets and that an errored
call is marked; spec 08's region comparison for `block-sequence`, `block-code` and
`block-waterfall` from `/e2e/states`.

## 8. The opening sequence

Once per tab, skippable, and off under reduced motion.

1. The camera starts framed on the agent alone. The world's nodes and edges are at `opacity: 0`.
2. A centred title — the owner's name, one line of role, and `Press any key to skip` — fades in over
   `duration.graph-shift`.
3. The nodes fade in **in order of their distance from the agent**, 34 ms apart, and the edges 20 ms
   apart behind them, so the world assembles outward from the thing it is about.
4. After 700 ms the camera begins one move to the overview, over 1400 ms — the one camera move in
   the project longer than its cap, because it is an establishing shot and not a reaction.
5. At 2600 ms the title fades out and the sequence ends.

**Skipping.** Any key, and any pointer down on the canvas, ends it at once: the title goes, every
node and edge is set to full opacity, and the camera moves to the overview over the ordinary cap.
Nothing is left half-faded.

**Once per tab** is `sessionStorage`, one key, read and written inside a `try` — a browser that
refuses storage plays the sequence every time, which is a cosmetic loss and not an error.

**Under reduced motion, and below 768 px, it does not run at all**: no fade, no camera move, the
world simply there. The check is the media query, read in the component, not a CSS rule, so no
timer starts.

**Verified by** `tests/e2e/intro.spec.ts`: on a first load the title is present and the camera's
transform changes; a key press removes the title and leaves no node below full opacity; a reload in
the same context shows no title; with `prefers-reduced-motion: reduce` there is no title and the
world layer's transform never changes.

## 9. The command palette

`⌘K` (and `Ctrl K`) opens it. **This replaces "`⌘K` focuses the prompt input"** of spec 02
section 9: the input's action is one item in the list, so one key reaches everything instead of one
field.

Contents, in this order, all from the config and the registry:

| Kind | Items | What it does |
|---|---|---|
| `Run` | each `config.featuredQueries` entry | plays that run |
| `Node` | every node of the world | inspects it |
| `Decision` | every ADR | opens the reading view on it |
| `Case study` | every case study | the same |
| `Mode` | `Human UI`, `Agent trace`, `MCP` | sets `data-mode` |
| `Camera` | `Follow: frame`, `Follow: track`, `Follow: off` | sets the mode |
| `Page` | `Resume` | navigates to `/resume` |

Keys: `⌘K` opens and closes; `Esc` closes; `↑` and `↓` move the selection; `Enter` runs the selected
item; a pointer down on the scrim closes it. Filtering is a case-insensitive substring over the
label, the hint and the kind, capped at forty rows, and no match says `Nothing matches.` rather than
falling back to everything. It is a modal `dialog` holding a `combobox` and a `listbox`, and it
**does** trap focus while open. The list is a `<div role="listbox">` of `<div role="option">`s
rather than a `<ul>`/`<li>`, for the same reason the chips are plain buttons: giving a list element
an interactive role is what the project's lint rules forbid.

**Edge cases.** Opening it during a run does not cancel the run; choosing a `Run` item restarts
cleanly through the ordinary `run-start` path. The prompt input stays in the dock, still disabled
with its explanation while live prompts are off (D-013), and the dock's `⌘K` hint now reads as the
palette's.

**Verified by** `tests/e2e/palette.spec.ts`: `⌘K` opens it and focus is in the field; typing filters;
`↓` then `Enter` starts a run; `Esc` closes it and focus returns; Tab cycles inside it; every item
kind above is present for the shipped config.

## 10. The reading view

One decision or case study at length, over the stage, from the **Read** button on an ADR card, a
case study or an item chip's inspector, or from the palette (spec 07, the `ReadingView` component).

- `size.reading-w` (880 px) on desktop, a 88 % bottom sheet on mobile. It enters and leaves by
  `transform` over `duration.graph-shift`, and the animation is not filled: the final value is set
  on the element, so a finished animation does not sit in `getAnimations()` for ever.
- Content is the item's own `reading` field: a lede, a hairline sketch with a caption, the sections
  as heading and paragraph, and a row of figures. A figure carries the item's `SAMPLE` tag, because
  a number beside a tag cannot be mistaken for the owner's own measurement (D-016).
- A 2 px progress rail at the top is scaled by the panel's own scroll position.
- **Focus** moves to the title (`tabindex="-1"`) on open and back to the stage's heading on close.
  `Esc` closes the reading view **before** the stage, so one key is one step back. On desktop it
  does not trap focus, like the stage; on mobile, where it covers the page, it does.
- It never opens by itself. No event opens it, and a run closes it.

**Verified by** `tests/e2e/reading.spec.ts`: a **Read** button opens it, focus is on the title,
`Esc` closes it and leaves the stage open with focus on the stage's heading, a second `Esc` closes
the stage; the progress rail's `scaleX` grows with a scroll; at 390 × 844 it is a sheet and traps
focus.

## 11. How this is verified

| Claim | How |
|---|---|
| The world's geometry is exactly section 2's, and deterministic | `tests/unit/layout.test.ts`, with a committed snapshot of all twenty-eight nodes, twenty-nine edges and seven zones, plus the no-overlap, endpoint and `bounds` assertions of section 2.5 |
| Chips and checks are derived, not configured | `tests/unit/layout.test.ts` (section 3): the slugs equal the registry's ids and the evaluator's check names, and adding an item adds exactly one chip |
| A chip lights only from a result's `sourceIds` | `tests/unit/reducer.test.ts`: a `tool-result` whose `sourceIds` name two items lights exactly those two chips; one naming an unknown id lights none and drops nothing |
| A check node changes only on `eval-result` | the same suite: before the event all four are `idle`; after it each carries that check's `pass` and `detail` |
| The output node reacts to `block` and `text-delta` changes nothing | the same suite: `block` moves `output_answer` to `active` and increments its count; `reduce(s, textDelta) === s` by reference |
| `focus` is a function of events | the same suite, one case per row of section 4.5 |
| The camera's framing maths is right | `tests/unit/camera.test.ts`: `frameFor` centres a box in the view less the dock band, clamps `z` into its floor and ceiling, and a run-time target never zooms in past the current `z`; `overview` frames `bounds` |
| The camera settles, does not overshoot, and is smooth | `tests/e2e/camera.spec.ts`, **not** through `getAnimations()` (section 4.6): the world layer's `transform` is sampled every frame of a run, and the test asserts (a) the end state equals the expected frame within 1 px and 0.001 of scale, (b) every move settles inside `duration.camera`, (c) **no direction reversal within one move** on either axis, (d) `z` is monotonically non-increasing from `run-start` to the last tool result, and (e) no per-frame step above a bound. That is what "smoother" means as a check |
| FRAME expands and never returns to the agent mid-run | the same suite: after the second tool result the framed box contains the agent and both nodes, and its area never decreases until `run-finish` |
| Manual input pauses following, and RECENTER resumes it | the same suite: a drag then a `tool-call` leaves the transform unchanged; RECENTER returns to the overview and the next event moves the camera again |
| A wheel zoom is anchored at the cursor | the same suite: the world point under the pointer before and after a wheel zoom is the same within 1 px |
| Under reduced motion the camera does not move at all | the same suite with `prefers-reduced-motion: reduce`: the layer's `transform` is identical before and after a whole run |
| There is no camera, view control or minimap on a phone | `tests/e2e/mobile-timeline.spec.ts` at 390 × 844 asserts all three are absent and the timeline is the view |
| The pacer's steps hold, and a featured run reads in 8 to 12 s | `tests/unit/pacer.test.ts` and `tests/e2e/pacing.spec.ts` (section 5) |
| What is on screen is still only what the events carry | `tests/e2e/trace-view.spec.ts` compares the trace table with the fixture cell by cell, including that `t` is the event's `atMs` and not a paced time; `tests/unit/waterfall.test.ts` compares every bar with the fixture's offsets |
| Every node is inspectable by keyboard | `tests/e2e/inspect.spec.ts`: Tab reaches each `[data-node-id]` in layout order, Enter opens the stage in inspect mode with that node's URI in the badge, and the footer says nothing ran |
| The opening sequence runs once, skips, and is off under reduced motion | `tests/e2e/intro.spec.ts` (section 8) |
| The palette reaches everything, by keyboard alone | `tests/e2e/palette.spec.ts` (section 9) |
| The reading view opens, closes in the right order, and traps focus only on mobile | `tests/e2e/reading.spec.ts` (section 10) |
| The three new surfaces match their design | spec 08's region comparison, once F-7 draws them. Until then their regions are `expected-fail` with the issue that builds them, and the tests above are what holds |
| Nothing animates a layout property, here either | spec 09's choreography check over the collector, unchanged. The camera and the pacer are outside the collector by name, and section 4.6 and spec 07 section 4.7 say so |
