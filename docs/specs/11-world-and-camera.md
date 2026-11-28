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
nodes and back" (D-026). Then two prototypes of the camera were rejected — "camera jumps right and
left", then "the camera moves left and right and also crazy fast and it's kinda hard to follow" —
and what the camera does is what section 4 says, not what that sentence first suggested. So:

| Version 1 | Version 2 |
|---|---|
| nine nodes, a radial layout inside the viewport | twenty-eight nodes in a world, seven labelled zones (section 2) |
| one `transform: scale()` fitting the whole graph | a camera on the same single layer: **zoom only, outward only, at most three steps a run**, with the agent fixed on screen (section 4) |
| no pan, no zoom | manual pan and zoom, which pause following until the next run or RECENTER (section 4.5) |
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

`src/lib/graph/layout.ts` (G-2) grows a world. It is still a pure function of the config and the
content registry, still free of browser APIs, and still the single source of every coordinate; the
camera reads its output and never computes a position of its own.

```
GraphLayout = {
  world:  { w: number; h: number }          // design units
  nodes:  readonly WorldNode[]
  edges:  readonly WorldEdge[]
  zones:  readonly { key: string; label: string; x0: number; y0: number; x1: number; y1: number }[]
  bounds: { x0: number; y0: number; x1: number; y1: number }   // the content box, section 2.4
}

WorldNode = {
  slug: string; kind: NodeKind; zone: string
  cx: number; cy: number        // the centre of the node's body
  w: number;  bodyH: number     // the body, from the size tokens
  below: number                 // space always reserved under the body (rail, IN/OUT, approval)
  h: number                     // bodyH + below
  x: number; y: number          // cx - w/2, cy - bodyH/2 — the top-left of the body
  l: number; r: number; t: number; b: number    // the full box, reserved space included
}

WorldEdge = { id: string; from: string; to: string; kind: EdgeKind; live: boolean; d: string }
```

`NodeKind` gains `chip`, `check`, `output`, `registry` and `protocol` to the four of version 1.
`EdgeKind` is `memory`, `tool`, `eval`, `output` or `static`. **`live`** is the one flag that
matters at run time: a live edge can carry a signal packet and has an entry in the reducer's
`edges`; a static edge is drawn and never animates. There are eight live edges — three memory, four
tool, one output — and twenty-one static ones.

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
| a protocol | `protocol` | 3: the MCP server, `llms.txt`, the Markdown view | `size.node-protocol-w` × `-h` | — |

Slugs: the agent, the clusters and the tools keep their config slugs (spec 01 §2). A chip is
`chip_` plus its content id with every `-` replaced by `_`; a check is `check_` plus its check name
the same way; the rest are `output_answer`, `registry_content`, `proto_mcp`, `proto_llms`,
`proto_markdown`.

Accessible names are URIs, as in version 1: `memory://<cluster>`, `tool://<name>`,
`eval://engineering-standards`, `<kind>://<id>` for a chip, `check://<name>`, `artifact://answer`,
`registry://content`, and each protocol's own (`mcp://<origin>/api/mcp`, `/llms.txt`,
`Accept: text/markdown`).

### 2.2 Where the coordinates live, and the constraints they must satisfy

**The coordinate table is `layout.ts`, not this spec.** The world is being laid out more compactly
than the first prototype's, and freezing numbers here that the final prototype will change is how a
spec starts lying. `layout.ts` holds them, a committed snapshot test holds them against regression,
and the final prototype is where they come from.

What this spec fixes is the **constraints** the layout has to satisfy, because those are what the
camera, the type and the tests depend on:

1. **A whole featured run fits in the agent-anchored view at `value.camera-zoom-idle` (0.8) or
   above, on a 1440 × 900 viewport.** "A whole featured run" is the agent, every memory cluster,
   every chip those runs light, every tool they call, the evaluator and its four checks. The output
   node is not in it (section 4.4). This is the constraint that decides how large the world may be,
   and it is the one the owner's "kinda hard to follow" came down to.
2. **No text is ever rendered below about 9 px.** The smallest type in a node is 10 px, so the
   zoom floor follows from this and not the other way round; the floor is a token the final
   prototype pins (spec 07 §2.6).
