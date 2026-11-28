# 07 — Design system and motion

> Roadmap tasks: F-2 (this spec), F-7 (the artifacts), G-1 (tokens and global styles), G-5 (node
> components), G-6 (run choreography), G-7 (top strip), G-8 (dock), G-9 (mobile timeline),
> G-10 (idle heartbeat), R-2 (artifact stage), R-3 (blocks), R-4 (contact and approval).
> Decisions: D-010 (choreography in CSS or WAAPI, no SMIL), D-012 (our own graph view),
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
| `motion.spring.camera` | `stiffness` 90, `damping` 19, `mass` 1 — critically damped, so the camera never overshoots and settles inside `motion.duration.camera-settle-cap` (version 2) |
| `motion.value` | `opacity-dim` 0.22, `opacity-heartbeat` 0.25, `scale-active` 1.03, `packet-radius` 3.5, `heartbeat-interval-min` 6000, `heartbeat-interval-max` 8000 |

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
| `motion.duration.graph-shift` | 700 ms | the graph's transform when the stage opens or closes |
| `motion.duration.heartbeat` | 1400 ms | one idle pulse travelling one edge |
| `motion.duration.stage-settle-cap` | 1000 ms | the cap the stage spring must settle inside (R21) |
| `motion.duration.camera` | 700 ms | one camera move between two frames of the world (version 2) |
| `motion.duration.camera-settle-cap` | 900 ms | the cap the camera spring must settle inside |
| `motion.duration.hold` | 420 ms | how long the camera holds a frame before the next step |
| `motion.duration.stagger` | 110 ms | the step between two staggered item chips lighting |
| `motion.duration.peek-delay` | 260 ms | the wait before a hover preview opens |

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

### 3.11 Blocks — five of them (R8)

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

## 4. Choreography

One row per `AgentEvent` from `docs/ARCHITECTURE.md` §4, plus the pieces of motion no single event
drives. The **Order** column numbers steps within one event, and the **Delay** column names the
delay token that makes the order real (section 2.4): `1` and `1a`/`1b` start together with
`delay.none`; a later step carries the delay token of what it follows.

Every animation here is a CSS transition, a CSS animation or a Web Animations API call, so the
collector of spec 09 (R21) records it and the assertions compare `duration`, `delay` and `easing`
with `src/lib/motion/tokens.ts`. The stage spring is the one exception, by name (section 4.4).

### 4.1 Desktop

| Event | Order | Delay | Element | Property | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|---|
| `run-start` | 1a | none | agent phase pill → `PLANNING` | `color`, `border-color` | `pill` | `standard` | set at once |
| | 1b | none | every non-agent node, every edge | `opacity` → `opacity-dim` | `dim` | `exit` | set at once |
| | 1c | — | the idle heartbeat | cancelled | — | — | never ran |
| `tool-call` | 1 | none | agent phase pill → `ROUTING` | `color`, `border-color` | `pill` | `standard` | set at once |
| | 2a | after-pill | the called node | `opacity` → 1 | `dim` | `standard` | set at once |
| | 2b | after-pill | the called node | `transform: scale(scale-active)` | `status` | `standard` | set at once |
| | 2c | after-pill | the called node's accent and border | `background-color`, `border-color` | `status` | `standard` | set at once |
| | 2d | after-pill | its edge | `stroke`, `opacity` | `status` | `standard` | set at once |
| | 2e | after-pill | a packet on that edge, agent → node | `offset-distance` 0 → 100 % | `packet` | `packet` | no packet |
| `tool-result` | 1 | none | a packet on that edge, node → agent | `offset-distance` 100 → 0 % | `packet` | `packet` | no packet |
| | 2a | after-packet | the node → `done` | accent and border `background-color`, `border-color` | `status` | `standard` | set at once |
| | 2b | after-packet | the node | `transform` → `scale(1)` | `status` | `standard` | set at once |
| | 2c | after-packet | its telemetry line | `opacity` 0 → 1 | `fast` | `standard` | set at once |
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
| `block` | 1 | none | the new block inside the stage | `opacity` 0 → 1, `transform: translateY(4px)` → none | `fast` | `standard` | set at once |
| `eval-result` | 1 | none | evaluator node → `verified`, `failed` or `ungrounded` | accent and border `color`, `opacity` → 1 | `status` | `standard` | set at once |
| | 2 | after-status | its verdict line | `opacity` 0 → 1 | `fast` | `standard` | set at once |
| `run-finish` | 1 | none | the evaluator's verdict flash | `opacity` 1 → 0.4 → 1, once | `eval-flash` | `standard` | **`animation: none`** |
| | 2 | after-eval-flash | agent phase pill → `VERIFIED`, `FAILED` or `AWAITING_APPROVAL` | `color`, `border-color` | `pill` | `standard` | set at once |
| | 3a | after-eval-flash | every dimmed node and edge | `opacity` → 1 | `dim` | `standard` | set at once |
| | 3b | after-eval-flash | the graph layer shifts and rescales by `size.stage-w` | `transform` | `graph-shift` | `standard` | set at once |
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
| | 1b | none | the graph layer returns | `transform` → its unshifted value | `graph-shift` | `standard` | set at once |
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

### 4.6 Replay and live are the same

No row above depends on whether the run is replayed or live. The only element that knows is the mode
badge (section 3.8), and `data-source` on the app root. A trace replayed at recorded pacing produces
exactly these animations, which is what makes the interaction checks possible without a model.

---

## 5. Keyboard and focus

- **Focus ring:** `outline: 2px solid var(--color-focus-ring)`, `outline-offset: 2px`, no change of
  box or layout. Drawn on `:focus-visible`, never removed, and the same on every focusable element.
- **Tab order follows the DOM**, and since G-4 the DOM is: the top strip's links and the selected
  mode tab, then **every node of the world** in its reading order — the agent, memory and its item
  chips, the tools, the evaluator and its checks, the output, the registry, the protocols — then
  the prompt input and the query chips, then the stage when it is open. This section drafted the
  shorter list ("the nodes that carry controls") before the world had 28 of them; the order above
  is what the shell renders, and `main` is between the strip and the dock.
  **`Cmd+K` is the short way to the dock from anywhere**, which is what keeps a keyboard user from
  tabbing through the world to reach it. Whether the world's nodes should be out of the tab order
  until they carry a control is an open question for F-7.
- **`Cmd+K` / `Ctrl+K`** focuses the prompt input and shows the dock's focused state (board D8).
- **`Esc`** closes the stage, and on mobile the sheet — **except while an approval is pending
  (R14)**, when it neither closes nor denies. `DENY` is the way out.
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
| The contact run's order is R9's | an interaction check over the `contact-run` fixture: the phase is `AWAITING_APPROVAL` at `run-finish`, and only after `tool-result` is it `VERIFIED` | pull request |
| Approval changes no size | the contact node's box is read on boards D1, D2, D3 and D4 and is equal on all four | pull request |
| Each component state matches its board | spec 08 §5.1, region by region, for the touched boards | pull request |
| Every node status and agent phase of R4 is drawn and reachable | board N1 covers 22 cells; the fixture hook reaches each one (spec 03 §7) | milestone |
| The keyboard rules of §5 hold | a keyboard-only Playwright walkthrough: `Cmd+K`, chip to run, approval focus, `Esc` refused while pending, `DENY`, `Esc` after | pull request |
| axe finds no serious or critical issue | one axe run per board state, scoped to that state's regions (spec 08 §5.4) | pull request |
| The résumé page needs no JavaScript or colour | loaded with JavaScript disabled, compared with board R1, and checked for any signal token in its computed styles | milestone |
