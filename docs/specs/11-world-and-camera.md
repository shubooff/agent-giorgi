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
nodes and back" (D-026). Then three prototypes of a following camera were rejected in turn — "camera jumps right and left",
then "the camera moves left and right and also crazy fast and it's kinda hard to follow" — and the
answer was to stop moving the view and lay the world out small enough that it never has to. What
follows the request is the run (section 4). So:

| Version 1 | Version 2 |
|---|---|
| nine nodes, a radial layout inside the viewport | twenty-eight nodes in a world, seven labelled zones (section 2) |
| one `transform: scale()` fitting the whole graph | a camera on the same single layer that **does not move during a run at all**: the agent is pinned, and the one automatic move is the stage shift (section 4) |
| no pan, no zoom | manual pan, zoom, double-click to frame and RECENTER, all the visitor's (section 4.6) |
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

`src/lib/graph/layout.ts` (G-2) is the world: a pure function of the config and the content
registry, free of browser APIs, and the single source of every coordinate. The camera reads its
output and never computes a position of its own.

**G-2 is built, and spec 02 section 3 is its contract** — `GraphLayout`, `LayoutNode`, `LayoutEdge`,
`LayoutZone`, `Box`, `focusIndex`, `nodeIndex` and every rule about ids, reserved space, edge
anchoring and derivation. This section does not restate it. What it adds is the part a layout
function cannot state about itself: **what the world is made of** (section 2.1), **what the
coordinates must satisfy and why they are not written down** (section 2.2), and **what the camera
needs from it** (section 4).

Nine node kinds — the four of version 1 plus `chip`, `check`, `output`, `registry` and `protocol` —
and five edge kinds: `memory`, `tool`, `eval`, `output` and `static`. **`live`** is the flag that
matters at run time: a live edge carries a signal packet and has an `EdgeState` the reducer bumps.
**Only the agent's own config edges are live** — three memory and four tool, seven in all; every
derived edge, the agent → output one included, is drawn and carries no state. The output packet
fires on `output.blocks` increasing instead (spec 02 §3 and §4.1).

### 2.1 The node list

Twenty-eight nodes, in seven zones. Each row says what the node is, how many there are and where
its size comes from; **the coordinates are not in this spec** (section 2.2).

| Node | Kind | How many | Body size | Reserved below |
|---|---|---|---|---|
| the agent | `agent` | 1 | `size.node-agent-w` × `-h` | `size.agent-rail-h` · the three-step rail |
| a memory cluster | `memory` | one per `config.graph.memory`, now 3 | `size.node-memory-w` × `-h` | — |
| a content item chip | `chip` | one per item of each cluster, now 10 | `size.node-chip-w` × `-h` | — |
| a tool | `tool` | one per `config.graph.tools`, now 4 | `size.node-tool-w` × `-h` | `size.tool-io-h`, and `+ size.contact-panel-h` on the contact tool |
| the evaluator | `evaluator` | 1 | `size.node-eval-w` × `-h` | — |
| an evaluator check | `check` | one per check the evaluator runs, now 4 | `size.node-check-w` × `-h` | — |
| the output node | `output` | 1 | `size.node-output-w` × `-h` | — |
| the content registry | `registry` | 1 | `size.node-registry-w` × `-h` | — |
| a protocol | `protocol` | one per `config.protocols`, now 3: the MCP server, `llms.txt`, the Markdown view | `size.node-protocol-w` × `-h` | — |

Ids and URIs are spec 02 §3's: a configured node keeps its config slug, a derived node's id and
URI are derived from what it was derived from, and `artifact://answer`, `registry://content` and
`check://<name>` are the three the layout owns.

**Three groups are derived, and that is what keeps them honest**: the chips from the content
registry's cluster memberships, the checks from the evaluator's own check names, the protocol nodes
from `config.protocols`. None can be typed into the config, so none can be decoration (section 3).

### 2.2 Where the coordinates live, and the constraints they must satisfy