3. **The agent is the world's anchor**, and the kinds are grouped so that a visitor reads one
   direction per kind: memory to its left with the chips beyond them, tools to its right, the
   evaluator and its checks below it, the output node beyond the tools, the registry above the
   memory and the protocols along the top.
4. **No two node boxes overlap**, reserved space included.
5. **Every edge begins and ends exactly on a node's border**, on whichever pair of facing sides the
   two boxes actually present (section 2.3).
6. **The content box fits inside the world** with a margin. `layout.ts` asserts this and fails the
   build naming the node that broke it, rather than drawing an overlap.

### 2.3 The edges

The edge from the agent to a node is named by that node's slug, as in version 1, so the reducer
finds a `tool-call`'s edge by `nodeSlug` and nothing else. Every other edge carries a prefix.

| id | from | to | kind | live |
|---|---|---|---|---|
| `<cluster slug>` ×3 | the agent | the cluster | `memory` | yes |
| `<tool slug>` ×4 | the agent | the tool | `tool` | yes |
| `output_answer` | the agent | `output_answer` | `output` | yes |
| `eval_engineering_standards` | the agent | the evaluator | `eval` | no |
| `chip_<content id>` ×10 | the chip's cluster | the chip | `memory` | no |
| `e_<check slug>` ×4 | the check | the evaluator | `eval` | no |
| `reg_<cluster slug>` ×3 | `registry_content` | the cluster | `static` | no |
| `p_<protocol slug>` ×3 | `registry_content` | the protocol | `static` | no |

Twenty-nine edges. Each is one cubic Bézier, rounded to one decimal place so a layout snapshot
compares exactly, and **anchored on the two boxes' borders**:

- **Which sides.** The two boxes' centres give a `dx` and a `dy`; the edge is **horizontal** when
  `|dx| / ((aw + bw) / 2) >= |dy| / ((ah + bh) / 2)` and vertical otherwise. So the choice is made
  by which way the boxes actually face each other and not by a threshold in pixels, and a node moved
  by a re-layout cannot leave an edge entering through a corner.
- **Horizontal:** out of the source's left or right border at
  `clamp(sourceCentreY + dy * 0.15, top + 16, bottom - 16)`, into the target's facing border at the
  target's own centre line, with both control points offset `clamp(|ex - sx| * 0.55, 40, 150)` along
  `x`.
- **Vertical:** the same with the axes swapped — out of the source's top or bottom border, in at the
  target's, control points offset along `y`.

An edge therefore leaves the agent horizontally towards a cluster or a tool and vertically towards
the evaluator, which is what P6 asked for, without either case being special.

### 2.4 Zones and bounds

**A zone is computed from the nodes in it**, never typed: every node carries a `zone` key, and the
zone's box is the union of its members' full boxes plus a fixed padding. A bracket can then never
be out of date with the layout. Seven zones, labelled `memory://`, `registry://content`,
`protocols`, `agent://`, `tool://`, `eval://` and `artifact://`; spec 07 §3b.4 draws them as four
corner arms and a label above the top-left corner.

`bounds` is the union of the zones, extended upward by the label's own gap so a label is never
clipped. It has exactly two readers: the camera's idle framing (section 4.3) and the minimap
(section 4.7). The SVG's `viewBox` is the world, not the bounds.

### 2.5 What to build

