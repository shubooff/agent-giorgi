# 07 — Design system and motion

> Roadmap tasks: F-2 (this spec), F-7 (the artifacts), G-1 (tokens and global styles), G-5 (node
> components), G-6 (run choreography), G-7 (top strip), G-8 (dock), G-9 (mobile timeline),
> G-10 (idle heartbeat), R-2 (artifact stage), R-3 (blocks), R-4 (contact and approval).
> Roadmap tasks added by D-026: G-11 (camera and minimap), G-12 (explorable graph and inspector),
> G-13 (opening sequence), G-14 (command palette), R-7 (three more blocks), R-8 (reading view).
> Decisions: **D-026** (the world, the camera, the pacer and four new surfaces — spec 11 is the
> design, this spec is its tokens and components), D-010 as amended by D-026 (choreography in CSS or
> WAAPI, with the stage spring and the camera as the two exceptions), D-012 and D-020 as amended by
> D-026 (our own graph view, now with pan and zoom on the camera's layer),
> D-016 (`SAMPLE` tag on sample content), D-018 (contact is draft then approve; R9).
> Rulings applied: R1 (attributes), R3 (level names), R4 (statuses and phases), R7 (tokens defined
> here), R9 (the contact flow), R10 (the evaluator's four checks), R12 (one scale transform),
> R13 (approval never changes a size), R14 (focus and `Esc`), R15 (coral is one signal),
> R19 (design checks at the pull request level), R21 (reading animations).
> Assumes spec 01 §1 and §2 (schemas, the nine nodes and their slugs), spec 02 (the graph, the
> shell, and the section "Attributes tests may read"), spec 03 §3, §5 and §7 (the stage, the
> contact flow, the fixture hook), spec 08 (pinning and comparison), spec 09 (the check levels).
> The design source of truth is the two artifacts named in `docs/design/BRIEF.md`. This spec says
> what the code builds from them. Where they disagree, the artifacts win on look and this spec wins
> on behaviour, and the difference becomes an open question for the owner.

---

## 1. Direction

Dark only. Matte graphite surfaces, 1 px hairlines, monospace for anything measured, and colour
reserved for live signal states. No light theme, no theme toggle, no gradients, no glow blurs. The
dock may sit on a static backdrop blur; nothing else uses one and it never animates.

Four rules bind every component in this spec:

1. **Colour comes from tokens.** No component holds a raw colour, duration, easing or size.
2. **Only `transform`, `opacity`, colour properties and `offset-distance` animate.** Never `width`,
   `height`, `top`, `left`, `filter`, `backdrop-filter`, `stroke-dashoffset` or `clip-path`.
3. **Dimming is opacity.** Desaturation comes from a `-dim` token colour, never from a filter.
4. **Every state is drawn.** A component with six statuses has six drawn states on a board, and the
   transition between two of them animates only the properties in rule 2.

And five more the final prototype's own review added (D-026), each of which was a mistake it made
first:

5. **`color-text-faint` is for disabled and placeholder text only.** It is below 4.5:1 on purpose,
   so anything a reader is meant to read takes `text-muted` instead: a zone label, a palette hint,
   the waterfall's axis, an unfilled `IN` line. The token's own `usage` says the same.
6. **A hover border never overrides a live status colour.** The hover rule is scoped to the resting
   state — `[data-status="idle"]:hover`, `[data-lit="idle"]:hover` — so hovering an `active` node
   cannot replace violet with grey. A pointer must not be able to hide what the run is saying.
7. **The hover peek waits `motion.duration.peek-delay` and never covers its own node.** A preview
   that appears instantly is noise while a visitor moves across the world, and one that covers the
   thing it describes is worse than none.
8. **A panel that swaps its content cross-fades.** The stage's body goes to `opacity: 0` over
   `motion.duration.fast`, is replaced, and comes back; it never flashes empty between an answer
   and an inspection.
9. **An interrupted animation fades, it never snaps.** A packet cancelled by a restart goes to
   `opacity: 0` over `fast` with `ease-exit` rather than disappearing mid-flight.

---

## 2. Tokens

**This section is the single definition of the token set (R7).** `docs/design/BRIEF.md` section 3
lists the same names with their starting values, for the designer. Specs 02, 03 and 09 use only
names defined here. The values live in
`design/source/design-system/tokens.json`, and `pnpm design:tokens` generates both targets from it
(spec 08 section 3):

- `src/app/tokens.css` — `color-scheme: dark` and the CSS custom properties on `:root`:
  `--color-*`, `--font-sans` and `--font-mono`, `--type-*`, `--space-*`, `--radius-*`,
  `--border-*`, `--shadow-*`, `--size-*`, `--duration-*`, `--delay-after-*`, `--ease-*` and the
  numeric motion values (`--opacity-dim`, `--scale-active`, `--packet-radius`, the two heartbeat
  intervals); plus one `.type-<style>` class per type style. The motion values are emitted because
  the design system's component CSS reads them as custom properties; the two springs are the only
  things in the `motion` family that are not emitted (section 2.5).
- `src/lib/motion/tokens.ts` — a frozen, typed object exported as `tokens`: durations and delays as
  numbers of milliseconds, easings as strings, the two springs' parameters, the sizes as numbers
  of pixels, and the numeric motion values. The interaction checks read their expected values from
  here and from nowhere else. Its groups are `tokens.duration`, `tokens.delay`, `tokens.easing`,
  `tokens.spring.stage`, `tokens.spring.camera`, `tokens.size` and `tokens.value`; each key is the token's name without its
  family prefix, so `motion.duration.packet` below is `tokens.duration.packet` and
  `size.node-agent-w` is `tokens.size["node-agent-w"]`.

**The shape of `tokens.json` (G-1).** The pinned file is a Claude Design System artifact, and its
shape is the artifact type's, not the nested one this spec first assumed. Every family except
`type` is `{ "tokens": [{ "name", "value", "usage" }] }`, and each `name` is already the CSS custom
property's name without the leading `--`: `color-bg-canvas`, `space-3` (in the family called
`spacing`), `radius-node`, `size-stage-w`, `duration-packet`, `ease-packet`. The family called
`motion` holds `opacity-dim`, `opacity-heartbeat`, `scale-active`, `packet-radius`, the three
`spring-stage-*` numbers and the two heartbeat intervals. `type` holds `families` (`sans` and
`mono`, emitted as `--font-sans` and `--font-mono`) and `groups[].styles[]`, each style with
`fontSize`, `lineHeight`, `fontWeight` and `letterSpacing`. The pinned file is the source of truth:
the generator reads that shape, and the group names below are how this spec and the code talk about
the same tokens.

**The font families (G-1).** Geist and Geist Mono are self-hosted through `next/font` from the
`geist` package, which publishes each as a CSS variable on `<html>`. The generator emits
`--font-sans: var(--font-geist-sans), <the design system's stack>` and the same for `--font-mono`,
so the self-hosted face is used and the design system's stack stays behind it as the fallback. A
type family the application does not self-host is a refusal, not a silent fallback (section 2.5).

### 2.1 Groups

| Group | Names |
|---|---|
| `color` | the surface, border, text and grid names, and ten signal names: `signal-agent`, `signal-memory`, `signal-tool` and `signal-eval`, each with a `-dim` partner, plus `signal-hitl` and `signal-error` — the one coral of section 3.7, which take no `-dim` — brief section 3.1 |
| `type` | `display`, `title`, `body`, `label`, `mono-uri`, `mono-telemetry`, `mono-badge`, `mono-code` |
| `space` | `1`…`7` (4, 8, 12, 16, 24, 32, 48) |
| `radius` | `node`, `card`, `chip`, `badge`, `pill` |
| `border` | `hairline`, `accent` |
| `shadow` | `inset-top`, `stage` |
| `size` | section 2.2 |
| `motion.duration` | section 2.3 |
| `motion.delay` | section 2.4 |
| `motion.easing` | `standard`, `exit`, `packet` |
| `motion.spring.stage` | `stiffness` 320, `damping` 28, `mass` 0.8 |
| `motion.spring.camera` | `stiffness` 16, `damping` 8, `mass` 1 — critically damped (`damping = 2 √(stiffness · mass)`), `ω₀ = 4 rad/s`, settling in about 1.65 s. Far softer than the stage drawer's on purpose: the one thing the camera must never read as is quick |
| `motion.value` | `opacity-dim` 0.22, `opacity-heartbeat` 0.25, `scale-active` 1.03, `packet-radius` 3.5, `heartbeat-interval-min` 6000, `heartbeat-interval-max` 8000, and the camera's three: `camera-zoom-min` 0.16 and `camera-zoom-max` 1.25, which bound a **manual** zoom only, and `camera-padding` 24. The automatic zoom is derived from the free area and the world's box (spec 11 §4.3) |
| the pacer's costs | **not tokens of their own**: each is a sum of the duration tokens of the choreography it waits for, in `MIN_STEPS` (spec 11 §5.1). `hold` and `stagger` exist for them |

### 2.2 Sizes (R7)

Every number that two files would otherwise both contain. `layout.ts` imports these rather than
holding its own constants (spec 02 section 3).

| Token | Value | What it fixes |
|---|---|---|
| `size.stage-w` | 520 px | the artifact stage's width, settled by R9; the graph's shift is derived from it |
| `size.contact-panel-h` | 48 px | the approve/deny panel's height, always reserved below the contact node (R13) |
| `size.node-agent-w`, `-h` | 280, 140 | the core agent node's body |
| `size.node-memory-w`, `-h` | 220, 84 | a memory node |
| `size.node-tool-w`, `-h` | 210, 88 | a tool node's body; the contact node's body is the same, with the strip and the panel reserved below it |
| `size.node-eval-w`, `-h` | 240, 88 | the evaluator's verdict node |
| `size.strip-h`, `size.strip-h-mobile` | 48, 44 | the top strip |
| `size.dock-w` | 672 px | the command dock |

**Version 2 (G-2).** The world grew from nine nodes to twenty-eight in seven zones (spec 02
section 3), which added four kinds and two more always-reserved strips, and made two bodies taller
so that neither clips its own telemetry line — `size.node-tool-h` 76 → 88, because a tool node
carries its URI and its telemetry on separate lines, and `size.node-eval-h` 72 → 88, because the
verdict line names four checks. Both were measured against the interactive prototype.

| Token | Value | What it fixes |
|---|---|---|
| `size.agent-rail-h` | 36 px | the agent's `PLAN → ROUTE → SYNTHESIZE` rail, always reserved below its body |
| `size.tool-io-h` | 34 px | a tool node's `IN / OUT` strip, always reserved below its body |
| `size.node-chip-w`, `-h` | 168, 40 | one memory item chip |
| `size.node-check-w`, `-h` | 150, 56 | one evaluator check node |
| `size.node-output-w`, `-h` | 240, 84 | the answer output node |
| `size.node-registry-w`, `-h` | 240, 80 | the content registry node |
| `size.node-protocol-w`, `-h` | 240, 80 | one machine protocol node |
| `size.reading-w` | 880 px | the reading view's panel, wider than the stage because it holds prose and two code columns |
| `size.minimap-w` | 200 px | the minimap's width; its height is that times `--world-aspect`, which the component takes from the layout |
| `size.dock-band-h` | 176 px | the band the dock occupies. The camera never aims into it (spec 11 §4.2) |

The contact node's reserved space is therefore `size.tool-io-h` **plus** `size.contact-panel-h`. The world's own box is a constant of `layout.ts` rather than a token, because nothing but the layout and the minimap reads it — and the minimap reads it through `--world-aspect`, which the component sets, so a re-laid-out world needs no token change.

### 2.3 Durations

The names are spec 02's where spec 02 names a distinct moment, so one concept has one name
everywhere (R7). Spec 08 section 8 carries the mapping from spec 02's draft names.

| Token | Value | What it times |
|---|---|---|
| `motion.duration.fast` | 120 ms | hover, press, focus ring, a telemetry line appearing |
| `motion.duration.pill` | 180 ms | the agent's phase pill changing word and colour |
| `motion.duration.status` | 300 ms | a node's status style changing: accent, border, text colour |
| `motion.duration.dim` | 300 ms | dimming and undimming: `opacity` on nodes and edges |
| `motion.duration.packet` | 650 ms | one signal packet travelling one edge |
| `motion.duration.eval-flash` | 480 ms | the evaluator's verdict flash on `run-finish` |
| `motion.duration.graph-shift` | 700 ms | a panel's own transform: the reading view in and out, and the opening sequence's title. **Not the graph**: the stage no longer shifts the graph, because opening it reframes the camera (D-026) |
| `motion.duration.heartbeat` | 1400 ms | one idle pulse travelling one edge |
| `motion.duration.stage-settle-cap` | 1000 ms | the cap the stage spring must settle inside (R21) |
| `motion.duration.camera` | 1650 ms | the nominal length of the camera's one automatic move, the stage shift. The camera is a spring and has no duration of its own, so this is the figure the cap below is set from (spec 11 §4.5) |
| `motion.duration.camera-settle-cap` | 1800 ms | **the cap that move must settle inside** (D-026). A bound, not an animation duration |
| `motion.duration.hold` | 420 ms | the beat a finished step is held before the next begins: the pacer's own unit (spec 11 §5.1) |
| `motion.duration.stagger` | 110 ms | the step between one item chip or check node lighting and the next |
| `motion.duration.peek-delay` | 260 ms | how long a pointer rests on a node before its hover peek appears |

`status` and `dim` share a value and are two names, because one is a colour change and the other an
opacity change, and the design may split them without a code change. The same is true of
`color.signal-error` and `color.signal-hitl` (section 3.7).

**The packet's duration is one fixed token (R7).** It is `motion.duration.packet` for every edge,
outbound and inbound alike, and it is **not** scaled by the edge's length. Spec 09's check compares
it with the token exactly, and a scaled duration would match no token. Spec 02's draft scales it;
spec 02 drops the scaling.

### 2.4 Delays

A step that must wait for an earlier step needs a delay, and a delay has to be a token to be
checkable — spec 09 compares `delay` with the token and allows no tolerance, and rule 8's script
fails a duration literal inside a `transition` declaration. So:

**For every duration token, the generator emits a delay token of the same value**, named
`motion.delay.after-<name>` (`--delay-after-pill`, `--delay-after-packet`, …), plus
`motion.delay.none` = 0. Nothing is typed twice: the generator writes
`--delay-after-pill: var(--duration-pill)`.

The choreography table's **Delay** column names the delay token for each step. A step with order `1`
takes `none`. A step with order `2` takes the delay token of the step it follows; where it follows
two steps that run together, it takes the longer one's. This is the derived rule, and spec 08's
interaction check computes the expected delay from the table rather than looking one up.

### 2.5 What the generator refuses

- `tokens.json` does not validate against the Zod schema of `scripts/design-tokens.mjs`;
- a token named in brief section 3 is missing — the required names are the ones section 2.1 to
  2.3 list, and the script holds that list;
- `signal-agent`, `signal-memory`, `signal-tool` or `signal-eval` has no `-dim` partner (the two
  corals take none, section 3.7);
- a duration or a size is not an integer;
- a motion value is not a number;
- a colour is not parseable;
- one of the eight type styles is missing, a style names a family the file does not define, or a
  family has no self-hosted `next/font` variable in the generator's table;
- a delay token is written by hand instead of derived.

A spring's parameters, not its curve, are the source of truth, so the two springs — the stage's and
the camera's — are the parts of the `motion` family that are not emitted into `tokens.css`. They
live in `src/lib/motion/tokens.ts` as `tokens.spring.stage` and `tokens.spring.camera`.

(CSS can approximate a spring with `linear()` — `motion` compiles one that way — but the
approximation is an output, never the definition.)

**What the generator's required list covers.** `scripts/design-tokens.mjs` holds the names of
sections 2.1 to 2.3 that it refuses to generate without. That list is version 1's; the names D-026
adds are emitted from `tokens.json` like any other token but are not yet required. **G-11 adds them
to the script's list** in the same pull request that first reads them, which is the pull request
that can also prove they are there. Until then a missing v2 token is a build error at its use site
rather than a refusal here, which is weaker and is why it is written down.

### 2.6 The values the final prototype still owes

**Four**, all the camera's, and they have no values yet because three prototypes of the camera were
rejected in turn — "camera jumps right and left", then "the camera moves left and right and also
crazy fast and it's kinda hard to follow" — and the design that answers the third verdict has not
been built yet:

- `motion.spring.camera.stiffness`, `.damping`, `.mass` — soft, and critically damped so the spring
  cannot overshoot: `damping = 2 √(stiffness · mass)`. It must settle in about 1.4 to 1.8 seconds,
  inside `motion.duration.camera-settle-cap`.
- `motion.value.camera-zoom-min` — the floor a run's outward zoom may reach. It follows from the
  type: no text may render below about 9 px, and the smallest type in a node is 10 px (spec 11
  §2.2's second constraint).

**G-11 adds all four to `design/source/design-system/tokens.json`** and runs `pnpm design:tokens`,
which is why G-11 is the task that both receives the numbers and builds the loop. No session invents
one: a camera parameter chosen by hand is exactly the kind of number this spec exists to prevent.

**The pacer's costs are not in this list.** They are already in, in
`src/lib/replay/pacer.ts`'s `MIN_STEPS`, and each is a sum of the duration tokens of the
choreography it waits for rather than a token of its own (spec 11 §5.1). `hold`, `stagger` and
`peek-delay` are the three duration tokens that exist for them.

---

## 3. Components

Every surface carries `shadow.inset-top`. Every node carries `radius.node` and a 1 px
`border-subtle`. **A status never changes a size (R13).**

The status of a node is a `data-status` attribute set by a small client part that subscribes to one
store slice (`useNodeStatus(id)`, spec 02). All of the look of a status is CSS on that attribute, so
the server-rendered HTML is already correct for `idle` and no JavaScript is needed to see the idle
graph.

The statuses below are spec 01's and spec 02's, as fixed by R4. They are not re-decided here.

### 3.1 Core agent node — `size.node-agent-w` × `size.node-agent-h`

| Part | `data-part` | Anatomy |
|---|---|---|
| Status dot | `status-dot` | 6 px, `signal-agent` while the agent is working, `text-faint` when idle |
| URI | `uri` | `type.mono-uri`, `text-muted` |
| Role badge | `role-badge` | `SR. SOLUTIONS ARCHITECT`, `type.mono-badge`, `text-muted` |
| State pill | `phase-pill` | `radius.pill`, `type.mono-badge`, 1 px border; see below. **Its width is fixed to the widest phase word, so the pill never animates a width** |
| Footer | `telemetry` | hairline above, `type.mono-telemetry`, `text-muted` |

`data-phase` on the node, one of the eight phases of R4:

| Phase | Pill border and text | Footer, and the event field each value comes from |
|---|---|---|
| `IDLE` | `text-muted` | `MODEL: <config.model> · --ms · TOOLS <tool node count> READY` (four, brief section 5.1) |
| `PLANNING` | `signal-agent` | unchanged from `IDLE` until a tool call |
| `ROUTING` | `signal-agent` | `<steps> STEPS`, counted from the `tool-call` events seen so far |
| `SYNTHESIZING` | `signal-agent` | unchanged |
| `AWAITING_APPROVAL` | `signal-hitl` | `AWAITING APPROVAL`, with the icon of section 3.7 |
| `VERIFIED` | `signal-eval` | `<run-finish.totalMs>ms · <usage.inputTokens>/<usage.outputTokens> TOK · <usage.steps> STEPS` |
| `FAILED` | `signal-error` | the same, plus the first failing evaluator check's name |
| `ERROR` | `signal-error` | `run-error.message`, one line |

Every value in the footer is a field of an event (rule 3); nothing is derived except the step count
while a run is in flight, which is the count of events seen, not an estimate. There is no timer.

**The three-step rail (D-026).** `ag-rail`, `size.agent-rail-h`, in space `layout.ts` always
reserves below the body, so it is in every phase and changes no size. Three words — `PLAN`, `ROUTE`,
`SYNTHESIZE` — each `idle`, `active` or `done`, derived from `data-phase` and nothing else, with a
hairline separator between them that goes `text-faint` once the step before it is `done`. Only
`color` and `background-color` animate, over `motion.duration.pill`. It is `aria-hidden`: the pill
already says the phase in words, and the rail is a second reading of the same fact.

### 3.2 Memory node — `size.node-memory-w` × `size.node-memory-h`

Statuses (R4): `idle | active | done | error`. A 3 px left accent bar (`data-part="accent"`), a
title, a URI (`data-part="uri"`), and a telemetry line (`data-part="telemetry"`) that exists only
after the node has been read.

| `data-status` | Accent bar | Border | Telemetry line |
|---|---|---|---|
| `idle` | `signal-memory-dim` | `border-subtle` | absent |
| `active` | `signal-memory` | `signal-memory` at 40 % | `READING…` |
| `done` | `signal-memory-dim` | `border-subtle` | `<itemCount> items · <durationMs>ms` |
| `error` | `signal-error` | `signal-error` at 40 % | the message, with the error icon beside the words |

A memory read is a tool call (D-002), so a memory node reaches `error` when that call fails.

### 3.3 Tool node — `size.node-tool-w` × `size.node-tool-h`

Statuses (R4): `idle | active | done | error | awaiting-approval | denied`. The same anatomy with
`signal-tool`.

| `data-status` | Accent bar | Border | Telemetry line |
|---|---|---|---|
| `idle` | `signal-tool-dim` | `border-subtle` | absent |
| `active` | `signal-tool` | `signal-tool` at 40 % | `CALLING…` |
| `done` | `signal-tool-dim` | `border-subtle` | the result summary and `<durationMs>ms` |
| `error` | `signal-error` | `signal-error` at 40 % | the message, with the error icon beside the words |
| `awaiting-approval` | `signal-hitl` | `signal-hitl` | `AWAITING APPROVAL`, with the approval icon |
| `denied` | `border-active` | `border-subtle` | `DENIED`, `text-faint` |

**The IN / OUT strip (D-026).** `ag-io`, `size.tool-io-h`, in reserved space below every tool's
body — the contact node's approval panel sits below that again. Two `mono` lines with a fixed 24 px
key column: `IN` from the `tool-call` event's input, `OUT` from the `tool-result`'s summary, item
count and measured duration. At rest both read `—` in `text-faint` — a placeholder, which is what
rule 5 allows it for; a filled line is `text-muted`,
and `signal-tool` while the call is open. It is `aria-hidden` — the same two values are in the
telemetry line, the run log and the inspector — and it changes no size in any status.

### 3.4 The approve/deny panel (R13)

`tool://contact-dispatch` is the only node with an approve/deny panel, and **the panel never changes
a size**. `layout.ts` always reserves `size.contact-panel-h` below the contact node's body, from the
idle board onward (boards D1–D3 show that space empty). The panel fades in there; nothing around it
moves.

The panel (`data-part="approval-panel"`) holds two 32 px buttons side by side with `space.2` between
them, `type.mono-badge`, `radius.chip`. `Approve` is bordered and lettered in `signal-eval`, `Deny`
in `signal-error`. Both are real buttons in tab order. On mobile they stack full width at 44 px each
and the reserved space is taller by the same rule.

### 3.5 Evaluator node — `size.node-eval-w` × `size.node-eval-h`

Statuses (R4): `idle | verified | failed | ungrounded`. The evaluator runs **four** checks (R10):
`schema`, `grounding`, `tool-use`, `completion`.

| `data-status` | Accent bar | Result line (`data-part="verdict"`) |
|---|---|---|
| `idle` | `signal-eval-dim` | absent |
| `verified` | `signal-eval` | `SCHEMA ✓ · GROUNDING ✓ · TOOL USE ✓ · COMPLETION ✓` |
| `failed` | `signal-error` | the four checks with the failing ones marked, the first failing one named |
| `ungrounded` | `signal-error` | `TOOL USE ✗ · UNGROUNDED` — the verdict when the answer followed no tool result |

The node's label says what it checks, so it never claims to judge the prose.

> `verified | failed | ungrounded` are the evaluator's own statuses under R4. The consistency review
> asked for `done` / `error` from spec 02's generic `NodeState['status']`; R4 overrides it, and spec
> 02's reducer carries the evaluator's four values.

### 3.6 Edges and the signal packet

An edge is a `<path>` in the single SVG layer behind the nodes (`data-edge-id`): 1 px,
`border-subtle`. An edge whose node is `active` is stroked in that node's signal colour at 40 %
opacity.

The packet is a circle of `motion.value.packet-radius` in the node's signal colour, moved along the
edge with `offset-path: path(…)` and an animation of `offset-distance` from `0%` to `100%` (reversed
on the way back). It is **never** SMIL `<animateMotion>`: a test cannot read SMIL through
`document.getAnimations()` and CSS cannot switch it off under reduced motion (D-010).

The SVG layer and the nodes sit on **one** layer scaled by a single
`transform: scale(var(--graph-scale))` (R12), so geometry, type and packet paths scale together and
the packet's path coordinates stay the layout's own.

### 3.7 Coral: one signal, two states (R15)

`color.signal-hitl` and `color.signal-error` start at the same coral. Coral means **"needs a
human"**. The two states are told apart by three things, never by hue:

- **Motion.** The approval state pulses (`opacity` between 1 and 0.6, `motion.duration.status`,
  alternating). The error state is static.
- **A text label.** `AWAITING APPROVAL` or the error's message. Never an icon alone.
- **An icon** beside the words: a hand for approval, a triangle for error, both 12 px, drawn from
  the token colour and `aria-hidden` (the words carry the meaning).

Whether the two should become different hues is a question for F-7, when the design is made.

### 3.8 Top strip — `size.strip-h` (mobile `size.strip-h-mobile`)

`bg-surface`, 1 px bottom border. Left: the URI, a 6 px status dot, `ONLINE · <REGION>` with the
region read from the environment and never a literal, and the mode badge
(`REPLAY · recorded <date>`, `REPLAY · fixture <name>`, or `LIVE`; spec 03 §2 owns its words).
Centre: the mode switcher as a `tablist` of three `tab`s inside a 1 px bordered group, the selected
one on `bg-elevated` with `text-primary`, and `data-mode` on the app root. Right: GitHub, LinkedIn
and `/resume` links, and a `⌘K` hint in `type.mono-badge`.

Two findings from building it (G-7), both reported back to F-7 (#7):

- **The source tag fails contrast as the design system paints it.** `.ag-tag` is `color-text-faint`
  on `color-bg-elevated`, which axe measures at 2.79:1 against a 4.5:1 requirement. The design
  system reserves `color-text-faint` for disabled and placeholder text, and the source tag is
  neither, so the app's stylesheet gives the strip's tag `color-text-muted` (5.6:1). The `SAMPLE`
  tag on a block has the same gap and is R-3's to carry.
- **Below 768px the strip is `size.strip-h-mobile` and holds the identity and the mode tabs only.**
  At 390px those two already fill the row, so the links and the `⌘K` hint collapse away, as the
  pinned prototype's mobile rule does. The hint belongs hidden on a phone; the links do not, and
  #61 carries them into the mobile view.

### 3.9 Command dock — `size.dock-w`, `space.5` above the bottom edge

`bg-surface` at 80 % over a static backdrop blur, 1 px border, `radius.card`. A 44 px prompt input on
`bg-sunken`, and a row of four query chips, each with `data-chip-id`.

| State | Look |
|---|---|
| Input, live prompts off | `text-faint` placeholder, `aria-disabled`, a one-line explanation beside it, no caret |
| Input, focused | border `border-active`, focus ring (section 5) |
| Input, live prompts on (M6) | caret, `text-primary` |
| Chip rest | `bg-elevated`, 1 px `border-subtle`, `type.label` |
| Chip hover | border `border-active` |
| Chip focus | focus ring, border `border-active` |
| Chip pressed | `transform: scale(0.98)` |
| Chip disabled | `text-faint`, border `border-subtle`, no hover change |

The disabled chip is a style the shell does not reach: the chips stay enabled for the whole of a
run and a click restarts it (ruling P4, 2026-11-28; spec 02 section 9). It stays in the system for
`/e2e/states` and for any later state that needs it.

### 3.10 Artifact stage — `size.stage-w` on desktop, a 72 % bottom sheet on mobile

`bg-surface`, `shadow.stage` (static), `data-stage` on the stage root. A header with the question,
the mode badge, the verdict line, a close button (`aria-label="Close artifact stage"`), the
narrative, the blocks, and a footer with the run's telemetry.

Behaviour is spec 03 §3's, as amended by **R14**:

- On desktop the stage is a `complementary` landmark. **It is not a modal and never traps focus**,
  including while an approval is pending.
- On open, focus moves to the stage's first heading (`tabindex="-1"`).
- `Esc` closes it and returns focus to whatever opened it — **except while an approval is pending,
  when `Esc` neither closes the stage nor denies.** `DENY` is the way out. An accidental key must
  not discard a decision.
- While an approval is pending, focus moves to `APPROVE`.
- On mobile it is a modal `dialog` and **does** trap focus while open, because it covers the page.

### 3.11 Blocks — seven of them (R8, plus two from D-026)

Each block is a card on `bg-surface` with `radius.card` and `space.4` padding.

- **ADR card** (`block-adr`) — title, the decision in one line, and a `tablist` of `NAIVE` and
  `ENTERPRISE`. Both panels are drawn; switching tabs animates no size.
- **Topology card** (`block-topology`) — a static diagram, 1 px connectors, labels in
  `type.mono-uri`.
- **Stack matrix** (`block-stack`) — a table; header row on `bg-elevated`, hairline dividers, the
  "why" column in `text-muted`.
- **Repo card** (`block-repo`) — rows from `inspect_github`: repository name, description, language,
  stars and `pushedAt`, with `fetchedAt` shown as `cached <time>` in `type.mono-telemetry`
  (spec 01 §1.6, spec 03 §4).
- **Contact card** (`block-contact`) — name, email and message fields plus a `SEND` button. Its
  `state` values are spec 01 §1.6's and no others: `form` (drawn twice, empty and filled),
  `awaiting-approval` (`SENDING…`, button disabled), `sent` (the form replaced by a confirmation
  line), `failed` (an error line above the button, the error icon beside the words, and
  `aria-describedby` from the control to that message), and `denied` (the draft still on screen so
  the visitor can edit and submit again, spec 03 §5) — which board N2 does not yet draw, and F-7
  adds its cell.
- **Sequence diagram** (`block-sequence`) and **code comparison** (`block-code`) — section 3b.12,
  added by D-026. The **run waterfall** (`block-waterfall`) is drawn like a block and is not one: it
  is a view of the run's own events, so it has no `sample` field and no `SAMPLE` tag.

**Sample content.** While an item carries `sample: true` (D-016), its card shows a `SAMPLE` tag in
the top-right: `type.mono-badge`, `radius.badge`, `text-faint` on `bg-elevated`. The tag is part of
the block, not of the page, so it travels with the item everywhere it is shown, `/resume` included.

### 3.12 Mobile timeline card

The node's title, URI, status pill and telemetry line, with the vertical connector entering the top
and leaving the bottom. The connector's **fill** is an overlay segment scaled by
`transform: scaleY()` — see section 4.3. The timeline is an ordered list (`<ol>`) and is also the
accessible run log on desktop, where it is visually hidden (spec 03 §8).

### 3.13 Agent trace row

A timestamp in `type.mono-telemetry`, the event name in `type.mono-badge`, and the payload as
`type.mono-code` JSON on `bg-sunken`. **Raw events only (R16).** Any total on screen is a field of
`run-finish`; nothing is summed in the browser. An empty field is empty, never `--`.

### 3.14 Résumé page

`/resume` uses type, hairlines and the two text colours only. No signal colour, no motion, no client
JavaScript. One 720 px column, centred.

---

## 3b. Components D-026 adds

Each has a pinned preview and README under `design/source/design-system/components/`, named in
brackets. Spec 11 owns what each one is *for*; this section owns its anatomy and its states.

### 3b.1 Item chip — `size.node-chip-w` × `size.node-chip-h` (`ItemChip`)

One content item beside its cluster. `data-lit`: `idle`, `lit` — **not** a status, because a chip is
not a call. Anatomy: a 3 px accent inset 6 px top and bottom, the content id in `mono-telemetry`,
the short title in `label`, clipped with an ellipsis.

| `data-lit` | Accent | Border | Id |
|---|---|---|---|
| `idle` | `signal-memory-dim` | `border-subtle` | `text-muted` |
| `lit` | `signal-memory` | `signal-memory` at 40 % | `signal-memory`, and the chip takes `scale-active` |

`data-dimmed` is the run's dimming at `opacity-dim`, as everywhere. A chip lights **only** from a
`tool-result`'s `sourceIds` (spec 11, section 3). It is a plain `<button>` named by the item's URI,
with no `role` override, so its role is `button`.

### 3b.2 Check node — `size.node-check-w` × `size.node-check-h` (`CheckNode`)

One of the evaluator's four checks. `data-status`: `idle`, `pass`, `fail`.

| `data-status` | Border | Name | Mark | Detail |
|---|---|---|---|---|
| `idle` | `border-subtle` | `text-muted` | `·` in `text-faint` | empty |
| `pass` | `signal-eval` at 40 % | `text-primary` | `✓` in `signal-eval` | the check's `detail`, `text-faint` |
| `fail` | `signal-error` at 40 % | `signal-error` | `✗` in `signal-error` | the `detail`, `signal-error` |

The detail is clamped to two lines; the full text is in the inspector. The mark is never the only
difference: the name's colour and the border move with it.

### 3b.3 Output, registry and protocol nodes (`WorldNodes`)

- **Output** (`size.node-output-*`), `artifact://answer`: `data-status` `idle`, `active`, `done`,
  in `signal-agent` — amber, because the answer is the agent's own product. Its telemetry line is
  the count of `block` events, as words: `2 blocks`.
- **Registry** (`size.node-registry-*`) and **protocol** (`size.node-protocol-*`): accent
  `border-subtle`, **no signal colour in any state**, and never dimmed by a run, because nothing
  about them changes while the agent works. They are structure, and structure is grey.

### 3b.4 Zone bracket and label (`ZoneLabel`)

Four 26-unit corner arms as one `<path>` in `border-subtle` at `0.8` opacity — corners, not a box,
because a rectangle reads as a container and fights the node borders — and the label in `mono-badge`
at `text-muted`, 20 units above the top-left corner. The zone's box is computed from the nodes in
it (spec 11 §2.4). No colour, no state, `aria-hidden`.

### 3b.5 Minimap — `size.minimap-w` (`Minimap`)

The world at a scale, one `<div>` per node, placed from the layout's own boxes. `data-kind` gives
the resting colour (`border-active`, `text-muted` for the agent); `data-lit` gives the live one
(`memory`, `tool`, `agent`, `eval`, `error`) from the same node status the world reads. The camera's
rectangle is a 1 px `focus-ring` outline moved by `transform` only, every frame, never animated.
Its height is the width times `--world-aspect`, which the
component sets from the layout. `aria-hidden`; hidden below 768 px and outside `human` mode.

### 3b.6 View control (`Minimap`'s README covers its placement)

A floating group in the canvas's top-left: `RECENTER`, and nothing else. There is no mode to
choose (spec 11 §4). 22 px `mono-badge` buttons, hairline, `radius.badge`; the pressed one takes
`bg-elevated` and `border-active`. No blur: section 1's one backdrop blur is still the dock's alone.
Hidden below 768 px.

### 3b.7 Hover peek (`Inspector`)

A one-line `mono` preview beside a hovered node, on `bg-elevated` with a hairline, max 320 px,
animating `opacity` only over `motion.duration.fast`. It appears after
`motion.duration.peek-delay` (260 ms) of the pointer resting, and it is **placed so that it never
covers its own node** — above it where there is room, below it otherwise, and clamped inside the
canvas. `aria-hidden`, and it carries nothing that is not also in the node or its inspector: a
hover is never the only way to learn something.

### 3b.8 Opening sequence (`Inspector`'s README notes it; spec 11 section 8 owns the timing)

A centred title over the canvas: the name in `display` at 40/44, one line of role in `body`
`text-muted`, and `Press any key to skip` in `mono-badge` `text-faint`. The overlay animates
`opacity` only, over `motion.duration.graph-shift`. The nodes and edges fade in behind it. Off under
reduced motion and below 768 px.

### 3b.9 Command palette (`CommandPalette`)

A scrim of `bg-canvas` at 60 %, a `border-active` box at `radius.card` with `shadow.stage`, a 48 px
field on `bg-sunken`, and rows of three fixed columns: kind in `mono-badge` at 76 px, label in
`label`, hint right-aligned in `mono-telemetry` at `text-muted` (rule 5: a hint is read). The selected row is `bg-elevated` and carries
`aria-selected="true"`. Only `opacity` and `background-color` animate. A modal `dialog` holding a
`combobox` and a `listbox`; it traps focus while open.

### 3b.10 Inspector (`Inspector`)

The stage in inspect mode: the same width, spring, focus rules and `Esc` as section 3.10, with the
badge reading `Inspect · <uri>`, an empty verdict line, and a footer that says nothing ran. The
body **cross-fades** when it swaps between an answer and an inspection (rule 8). Adds
`ag-stage__close` (28 px, hairline, `text-muted`) and `ag-inspect__row` for an item row. Spec 11
section 6 lists what each node kind shows.

### 3b.11 Reading view — `size.reading-w` (`ReadingView`)

880 px on desktop, an 88 % bottom sheet on mobile, `bg-surface` with `shadow.stage`. A 2 px progress
rail scaled by the panel's own scroll. Inside, a 720 px column: the id and kind in
`mono-telemetry`, a close button, the title in `display`, a lede at 18/28 in `text-primary`, a
hairline figure with a `mono-telemetry` caption, sections as `title` + `body`, and a row of figures
— value in `display`, unit in `mono-badge`, note in `body` — each carrying the item's `SAMPLE` tag.
It enters and leaves by `transform` over `motion.duration.graph-shift`, unfilled.

### 3b.12 Three more blocks (`SequenceBlock`, `CodeCompareBlock`, `WaterfallBlock`)

- **Sequence diagram** (`block-sequence`) — lanes 118 px apart, the head in `mono-telemetry`
  `text-primary` over a 1 px `border-subtle` line; steps 42 px apart, a 1 px `text-muted` arrow with
  a solid head and the message above it. **No colour.** One `<svg role="img">` in a scrollable
  wrapper.
- **Code comparison** (`block-code`) — two `mono-badge` labels over two `ag-code` wells, one column
  in the stage and two in the reading view, by a rule on the container. No syntax colour.
- **Run waterfall** (`block-waterfall`) — two rows per call: the node's label and a 16 px
  `bg-sunken` track with a 10 px bar, then the tool and its three numbers in `mono-telemetry`. The
  bar is the node's kind at `-dim`, or `signal-error` for a failed call, placed and sized by the
  events' own offsets. The axis says `0ms` and the run's `totalMs` and nothing between, in
  `text-muted` (rule 5).

---

## 4. Choreography

One row per `AgentEvent` from `docs/ARCHITECTURE.md` §4, plus the pieces of motion no single event
drives. The **Order** column numbers steps within one event, and the **Delay** column names the
delay token that makes the order real (section 2.4): `1` and `1a`/`1b` start together with
`delay.none`; a later step carries the delay token of what it follows.

Every animation here is a CSS transition, a CSS animation or a Web Animations API call, so the
collector of spec 09 (R21) records it and the assertions compare `duration`, `delay` and `easing`
with `src/lib/motion/tokens.ts`. There are **two** exceptions, both by name: the stage spring
(section 4.5) and the camera (section 4.6).

### 4.1 Desktop

| Event | Order | Delay | Element | Property | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|---|
| `run-start` | 1a | none | agent phase pill → `PLANNING`, and the rail's first step → `active` | `color`, `border-color` | `pill` | `standard` | set at once |
| | 1b | none | every non-agent node, every edge — **except the registry and the protocol nodes, which a run does not touch** | `opacity` → `opacity-dim` | `dim` | `exit` | set at once |
| | 1c | — | the idle heartbeat | cancelled | — | — | never ran |
| | 1d | — | **the camera does not move**, here or anywhere else in a run (spec 11 §4) | — | — | — | the same |
| `tool-call` | 1 | none | agent phase pill → `ROUTING` | `color`, `border-color` | `pill` | `standard` | set at once |
| | 2a | after-pill | the called node | `opacity` → 1 | `dim` | `standard` | set at once |
| | 2b | after-pill | the called node | `transform: scale(scale-active)` | `status` | `standard` | set at once |
| | 2c | after-pill | the called node's accent and border | `background-color`, `border-color` | `status` | `standard` | set at once |
| | 2d | after-pill | its edge | `stroke`, `opacity` | `status` | `standard` | set at once |
| | 2e | after-pill | a packet on that edge, agent → node | `offset-distance` 0 → 100 % | `packet` | `packet` | no packet |
| `tool-result` | 1 | none | a packet on that edge, node → agent | `offset-distance` 100 → 0 % | `packet` | `packet` | no packet |
| | 2a | after-packet | the node → `done` | accent and border `background-color`, `border-color` | `status` | `standard` | set at once |
| | 2b | after-packet | the node | `transform` → `scale(1)` | `status` | `standard` | set at once |
| | 2c | after-packet | its telemetry line and its `OUT` line | `opacity` 0 → 1, `color` | `fast` | `standard` | set at once |
| | 2d | after-packet | **each chip named in `sourceIds` → `data-lit="lit"`**, one every `motion.duration.stagger` in the result's own order | accent and border `background-color`, `border-color`; `transform: scale(scale-active)` | `status` | `standard` | set at once, all together |
| `tool-error` | 1a | none | the node → `error` | accent and border `background-color`, `border-color` | `status` | `standard` | set at once |
| | 1b | none | the node | `transform` → `scale(1)` | `status` | `standard` | set at once |
| | 1c | none | its message line and error icon | `opacity` 0 → 1 | `fast` | `standard` | set at once |
| | — | — | no packet returns | — | — | — | the same |
| `approval-request` | 1a | none | contact node → `awaiting-approval` | accent and border `color` | `status` | `standard` | set at once |
| | 1b | none | the same node, pulsing (section 3.7) | `opacity` 1 ↔ 0.6, alternating, infinite | `status` | `standard` | **`animation: none`** — no object is created |
| | 1c | none | the approve/deny panel in its reserved space | `opacity` 0 → 1 | `fast` | `standard` | set at once |
| | 2 | after-status | focus moves to `APPROVE` | — | — | — | the same |
| `approval-response` | 1 | none | the pulse ends; contact node → `active` (approved) or `denied` | accent and border `color` | `status` | `standard` | set at once |
| | 1b | none | the panel leaves its reserved space | `opacity` 1 → 0 | `fast` | `exit` | set at once |
| | 2 | after-status | approved: a packet agent → node | `offset-distance` 0 → 100 % | `packet` | `packet` | no packet |
| `synthesis-start` | 1 | none | agent phase pill → `SYNTHESIZING` | `color`, `border-color` | `pill` | `standard` | set at once |
| `text-delta` | — | — | **nothing in the graph** | — | — | — | — |
| `block` | 1a | none | the new block inside the stage | `opacity` 0 → 1, `transform: translateY(4px)` → none | `fast` | `standard` | set at once |
| | 1b | none | **the output node → `active`**, and a packet agent → output | accent and border `background-color`, `border-color`; `offset-distance` 0 → 100 % | `status`, `packet` | `standard`, `packet` | set at once, no packet |
| `eval-result` | 1 | none | evaluator node → `verified`, `failed` or `ungrounded` | accent and border `color`, `opacity` → 1 | `status` | `standard` | set at once |
| | 2a | after-status | its verdict line | `opacity` 0 → 1 | `fast` | `standard` | set at once |
| | 2b | after-status | **each check node → `pass` or `fail`**, staggered by `motion.duration.stagger` in the event's own check order | border `border-color`, name and mark `color` | `status` | `standard` | set at once, all together |
| `run-finish` | 1 | none | the evaluator's verdict flash | `opacity` 1 → 0.4 → 1, once | `eval-flash` | `standard` | **`animation: none`** |
| | 2 | after-eval-flash | agent phase pill → `VERIFIED`, `FAILED` or `AWAITING_APPROVAL` | `color`, `border-color` | `pill` | `standard` | set at once |
| | 3a | after-eval-flash | every dimmed node and edge | `opacity` → 1 | `dim` | `standard` | set at once |
| | 3b | after-eval-flash | **the camera's one automatic move**: the agent's pin slides to the centre of the remaining area and the zoom follows, in one retarget | `transform` on the world layer | spring `camera`, inside `camera-settle-cap` | — | **set at once, no spring** |
| | 3c | after-eval-flash | the stage drawer enters | `transform: translateX(100%)` → none | spring `stage` | — | set at once, no spring |
| | 4 | — | focus moves to the stage's heading; the live region announces the verdict | — | — | — | the same |
| `run-error` | 1 | none | agent phase pill → `ERROR` | `color`, `border-color` | `pill` | `standard` | set at once |
| | 2 | after-pill | every dimmed node and edge | `opacity` → 1 | `dim` | `standard` | set at once |
| | — | — | no stage opens; the message is in the agent footer and the live region | — | — | — | the same |

### 4.2 The contact run (R9, D-018)

Contact is **draft, then approve**. The tool never sends; the browser posts to `/api/contact` when
the human presses `APPROVE`. That changes the order of the rows above, not their timings.

| Step | Event | What the choreography does |
|---|---|---|
| 1 | `run-start` | as section 4.1 |
| 2 | `tool-call` on `tool_contact_dispatch` | as section 4.1: the node goes `active`, the packet travels out |
| 3 | `approval-request` | the `approval-request` rows: coral, pulsing, panel in, focus to `APPROVE` |
| 4 | optional `text-delta`, then `block` | the contact card arrives on the stage, which opens on the first `block` (spec 03 §3) |
| 5 | `eval-result` | the `eval-result` rows |
| 6 | `run-finish` | the `run-finish` rows, but the phase goes to **`AWAITING_APPROVAL`**, not `VERIFIED`, and the stage is already open on the contact card. Board D4 is this state |
| 7 | `approval-response` | the `approval-response` rows. `DENY` ends here: the node is `denied` and the phase stays `AWAITING_APPROVAL` until step 8 |
| 8 | `tool-result` or `tool-error` for that call | the ordinary rows, with the duration the browser measured; **then** the phase pill moves to `VERIFIED` or `FAILED` over `pill` |

Every other event after `run-finish` is ignored by the reducer (spec 02), so no other row fires
twice. A `run-start` always begins a new run; there is no resume, so nothing resets a run midway.

### 4.3 Motion no single event drives

| Piece | Order | Delay | Element | Property | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|---|
| Idle heartbeat (G-10) | 1 | none | one packet, agent → a random node, at `opacity-heartbeat` | `offset-distance` 0 → 100 % | `heartbeat` | `packet` | never starts; the client checks the media query itself |
| | 2 | — | repeats after a random `heartbeat-interval-min…max` | — | — | — | — |
| | — | — | stops on `run-start`, resumes when the store is idle again; **does not run on mobile** | — | — | — | — |
| Stage close | 1a | none | the drawer leaves | `transform: translateX` → `100%` | spring `stage` | — | set at once |
| | 1b | none | the camera's move back: the pin returns to the full-width centre and the zoom with it | `transform` on the world layer | spring `camera`, inside `camera-settle-cap` | — | **set at once, no spring** |
| Reading view | 1 | none | the panel enters or leaves | `transform: translateX(100%)` ↔ none | `graph-shift` | `standard` | set at once, unanimated |
| | 2 | — | its progress rail follows the panel's own scroll | `transform: scaleX()` | — | — | the same; a scroll is not motion done to the reader |
| Opening sequence | 1 | none | the title overlay | `opacity` 0 → 1 | `graph-shift` | `standard` | **never runs** |
| | 2 | — | each node, in order of distance from the agent, 34 ms apart; each edge 20 ms apart | `opacity` 0 → 1 | `dim` | `standard` | **never runs** |
| | 3 | — | **the camera does not move at all**: the world arrives into a still view (spec 11 §8) | — | — | — | the same |
| | 2 | — | focus returns to the trigger | — | — | — | the same |
| Hover and press | 1 | none | chips, buttons, links, mode tabs | `border-color`, `color`, `background-color`; `transform: scale(0.98)` on press | `fast` | `standard` | colour only, no scale |
| Focus ring | 1 | none | any focusable element | `outline-color` only. The offset is static **because section 1 rule 2's allow-list does not include it** — `outline-offset` is an animatable length, so the reason is the rule, not the engine | `fast` | `standard` | set at once |

No transition uses `transition-property: all`. Every one names its properties.

**Reduced motion is implemented as `animation: none`, not as a zeroed duration.** A
`transition-duration: 0s` creates no transition object, which is what is wanted; an
`animation-duration: 0s` still creates a `CSSAnimation` that runs and finishes, so the heartbeat and
the two flashes would still produce objects. Under `@media (prefers-reduced-motion: reduce)` their
`animation` shorthand is `none`. The check then has nothing to find, and an animation with infinite
iterations is a failure under reduced motion whatever its iteration duration is (spec 09).

### 4.4 The mobile timeline

The mobile timeline receives the same events and the same tokens. What changes is what moves.

| Event | Mobile behaviour |
|---|---|
| `run-start` | steps that have not run drop to `opacity-dim` over `dim`; the first step is scrolled into view (`scrollIntoView({ behavior: 'smooth' })`, and `'auto'` under reduced motion — **spelled `behavior`**; the British spelling is silently ignored and would make every scroll instant) |
| `tool-call` | the step's card comes to `opacity` 1 over `dim` and `scale(scale-active)` over `status`; the **connector segment above it fills** by animating `transform: scaleY(0)` → `scaleY(1)` on an overlay segment in the node's signal colour, over `packet` with `ease-packet`, `transform-origin: top`. There is no travelling dot on mobile: `offset-distance` moves an element along a path and cannot ink one, and `stroke-dashoffset` and `clip-path` are outside rule 2 |
| `tool-result` | the card → `done` over `status`, its telemetry line fades in over `fast`; the filled connector segment stays, because it is a scaled overlay and not an animation that reverts. No return packet: there is nothing to travel back to |
| `tool-error` | the card → `error` over `status`, message and icon fade in over `fast`; the connector segment above it fills in `signal-error` |
| `approval-request` | the contact step → `awaiting-approval` and pulses; the two buttons fade into their reserved space, stacked full width at 44 px; focus moves to `APPROVE`; the step is scrolled into view |
| `approval-response` | as desktop, without the packet |
| `synthesis-start` | the agent step's pill changes over `pill` |
| `text-delta` | **nothing in the timeline**, as on desktop; the text goes to the sheet's narrative |
| `block` | as desktop, inside the sheet |
| `eval-result` | the evaluator step changes over `status` |
| `run-finish` | the verdict flash over `eval-flash`, then the pill over `pill`; the bottom sheet enters with the stage spring, `transform: translateY(100%)` → none; the timeline behind it drops to `opacity-dim` over `dim` and is made inert. **There is no graph shift on mobile** |
| `run-error` | the pill changes; no sheet opens |
| Idle heartbeat | does not run |
| Sheet close | spring out, the timeline returns to `opacity` 1 over `dim`, focus returns to the trigger |

A smooth `scrollIntoView` is not an `Animation`, so the collector cannot see it. The scroll
behaviour is therefore **unchecked**, and reduced motion is honoured at the call site rather than by
a zeroed token.

### 4.5 The stage spring

`motion` runs eligible animations through the Web Animations API and compiles a spring into a
`linear()` easing with a computed duration, so the drawer's animation normally **does** appear in
the collector — with a duration that matches no token. It is therefore exempted **by name**: the
animation whose target is the stage root, not "any animation without a duration".

It is asserted by (R21):

1. the animation is **present** in the collector (absence is a failure, not a pass);
2. its end state equals board D3's stage transform;
3. it settles within `motion.duration.stage-settle-cap`, measured by reading the computed
   `transform` until it stops changing — never by waiting for the animation list to become empty,
   which is also true when `motion` falls back to the main thread and the animation was never there.

### 4.6 The camera, and the pacer (D-026)

**The camera is the second exception to "every animation here is a CSS transition, a CSS animation
or a Web Animations API call", after the stage spring.** It is one critically damped spring over
`x`, `y` and log `z`, advanced in one `requestAnimationFrame` loop and retargeted mid-flight with
its velocity kept. A retargeted spring has no duration and no easing, so it cannot be expressed as
a WAAPI animation and will not appear in `document.getAnimations()`.

**It moves exactly once per run, and only if the stage opens.** Nothing in the choreography above
moves it: the agent is pinned to the centre of the free area and the world is laid out to hold a
whole run at the idle zoom (spec 11 §2.2). That is why the table's camera rows say "does not
move".

It is therefore asserted by **four** things instead, and spec 09's collector is told to ignore it by
name — the animation of the world layer's `transform`:

1. **No move during a run.** The layer's `transform` is **byte-equal at every sample** of a run in
   which the stage does not open. One assertion, and it is the whole of what three rejected
   prototypes were trying to achieve.
2. **The stage shift is one move.** It changes the transform once, settles inside
   `motion.duration.camera-settle-cap`, has no sign change in the per-sample delta on any axis, and
   closing the stage returns to the first value.
3. **The agent stays on its pin.** Its screen centre equals the free area's centre within 1 px,
   before and after the shift.
4. **Reduced motion.** The shift takes its new value in one sample, with no intermediate value
   observed. There is nothing else to switch off.

**The pacer is not motion and is not in this table.** It sits between the event source and the
reducer and releases each event no sooner than the previous event's choreography has finished
(spec 11, section 5), so the rows above never overlap and none is cut off. Each of its costs is the
sum of the duration tokens of the rows it waits for, which is why `hold`, `stagger` and
`peek-delay` exist. Under reduced motion the cost is zero, because there is then no choreography to
wait for and the run takes its recorded time instead.

### 4.7 Replay and live are the same

No row above depends on whether the run is replayed or live. The only element that knows is the mode
badge (section 3.8), and `data-source` on the app root. A trace replayed at recorded pacing produces
exactly these animations, which is what makes the interaction checks possible without a model.

---

## 5. Keyboard and focus

- **Focus ring:** `outline: 2px solid var(--color-focus-ring)`, `outline-offset: 2px`, no change of
  box or layout. Drawn on `:focus-visible`, never removed, and the same on every focusable element.
- **Tab order follows the DOM:** top strip links, the mode tabs, the prompt input, the query chips,
  the nodes that carry controls, then the stage when it is open.
- **`Cmd+K` / `Ctrl+K`** opens the command palette (section 3b.9, spec 11 section 9), which carries
  the prompt input's action as one of its items. It no longer focuses the input (D-026); board D8's
  focused-dock state is still drawn and still reached by tabbing to the input.
- **`Esc`** closes the reading view if it is open, else the stage, and on mobile the sheet —
  **except while an approval is pending (R14)**, when it neither closes nor denies. `DENY` is the
  way out. One key is one step back.
- **Every node of the world is a control** (spec 11, section 6): Tab reaches it in layout order and
  `Enter` or `Space` inspects it. The palette and the minimap are the two ways to get somewhere
  without tabbing through the world, and the minimap is `aria-hidden`, so the palette is the
  keyboard route.
- **When an approval is pending**, focus moves to `APPROVE`; `Tab` reaches `Deny`. The desktop stage
  does not trap focus at any time (R14); the mobile sheet traps it while open.
- **The mode switcher** is a `tablist`: left and right arrows move between tabs, `Home` and `End`
  jump to the ends, and the selected tab is the only one in tab order.
- **Touch targets** are at least 24 × 24 px, and 44 px where the boards give the room (the mobile
  approve and deny buttons, the prompt input).

---

## 6. Attributes and accessible names

**The attributes a test may read are defined once, in spec 02's section "Attributes tests may read"
(R1).** This spec cites that list and uses exactly those names; it adds none of its own.

The ones this spec's components carry: `data-node-id`, `data-kind` (agent, memory, tool, evaluator),
`data-status`, `data-phase` (the agent node), `data-telemetry`, `data-edge-id`, `data-mode` (app
root: human, trace, mcp), `data-source` (app root: replay, live), `data-run` (app root: idle,
running, awaiting-approval, finished), `data-stage` (**the stage root**: closed, open),
`data-chip-id`, `data-region` (the design regions of brief section 7.1), and `data-part` for a named
element inside a region that has no accessible name — the telemetry line, the caption, the verdict
line, the phase pill, the accent bar, the approval panel.

`data-part` is not decoration. ARIA prohibits naming the `paragraph` role and `listitem` takes no
name from its contents, so the node caption, the telemetry line, the message line and the verdict
line are all unnamed paragraphs and nothing else could tell them apart (spec 08 §5.1).

Roles and accessible names are listed in `docs/design/BRIEF.md` section 7.3, because the comparison
matches a board element to a page element by exactly those two values. One addition the boards
cannot express: an **`aria-live="polite"` status region**, visually hidden, in the shell. It
announces each phase change, the approval request, the evaluator's verdict and the run's end. It is
the only live region, and its words come from `src/lib/telemetry/` — the same functions the visible
telemetry uses, so the two cannot disagree (spec 03 §8).

---

## How this is verified

Levels are R3's: **commit level** (the local hook, and the fast part CI runs on each push),
**pull request level**, **milestone level**. Design board checks at the pull request level are only
the boards whose regions the pull request builds or touches, run by the author with
`pnpm test:design --board <id>` and reported in the pull request description; the reviewing session
re-runs them whenever a region's status changes to `enforced` (R19). The whole suite runs at the
milestone level, and it enters CI only once its duration has been measured (spec 08 §5.6).

| Claim | Check | Level |
|---|---|---|
| No component holds a raw colour, duration, easing or size | `check:rules` over `src/` for hex colours, `ms` literals, `cubic-bezier` and the size numbers of §2.2, outside the generated files | commit |
| The tokens equal the design source | `pnpm design:tokens --check` | commit |
| Every signal colour has a `-dim` partner, and delays are derived | the token generator refuses otherwise (§2.5) | commit |
| The packet's duration is the token and is not scaled | the interaction check compares it with `motion.duration.packet` for every edge | pull request |
| Every row of §4 has the duration, delay and easing of its token | the collector of R21 is installed before the action and the assertions run over everything collected; a row with no collected animation is a failure | pull request |
| No animation uses a forbidden property | every collected animation's `getKeyframes()` is checked against §1 rule 2's list, and no transition declares `all` | pull request |
| Reduced motion ends in the same state | the same interaction under `prefers-reduced-motion: reduce`: nothing collected has a duration above zero, nothing collected has infinite iterations, and every node's `data-status` and `data-phase` match the first run | pull request |
| The stage spring is present, ends where the board draws it, and settles | §4.5's three assertions | pull request |
| The camera ends in the right frame, settles, is smooth, and does not move under reduced motion | §4.6's four assertions, sampled frame by frame rather than through `getAnimations()` (spec 11 §11) | pull request |
| Each pacer cost is a sum of its own tokens, and a featured run reads in about 10.7 s | spec 11 §5's tests | pull request |
| An item chip lights only from a result's `sourceIds`, and a check node only from an `eval-result` | spec 02 §4.2's reducer tests; the look of each state from `/e2e/states` | pull request |
| The tokens of §2.6 were taken from the final prototype, not invented | the pull request that adds them says where each number came from, and `design:tokens --check` proves the generated files match | commit |
| The contact run's order is R9's | an interaction check over the `contact-run` fixture: the phase is `AWAITING_APPROVAL` at `run-finish`, and only after `tool-result` is it `VERIFIED` | pull request |
| Approval changes no size | the contact node's box is read on boards D1, D2, D3 and D4 and is equal on all four | pull request |
| Each component state matches its board | spec 08 §5.1, region by region, for the touched boards | pull request |
| Every node status and agent phase of R4 is drawn and reachable | board N1 covers 22 cells; the fixture hook reaches each one (spec 03 §7) | milestone |
| The keyboard rules of §5 hold | a keyboard-only Playwright walkthrough: `Cmd+K`, chip to run, approval focus, `Esc` refused while pending, `DENY`, `Esc` after | pull request |
| axe finds no serious or critical issue | one axe run per board state, scoped to that state's regions (spec 08 §5.4) | pull request |
| The résumé page needs no JavaScript or colour | loaded with JavaScript disabled, compared with board R1, and checked for any signal token in its computed styles | milestone |