**The coordinate table is `layout.ts`, not this spec.** It comes from the final prototype, a
committed test holds it against regression, and writing it here as well would be two copies of a
set of numbers that was tuned four times. What this spec fixes is the **constraints** the layout has
to satisfy, because those are what the camera, the type and the tests depend on:

1. **The whole world fits in the agent-pinned view at the idle zoom, on a 1440 × 900 viewport, with
   no camera movement during a run.** This is the constraint that replaced a following camera: the
   world is 1600 × 1050 design units with the agent near its centre, and at that size a run never
   reaches anything that is not already on screen. The final prototype measures the idle zoom at
   **0.834** there, and **0.766** with the stage open (section 4.4). Those two numbers are its
   measurements, quoted; this spec derives neither.
2. **No text is rendered below about 9 px.** The smallest type in a node is the 11 px telemetry
   line, and 11 × 0.834 is **9.18 px** — again the prototype's own figure. This is the constraint
   that stops the world growing: a larger world means a smaller idle zoom means unreadable
   telemetry, and the answer is a smaller world rather than a camera that zooms in.
3. **The agent is the world's anchor**, and the kinds are grouped so that a visitor reads one
   direction per kind: memory to its left with the item chips beyond them, tools to its right with
   the output node beyond, the evaluator and its checks below, the registry above the memory and the
   protocols along the top.
4. **No two node boxes overlap**, reserved space included.
5. **Every edge begins and ends exactly on a node's border**, on whichever pair of facing sides the
   two boxes actually present (section 2.3).
6. **The content box fits inside the world** with a margin, so a bracket or a label near an edge is
   never clipped.

### 2.3 The edges

The edge from the agent to a node is named by that node's slug, as in version 1, so the reducer
finds a `tool-call`'s edge by `nodeSlug` and nothing else. Every other edge carries a prefix.

| Edge | From | To | Kind | Live |
|---|---|---|---|---|
| one per memory cluster, **with the config's own id** | the agent | the cluster | `memory` | **yes** |
| one per tool, **with the config's own id** | the agent | the tool | `tool` | **yes** |
| the agent to the evaluator | the agent | the evaluator | `eval` | no |
| the agent to the output | the agent | the output | `output` | no — its packet fires on `output.blocks` |
| one per chip | the chip's cluster | the chip | `memory` | no |
| one per check | the check | the evaluator | `eval` | no |
| one per cluster | the registry | the cluster | `static` | no |
| one per protocol | the registry | the protocol | `static` | no |

**Seven live edges, and every one of them is a config edge with the config's own id**, because the
reducer bumps `edges[id]` by that id and the view reads the same one (spec 02 §4.1). Every derived
edge has an id of its own and no `EdgeState`.

How the paths are anchored — the facing-sides rule, the inset, the control points, the rounding — is
spec 02 §3's, and `tests/unit/layout.test.ts` asserts the relations rather than the numbers. What
this spec requires of it is only section 2.2's fifth constraint: **both endpoints exactly on a
border, on two sides the boxes actually face**, so that a re-layout cannot leave an edge entering
through a corner.

### 2.4 Zones and bounds

**A zone is computed from the nodes in it**, never typed: every node carries a zone key, and the
zone's box is the union of its members' full boxes plus a padding. A bracket can then never be out
of date with the layout. **A zone's label is the URI scheme of one of its own members**, not a
literal, so a renamed scheme cannot leave a bracket mislabelled; `protocols` is the one plain word,
because its three nodes are an address, a path and a request header and share no scheme (spec 02
§3). Seven zones: agent, memory, tools, evaluator, output, registry, protocols. Spec 07 §3b.4 draws
them as four corner arms and a label above the top-left corner.

`bounds` is the union of the zone brackets plus room for one line of each label, so a label is never
clipped. It has exactly two readers: the camera's idle framing (section 4.3) and the minimap
(section 4.7). The SVG's `viewBox` is the world, not the bounds.

### 2.5 What to build