`layout.ts` returns the structure above from `registry.config` and the content registry, importing
every size from `src/lib/motion/tokens.ts`. `GraphView` renders one world layer holding, in order:
the edge SVG (`viewBox` the world's box), the zone brackets inside that SVG, the zone labels, the
packet layer, and the nodes as absolutely positioned boxes at `--x` / `--y`. The layer's size is the
world's, in pixels, with `transform-origin: 0 0`; the camera sets its `transform` (section 4).

**Edge cases.** A cluster with no items contributes no chips and no chip edges. A zone with one
member is a bracket around that one node. Two nodes with the same `order` keep config order.

**Verified by** `tests/unit/layout.test.ts`: a committed snapshot of the whole structure for the
shipped config; equal output for equal input; **each of section 2.2's six constraints as its own
assertion**, including that the run box fits a 1440 × 900 viewport at 0.8 or above and that no two
boxes overlap; every edge's endpoints lie on the boundary of its two boxes; every zone equals the
union of its members plus the padding; the contact node's `h` equals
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

**The camera is the quietest thing on the page.** The owner saw two versions of it and rejected
both: the first "jumps right and left", the second "moves left and right and also crazy fast and
it's kinda hard to follow". The answer is not a gentler translation — it is almost no translation at
all.

Five rules, and everything below follows from them (D-026):

1. **The agent is the fixed point.** During a run it stays at one screen position, and the camera
   **never translates on its own**. The only automatic translation in the project is the single
   shift when the stage opens or closes.
2. **Zoom only, outward only, slowly.** At most three zoom steps in a run, each taken only when the
   run reaches something not comfortably in view, on a soft critically damped spring that settles in
   about 1.4 to 1.8 seconds and never overlaps a packet's arrival or the stage opening.
3. **The world is laid out so that it barely has to.** A whole featured run fits in the
   agent-anchored view at `value.camera-zoom-idle` or above (section 2.2), and the idle view is
   that same framing — not a whole-world fit.
4. **Two modes**: FOLLOW (this, and the default) and STILL (no automatic camera at all). There is no
   TRACK mode; riding the packet was the second version's idea and it is what "crazy fast" was
   about.
5. **Attention is carried by the run, not by the camera** (section 4.6).

`src/lib/graph/camera.ts` holds the maths (pure, unit-testable) and
`src/components/graph/Camera.tsx` holds the one `requestAnimationFrame` loop.

### 4.1 State

```
Camera = { x: number; y: number; z: number }   // translate, then scale; z is log zoom

CameraState = {
  mode:     'follow' | 'still'        // 'follow' is the default
  paused:   boolean                   // true after a manual pan or zoom, until a run or RECENTER
  steps:    number                    // zoom steps taken in this run, capped at camera-zoom-steps-max
  target:   Camera
  current:  Camera
  velocity: { x: number; y: number; z: number }
}
```

**`z` is log zoom**, so the spring moves through scale multiplicatively: a step from 0.8 to 0.64 and
one from 0.64 to 0.51 take the same spring and read as the same movement, which a linear scale
would not give.

The shell carries `data-follow` with the mode, so the view control and the CSS agree on one value.

### 4.2 The view the camera may use

```
viewW = shell.clientWidth - (stage open and not mobile ? size.stage-w : 0)
viewH = max(200, shell.clientHeight - size.dock-band-h)
```

`size.dock-band-h` is 176 px: **the camera never aims into the band the dock occupies.** Without
that subtraction the agent sits behind the dock, which is exactly where a visitor is not looking.

### 4.3 The idle framing, and the agent's anchor

The **idle framing** is the one the page loads with, returns to after a run, and uses in STILL: the
content box (section 2.4) framed in the available view, with `value.camera-padding`, clamped into
`[the zoom floor, value.camera-zoom-max]`. Section 2.2's first constraint is what makes that
framing sit at `value.camera-zoom-idle` or above on 1440 × 900.

From that framing the agent has a screen position, and **that position is fixed for the whole run**.
Every zoom step is computed to keep it: for a new zoom `z'`,

```
x' = agentScreenX - agentWorldCx * exp(z')
y' = agentScreenY - agentWorldCy * exp(z')
```

so `x` and `y` change only as much as the zoom requires to leave the agent where it is. **There is
no other reason for `x` or `y` to change**, and a test asserts exactly that (section 11).

### 4.4 When a zoom step happens

On each event the camera asks one question: **is everything this run has touched comfortably in
view?** "Touched" is `state.focus.ids` accumulated over the run — the agent, the nodes called, the
chips lit, the checks scored — resolved to their boxes. "Comfortably" is that box plus
`value.camera-padding` inside the current view.

- If it is, **nothing happens**. No step, no movement. This is the usual answer, because the world
  is laid out to make it the usual answer.
- If it is not, the camera takes **one step outward**: the largest zoom that brings the box into
  view, never above the current zoom, never below the floor, re-anchored on the agent by section
  4.3's formula.
- **At most `value.camera-zoom-steps-max` (3) steps in a run.** After the third the camera stops
  asking: a fourth step is a sign the world is too large, not a camera that needs to work harder,
  and the layout constraint of section 2.2 is what fixes it.
- **The output node is excluded** from the box. Including it forces the zoom under the floor and
  cuts the rest of the run off; a `block` arriving is reported by the output node's own light, its
  packet and the stage opening, which is enough.
- **A step never overlaps a packet's arrival or the stage opening.** The pacer (section 5) is what
  makes that true: a step is requested at the start of an event's own window, and the window is at
  least as long as the choreography it waits for.
- `run-finish` returns to the idle framing — the one move of a run that may zoom back in, and the
  only time `steps` resets other than at `run-start`.

### 4.5 The spring, the stage shift, and manual input

**One soft critically damped spring over `x`, `y` and `z`, advanced in one `requestAnimationFrame`
loop.** Critically damped means `damping = 2 √(stiffness · mass)`: it approaches and stops, with no
overshoot and so no reversal. A new target retargets the same spring and keeps its velocity, so two
steps in a row are one movement. It settles in about 1.4 to 1.8 seconds, inside
`motion.duration.camera-settle-cap`, which is a **cap on a move, not an animation duration**.

The spring's parameters are `spring-camera-stiffness`, `spring-camera-damping` and
`spring-camera-mass`, and the zoom floor is `camera-zoom-min`. **All four come from the final
prototype** and are added to `tokens.json` by G-11 (spec 07 §2.6); until then the camera is
unimplemented, which is why G-11 is the task that both receives the numbers and builds the loop.

**The stage shift is the one automatic translation.** Opening the stage narrows `viewW` by
`size.stage-w`, so the agent's screen position moves; the camera translates once, over the same
spring, and the new position is the anchor until the stage closes. Closing it translates back.
Nothing else moves the camera sideways, ever.

**Manual input pauses FOLLOW.** A pointer drag on the canvas pans directly, frame by frame, and
releases into the spring so letting go does not stop dead; a wheel or pinch zoom retargets the
spring **anchored at the cursor**, so the world point under the pointer stays under it. Either sets
`paused: true` and cancels the move in flight. A drag that moves less than 3 px is a click, not a
pan, and pauses nothing. While `paused`, no event moves the camera; it is cleared by the next
`run-start` and by RECENTER, which returns to the idle framing.

**This is the second exception to "all choreography is CSS or the Web Animations API" (D-010),**
after the stage spring. A retargeted spring has no duration and no easing, so it cannot be a WAAPI
animation and will not appear in `document.getAnimations()`. Section 11 says how it is verified
instead.

### 4.6 Attention is the run's job, not the camera's

What tells a visitor where to look is the run itself: the packet travelling the edge, the dimming of
everything the run has not touched, the called node's own colour and scale, the chips lighting in
the order the result listed them, the checks taking their verdicts, the output node lighting, the
stage opening. The camera's job is only to make sure those things are **on screen** — not to point
at them. That is the difference between the two rejected versions and this one.

So: the reducer still derives `state.focus` (section 4.8), and the camera still reads it — but it
reads it to answer "is this in view?" and never "where should I move?".

### 4.7 The view control and the minimap

The **view control** is a small floating group in the canvas's top-left: the two modes as
`aria-pressed` buttons — FOLLOW and STILL — and RECENTER. FOLLOW is pressed when the page loads.
STILL takes no automatic camera at all: events change nothing, and the visitor pans and zooms by
hand.

The **minimap** is the world at `size.minimap-w` with the camera's rectangle on it (spec 07, the
`Minimap` component). It is `aria-hidden`, hidden below 768 px, hidden in `trace` and `mcp` mode,
and it follows the camera frame by frame rather than animating. With the camera this quiet the
minimap is mostly a map rather than a position indicator, which is the point: it says what else is
out there.