`layout.ts` is built (G-2). `GraphView` (G-4) renders one world layer holding, in order: the edge
SVG (`viewBox` the world's box), the zone brackets inside that SVG, the zone labels, the packet
layer, and the nodes as absolutely positioned boxes at `--x` / `--y`. The layer's size is the
world's, in pixels, with `transform-origin: 0 0`; the camera sets its `transform` (section 4).

**Edge cases.** A cluster with no items contributes no chips and no chip edges. A zone with one
member is a bracket around that one node. A content item in two clusters is two chips, and a focus
id naming it resolves to both (`focusIndex`).

**Verified by** `tests/unit/layout.test.ts`, which asserts **relations and never coordinates**
(spec 02 §3's list). What this spec adds to that suite is **section 2.2's first constraint as its
own assertion**: the box of a featured run — the agent, the clusters, the chips those runs light,
the tools they call, the evaluator and its checks, and not the output node — fits a 1440 × 900
viewport less the dock band, with the 11 px telemetry line at or above 9 px. That one assertion is
what keeps the camera still, so it belongs in the layout's suite rather than in the camera's.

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

**The camera does not follow the run. The run does.** The owner asked for "canvas style where the
view follows the request from the agent to nodes and back", three versions of a following camera
were built, and each one was rejected — "camera jumps right and left", "the camera moves left and
right and also crazy fast and it's kinda hard to follow". What follows the request is the run
itself: the packet travelling the edge, the dimming of everything untouched, the chips lighting in
the order the result named them, the checks taking their verdicts. The camera's job is to make sure
those things are on screen, and the world is laid out compactly enough that they already are
(D-026).

So, finally:

1. **The agent's centre is pinned** to the centre of the free canvas area — the viewport less the
   top strip and less `size.dock-band-h`, and less `size.stage-w` while the stage is open.
2. **Every automatic target is derived from one number, the zoom**, with the agent's centre on that
   pin. Nothing slides, because there is nothing but a zoom to change.
3. **There is no automatic camera move during a run.** None. The compact world holds every run in
   view at the idle zoom, which is the layout constraint of section 2.2.
4. **One automatic move exists**: at the stage opening, a single retarget that combines the new pin
   (the centre of the remaining area) with a zoom-out — at 1440 × 900 the final prototype measures
   **0.834 → 0.766**. Closing the stage reverses it.
5. **No mode toggle.** There is no FOLLOW, TRACK or STILL: one behaviour. What remains for the
   visitor is manual pan and zoom, double-click to frame a node, RECENTER, and the minimap.

### 4.1 State

```
Camera = { x: number; y: number; z: number }   // translate, then scale; z is log zoom

CameraState = {
  paused:   boolean                   // true after a manual pan or zoom, until RECENTER
  target:   Camera
  current:  Camera
  velocity: { x: number; y: number; z: number }
}
```

**`z` is log zoom**, so the spring moves through scale multiplicatively and a zoom-out reads the
same whatever it starts from. There is no mode and no step counter: with no automatic move during a
run there is nothing to count.

### 4.2 The free area, and the pin

```
viewW = shell.clientWidth - (stage open and not mobile ? size.stage-w : 0)
viewH = max(200, shell.clientHeight - size.dock-band-h)
pin   = { x: viewW / 2, y: viewH / 2 }
```

`size.dock-band-h` is 176 px: **the camera never aims into the band the dock occupies.** Without
that subtraction the agent sits behind the dock, which is exactly where a visitor is not looking.

### 4.3 One number, one target

```
targetForZoom(s) = { x: pin.x - agent.cx * s,
                     y: pin.y - agent.cy * s,
                     z: log(s) }
```

That is the whole of the automatic camera. `agent.cx` and `agent.cy` are the centre of the agent's
**whole box**, reserved rail included, from the layout.

**The idle zoom** is the largest `s` that still holds every node around that pin, with
`value.camera-padding`, clamped into `[value.camera-zoom-min, value.camera-zoom-max]`. It is what
the page loads at, what RECENTER returns to, and — because nothing moves during a run — what a run
plays at. At 1440 × 900 the final prototype measures it at **0.834**, which renders the smallest
type in a node, the 11 px telemetry line, at **9.18 px**. Section 2.2's second constraint is that
figure: no text below about 9 px.

### 4.4 The one automatic move: the stage

Opening the stage changes `viewW`, so the pin moves and the zoom that holds the world changes with
it. Both are one retarget of one spring: the camera translates and zooms once, together, and
settles. Closing the stage is the same move back.

That is the only automatic translation in the project. Nothing else moves the camera sideways,
ever — not an event, not a tool call, not a block arriving, not the evaluator finishing.

- **Under reduced motion the stage shift is instant**: the camera is set to the new target with no
  spring. There is no other camera movement to switch off, which is the simplest possible honouring
  of the preference.
- **On mobile there is no camera at all**, so there is no shift: the stage is a bottom sheet over a
  timeline (spec 02 §10).

### 4.5 The spring

One critically damped spring over `x`, `y` and `z`, advanced in one `requestAnimationFrame` loop.
Critically damped means `damping = 2 √(stiffness · mass)`: it approaches and stops, with no
overshoot and so no reversal. The final prototype's parameters are **stiffness 16, damping 8,
mass 1** — `ω₀ = 4 rad/s`, which settles in about **1.65 s**, inside
`motion.duration.camera-settle-cap` (1800 ms). It is far softer than the stage drawer's spring on
purpose: the one thing the camera must never read as is quick.

A new target retargets the same spring and keeps its velocity, so a stage opened and closed again
before the first move settles is one movement rather than two.

**This is the second exception to "all choreography is CSS or the Web Animations API" (D-010),**
after the stage spring. A retargeted spring has no duration and no easing, so it cannot be a WAAPI
animation and will not appear in `document.getAnimations()`. Section 11 says how it is verified
instead.

### 4.6 What the visitor can do

- **Pan.** A pointer drag on the canvas pans directly, frame by frame, and releases into the spring
  so letting go does not stop dead. A drag under 3 px is a click, not a pan.
- **Zoom.** A wheel or pinch retargets the spring **anchored at the cursor**, so the world point
  under the pointer stays under it, clamped into the same two bounds.
- **Double-click a node to frame it.** The one gesture that aims the camera somewhere other than the
  agent, and it is the visitor's own.
- **RECENTER**, in the canvas's corner and in the command palette: clears `paused` and returns to
  the idle zoom on the agent's pin.
- Any of the first three sets `paused: true`, after which **the stage shift does not move the camera
  either** — a visitor who has taken the view somewhere keeps it until they ask for it back.

### 4.7 The minimap

The world at `size.minimap-w` with the camera's rectangle on it (spec 07, the `Minimap` component).
One `<div>` per node from the layout's own boxes, `data-lit` from the same node status the world
reads, and the rectangle moved by `transform` every frame. `aria-hidden`, hidden below 768 px,
hidden outside `human` mode.

With the camera this still, the minimap is a map rather than a position indicator: it says what else
is out there, and it is how a visitor who has panned away sees where they have gone.

### 4.8 `focus`, and what it is for now

The reducer still derives `state.focus` (`{ kind, ids, at }`, spec 02 §4.1) on every event, and the
ids still name node slugs, content ids and check names. **The camera no longer reads it.** What
reads it is the choreography — which node to undim, which chips to light and in what order, which
checks to mark (spec 07 §4) — and the minimap, which lights the same things.

That is worth stating plainly, because `focus` was designed for a camera that followed, and the
camera stopped following. It is still the right shape for the job it has: one list, derived from
events, of everything this moment touched.

| Event | `focus.ids` |
|---|---|
| `run-start` | the agent |
| `tool-call` | the agent and the called node |
| `tool-result` | the agent, the node, **and every content id the result listed in `sourceIds`**, in that order |
| `tool-error` | the agent and the node |
| `approval-request`, `approval-response` | the agent and the contact node |
| `synthesis-start` | the agent |
| `block` | the agent and `OUTPUT_ID` |
| `eval-result` | the four check names, the evaluator and the agent |
| `run-finish` | empty |
| `run-error` | the agent |
| `text-delta` | unchanged, by reference: it touches nothing (rule 2) |

### 4.9 What to build

`src/lib/graph/camera.ts`, pure and DOM-free: `freeArea(shell, stageOpen)`, `pinOf(area)`,
`targetForZoom(zoom, agent, pin)`, `zoomToHold(box, agent, area, padding)`, `idleZoom(layout, area)`
and `step(state, dtMs, spring)`. `src/components/graph/Camera.tsx` owns the one
`requestAnimationFrame` loop, the pointer, wheel and double-click handlers, and the minimap's
rectangle. It writes `transform` on the world layer and nothing else, so one property on one element
is the whole rendering of the camera.

**Edge cases.** A resize recomputes the pin and the idle zoom and, while not `paused`, retargets
without animating. A double-click on a node already framed is a no-op rather than a jitter. A stage
opened while a manual pan is in flight leaves the camera alone (`paused`). `zoomToHold` of a box
taller than the free area returns the clamped floor rather than a negative zoom. There is no
automatic move to interrupt during a run, so a restart has no camera state to reset beyond
`paused`.

## 5. The pacer

A run is a sequence of moments, and moments that overlap read as noise. **A pacer sits between the
event source and the reducer** and releases each event no sooner than the previous event's
choreography has finished.

`src/lib/replay/pacer.ts`, built by R-1 and tuned here (spec 03 section 2 has its interface). The
whole rule is one line:

```
wait = max( choreographyCost(the previous event), min(recordedGap, gapCapMs) )
```

- Every source feeds it: `playTrace`, `playContactSequence` and the live adapter (spec 03 section 1,
  spec 04). Nothing calls `store.apply` directly any more.
- The recorded gap is still capped at 1.2 s (D-005), so **the cost is a minimum and the recorded
  pause is a maximum**: a run never goes faster than it reads, and never slower than it was
  recorded. The first event waits nothing.
- **The pacer changes when things are shown, never what is shown.** Every duration, token count and
  offset on screen is still the recorded or measured one (rule 3). The trace view's `t` column is
  the event's own `atMs`, not the time the pacer released it, and the waterfall is laid out from
  the calls' own offsets.
- **Under reduced motion the cost is zero**, because there is no choreography to wait for: the run
  then takes its recorded time and the run log reads the same (spec 03 section 2).
- Cancel aborts the pending release and emits nothing more; the store keeps the state the run
  reached.

### 5.1 The cost of each event's choreography

**Every cost is a sum of motion tokens — the choreography it waits for — and never a number chosen
freely.** That is what lets the owner retune a token and have the pacing follow, and it is why the
table below gives the composition as well as the value. These are the final prototype's, read from
its source on 2026-11-28, and they are `MIN_STEPS` in `src/lib/replay/pacer.ts`.

| Event | Waits for | Composition | At 1× |
|---|---|---|---|
| `run-start` | the dim | `dim` | 300 ms |
| `tool-call` | the pill, the packet out, the node's status change | `delay.after-pill + packet + status` | 1130 ms |
| `tool-result` | the beat, the packet back, the status change, one stagger per returned item | `hold + packet + status + n × stagger` | 1370 ms + n × 110 |
| `tool-error` | the status change and the message fading in | `status + fast` | 420 ms |
| `approval-request` | the coral, the panel fading in, focus moving to `APPROVE` | `hold` | 420 ms |
| `approval-response` | the status change | `status` | 300 ms |
| `synthesis-start` | the pill | `pill` | 180 ms |
| `text-delta` | its own line on the stage; nothing in the graph | `fast` | 120 ms |
| `block` | the agent → output packet and the block's own fade | `packet + fast` | 770 ms |
| `eval-result` | one stagger per check, then the last one's status change | `checks × stagger + status` | 740 ms |
| `run-finish` | the verdict flash, then the stage and the camera | `eval-flash + graph-shift` | 1180 ms |
| `run-error` | the pill and the undim | `pill + dim` | 480 ms |

`hold` (420 ms) is the pacer's own unit: the beat a finished step is held before the next begins.
The prototype composes `approval-request` as `status + fast`, which is the same 420 ms; `hold` is
the name because that is what the pause is for.

**The designed run lengths at 1×**, computed from these costs over the committed fixtures and
checked against the prototype's own `runLengthMs`: `adr-run` **10.7 s**, `harness-run` **10.5 s**,
`stack-run` **9.0 s**, and `contact-run` **4.5 s** — the last is short because it stops for the
human rather than finishing.

**Edge cases.** A `text-delta` storm is paced by the smallest cost; the pacer does not coalesce
events, because the trace view must show each one. An event the reducer drops still takes its cost:
the pacer is upstream of the reducer and does not know. A cost table of all zeros, which
`reducedMotion` produces, is how a unit test and the fixture hook replay a whole trace in
milliseconds.

**Verified by** `tests/unit/pacer.test.ts`: each cost equals its own token sum, asserted against the
token module and never against a literal; a recorded gap longer than the cost wins and is still
capped at 1.2 s; the first event waits nothing; `reducedMotion` removes every minimum; a table
passed in by the caller is used instead. And `tests/e2e/pacing.spec.ts`: the `adr-run` fixture's
wall-clock time from `run-start` to `run-finish` is within a loose band of the 10.7 s above.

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
- **Inspecting does not move the camera.** The node is already on screen — that is what the layout
  constraint of section 2.2 is for — and a visitor who clicked a node does not need the view to
  confirm it. **Double-clicking** one does frame it, because that is the visitor asking (section
  4.6).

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

1. The camera is at the idle framing from the first frame, and **it does not move during the
   sequence** — the world arrives into a still view, which is the same restraint as section 4's.
   The world's nodes and edges start at `opacity: 0`.
2. A centred title — the owner's name, one line of role, and `Press any key to skip` — fades in over
   `duration.graph-shift`.
3. The nodes fade in **in order of their distance from the agent**, one `duration.stagger` apart in
   groups, and the edges behind them, so the world assembles outward from the thing it is about.
4. The title fades out and the sequence ends. Nothing has translated or zoomed.

**Skipping.** Any key, and any pointer down on the canvas, ends it at once: the title goes and every
node and edge is set to full opacity. Nothing is left half-faded, and because the camera never moved
there is no move to interrupt.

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
| `Camera` | `Recenter` | returns to the idle zoom on the agent's pin. There is no mode to set (section 4) |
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
| The camera's maths is right | `tests/unit/camera.test.ts`: `freeArea` subtracts the strip, the dock band and the stage; `pinOf` is that area's centre; **`targetForZoom` puts the agent's centre on the pin for every zoom**, which is the one assertion the whole design rests on; `zoomToHold` returns the largest zoom that holds a box around the pin and clamps into the two bounds; `idleZoom` holds every node |
| **The camera does not move during a run** | `tests/e2e/camera.spec.ts`, **not** through `getAnimations()` (section 4.5): the world layer's `transform` is sampled every frame of `adr-run` at 1440 × 900 and every sample is **byte-equal**. One assertion, and it is the whole of what the owner asked for after three attempts |
| The stage shift is one move, and the only one | the same suite: opening the stage changes the transform once, it settles inside `motion.duration.camera-settle-cap`, there is no sign change in the per-sample delta on any axis, and closing it returns to the first value within 1 px and 0.001 of scale |
| The agent stays on its pin | the same suite: the agent's screen centre, computed from each sample and the layout's own `cx`/`cy`, equals the free area's centre within 1 px before and after the shift |
| Manual input pauses the camera, and RECENTER resumes it | the same suite: a drag, then opening the stage, leaves the transform unchanged; RECENTER returns to the idle zoom and the shift works again. Double-click frames the node under the pointer |
| Under reduced motion the shift is instant | the same suite with `prefers-reduced-motion: reduce`: the transform takes its new value in one sample, and no intermediate value is observed |
| The world fits at the idle zoom, so no run needs a move | `tests/unit/layout.test.ts`: `idleZoom` over the shipped layout in a 1440 × 900 free area holds every node, and the 11 px telemetry line renders at or above 9 px. A failure here is a layout regression and is reported as one, naming the box that did not fit |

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