### 4.8 Which nodes an event touches

The reducer derives this, in the same pass as everything else, into `state.focus`
(`{ kind, ids, at }`, spec 02 §4.1). The camera reads `focus` and nothing else, so what the camera
knows is a function of events.

| Event | `focus.ids` |
|---|---|
| `run-start` | the agent |
| `tool-call` | the agent and the called node |
| `tool-result` | the agent, the node, **and every content id the result listed in `sourceIds`**, in that order |
| `tool-error` | the agent and the node |
| `approval-request`, `approval-response` | the agent and the contact node |
| `synthesis-start` | the agent |
| `block` | the agent and `OUTPUT_ID` — which the camera resolves and then **excludes** from its box (section 4.4) |
| `eval-result` | the four check names, the evaluator and the agent |
| `run-finish` | empty — the idle framing |
| `run-error` | the agent |
| `text-delta` | unchanged, by reference: it touches nothing (rule 2) |

### 4.9 Reduced motion, mobile, and what to build

- **`prefers-reduced-motion: reduce`: the camera does not move.** It is set once to the idle framing
  and stays there for the whole session — not a faster zoom, no zoom. The visitor can still pan and
  zoom by hand, and that still pauses FOLLOW, which changes nothing because nothing was following.
- **Below 768 px there is no camera.** The canvas, the view control and the minimap are not
  rendered; the vertical timeline is the view (spec 02, §10). The world is still in the HTML,
  because the server renders one markup for both.
- `camera.ts` exports pure functions — `idleFraming(bounds, view)`, `boxOf(ids, layout)`,
  `fits(box, camera, view, padding)`, `stepOutward(box, camera, view, limits)`,
  `anchor(camera, agentScreenPoint, agentNode)`, `step(state, dtMs, spring)` — and holds no DOM.
  `Camera.tsx` owns the loop, the pointer and wheel handlers, `data-follow`, and the minimap's
  rectangle. It writes `transform` on the world layer and nothing else.

**Edge cases.** A resize recomputes the idle framing and, while not `paused`, retargets without
animating. An empty `focus.ids` means the idle framing. An id the layout does not have is ignored,
not an error. A second `run-start` while a move is in flight keeps the velocity and resets `steps`.
A run whose box never leaves the view takes **no** camera step at all, which is the intended
outcome of section 2.2's first constraint and not a failure.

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
  confirm it. The next run is unaffected.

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
| `Camera` | `Follow`, `Still`, `Recenter` | sets the mode, or returns to the idle framing |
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
| The camera's maths is right | `tests/unit/camera.test.ts`: `idleFraming` centres `bounds` in the view less the dock band and clamps the zoom into its floor and ceiling; `fits` answers false exactly when a box plus the padding leaves the view; `stepOutward` never returns a zoom above the current one or below the floor; **`anchor` leaves the agent's screen point unchanged for every zoom**, which is the one assertion the whole design rests on |
| The camera barely moves, and never on its own sideways | `tests/e2e/camera.spec.ts`, **not** through `getAnimations()` (section 4.5): the world layer's `transform` is sampled every frame of a run, and the test asserts (a) **the agent's screen position is the same at every sample**, except across the one stage shift, (b) the zoom is monotonically non-increasing from `run-start` to the last `tool-result`, (c) **at most `value.camera-zoom-steps-max` steps**, counted as runs of samples where the zoom changes, (d) each step settles inside `duration.camera-settle-cap`, (e) no sign change in the per-sample delta on any axis within one step, and (f) no step overlaps a packet's arrival or the stage opening. Together these are what "hard to follow" turned into a check |
| A featured run needs no camera step at all | the same suite over `adr-run` at 1440 × 900: the zoom never changes, because the world's layout satisfies section 2.2's first constraint. A step there is a layout regression, reported as one |
| A zoom step happens only when something is out of view | `tests/unit/camera.test.ts`: a focus box inside the view returns no step; one outside it returns exactly one, outward; a fourth request in the same run returns none |
| Manual input pauses FOLLOW, and RECENTER resumes it | `tests/e2e/camera.spec.ts`: a drag then a `tool-call` leaves the transform unchanged; RECENTER returns to the idle framing and the next event may move the camera again. STILL takes no automatic move at all |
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
