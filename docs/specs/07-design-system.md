# 07 — Design system and motion

> Roadmap tasks: F-2 (this spec), F-7 (the artifacts), G-1 (tokens and global styles), G-5 (node
> components), G-6 (run choreography), G-7 (top strip), G-8 (dock), G-9 (mobile timeline),
> G-10 (idle heartbeat), R-2 (artifact stage), R-3 (blocks), R-4 (contact and approval).
> Decisions: D-010 (choreography in CSS or WAAPI, no SMIL), D-012 (our own graph view),
> D-016 (`SAMPLE` tag on sample content).
> Assumes spec 01 for the content and `AgentEvent` schemas, spec 02 for the graph and shell,
> spec 03 for replay and the stage, and spec 08 for how the design is pinned and compared.
> The design source of truth is the two artifacts named in `docs/design/BRIEF.md`. This spec says
> what the code builds from them; where they disagree, the artifacts win on look and this spec wins
> on behaviour, and the difference becomes an open question for the owner.

---

## 1. Direction

Dark only. Matte graphite surfaces, 1 px hairlines, monospace for anything measured, and colour
reserved for live signal states. No light theme, no theme toggle, no gradients, no glow blurs. The
dock may sit on a static backdrop blur; nothing else uses one and it never animates.

Four rules bind every component in this spec:

1. **Colour comes from tokens.** No component holds a raw colour, duration or easing.
2. **Only `transform`, `opacity`, colour and `offset-distance` animate.** Never `width`, `height`,
   `top`, `left`, `filter` or `backdrop-filter`.
3. **Dimming is opacity.** Desaturation comes from a `-dim` token colour, never from a filter.
4. **Every state is drawn.** A component with six statuses has six drawn states on a board, and the
   transition between two of them animates only the properties in rule 2.

---

## 2. Tokens

The token names and their starting values are listed in `docs/design/BRIEF.md` sections 3.1 to 3.4.
They are not repeated here, because the single source is `design/source/design-system/tokens.json`
and `pnpm design:tokens` generates both targets from it (spec 08 section 3):

- `src/app/tokens.css` — one generated block of CSS custom properties, `--color-*`, `--type-*`,
  `--space-*`, `--radius-*`, `--border-*`, `--shadow-*`, `--duration-*`, `--ease-*`.
- `src/lib/motion/tokens.ts` — the durations in milliseconds, the easings as strings, the stage
  spring, and the numeric values (`opacityDim`, `scaleActive`, `packetRadius`, the heartbeat
  interval). Typed, frozen, and the only place the interaction tests read expected values from.

Three token groups have rules the generator enforces:

- **Every signal colour has a `-dim` partner.** Generation fails when one is missing, because a
  past-state style would otherwise be written with a hard-coded colour.
- **Durations are integers in milliseconds.** The CSS block writes `300ms`, the TypeScript module
  writes `300`, so a test can compare `getComputedTiming().duration` with a number.
- **The spring is TypeScript only.** CSS cannot express it, so it is not emitted into `tokens.css`.

---

## 3. Components

Every surface carries `shadow.inset-top`. Every node carries `radius.node` and a 1 px
`border-subtle`. A status never changes a node's width, and changes its height only where section
3.4 says so.

The status of a node is a `data-status` attribute set by a small client part that subscribes to one
store slice (`useNodeStatus(id)`, spec 02). All of the look of a status is CSS on that attribute, so
the server-rendered HTML is already correct for `idle` and no JavaScript is needed to see the idle
graph.

### 3.1 Core agent node — 280 × 140

| Part | Anatomy |
|---|---|
| Status dot | 6 px, `signal-agent` when the agent is working, `text-faint` when idle |
| URI | `type.mono-uri`, `text-muted` |
| Role badge | `SR. SOLUTIONS ARCHITECT`, `type.mono-badge`, `text-muted` |
| State pill | `radius.pill`, `type.mono-badge`, 1 px border; see the table below |
| Footer | hairline above, `type.mono-telemetry`, `text-muted`: `MODEL: <model> · <ms> · TOOLS <n> READY` |

`data-phase` on the node, one of seven:

| Phase | Pill border and text | Pill background | Footer |
|---|---|---|---|
| `idle` | `text-muted` | `bg-elevated` | `TOOLS 4 READY`, latency `--ms` |
| `planning` | `signal-agent` | `bg-elevated` | latency counting, from events only |
| `routing` | `signal-agent` | `bg-elevated` | `<n> CALLS` |
| `synthesizing` | `signal-agent` | `bg-elevated` | `<n> CALLS` |
| `verified` | `signal-eval` | `bg-elevated` | total ms and token counts |
| `failed` | `signal-error` | `bg-elevated` | total ms, and the failed check |
| `error` | `signal-error` | `bg-elevated` | the error's one-line message |

Every value in the footer is a field of an event. There is no timer and no estimate.

### 3.2 Memory node — 220 × 84

A 3 px left accent bar, a title in `type.label`, a URI in `type.mono-uri`, and a telemetry line in
`type.mono-telemetry` that exists only after the node has been read.

| `data-status` | Accent bar | Border | Title | Telemetry line |
|---|---|---|---|---|
| `idle` | `signal-memory-dim` | `border-subtle` | `text-primary` | absent |
| `active` | `signal-memory` | `signal-memory` at 40 % | `text-primary` | `READING…` |
| `done` | `signal-memory-dim` | `border-subtle` | `text-primary` | `<n> items · <ms>ms` |

### 3.3 Tool node — 210 × 76

The same anatomy with `signal-tool`.

| `data-status` | Accent bar | Border | Telemetry line |
|---|---|---|---|
| `idle` | `signal-tool-dim` | `border-subtle` | absent |
| `active` | `signal-tool` | `signal-tool` at 40 % | `CALLING…` |
| `done` | `signal-tool-dim` | `border-subtle` | the result summary and `<ms>ms` |
| `error` | `signal-error` | `signal-error` at 40 % | the message, with an icon beside the words |
| `awaiting-approval` | `signal-hitl` | `signal-hitl` | `AWAITING APPROVAL` |
| `denied` | `border-active` | `border-subtle` | `DENIED`, `text-faint` |

### 3.4 Contact node, awaiting approval — 210 × 124

`tool://contact-dispatch` is the only node whose height changes with its status, and it changes
between two drawn boxes, not by animating a height. The taller box is always in the layout
(`layout.ts` reserves 124 px for this node, spec 02), so nothing around it moves when the state
arrives; the two buttons are hidden in every other status.

Inside the extra 48 px: two 32 px buttons side by side with 8 px between them,
`type.mono-badge`, `radius.chip`. `Approve` is bordered and lettered in `signal-eval`, `Deny` in
`signal-error`. Both are real buttons in tab order. On mobile they stack full width at 44 px each.

### 3.5 Evaluator node — 240 × 72

| `data-status` | Accent bar | Result line |
|---|---|---|
| `idle` | `signal-eval-dim` | absent |
| `verified` | `signal-eval` | `GROUNDED ✓ · TOOL USE ✓ · BUDGET ✓` |
| `failed` | `signal-error` | the failed check named, for example `GROUNDED ✗ · UNGROUNDED` |

The node's label says what it checks, so it never claims to judge the prose.

### 3.6 Edges and the signal packet

An edge is a `<path>` in the single SVG layer behind the nodes: 1 px, `border-subtle`. An edge whose
node is `active` is stroked in that node's signal colour at 40 % opacity.

The packet is a circle of `motion.value.packet-radius` in the node's signal colour, moved along the
edge with `offset-path: path(…)` and an animation of `offset-distance` from `0%` to `100%`
(reversed on the way back). It is **never** SMIL `<animateMotion>`: a test cannot read SMIL through
`document.getAnimations()` and CSS cannot switch it off under reduced motion (D-010).

### 3.7 Top strip — 48 px (mobile 44 px)

`bg-surface`, 1 px bottom border. Left: the URI, a 6 px status dot and `ONLINE · <REGION>`, the
region read from the environment and never a literal. Centre: the mode switcher as a `tablist` of
three `tab`s inside a 1 px bordered group, the selected one on `bg-elevated` with `text-primary`.
Right: GitHub, LinkedIn and `/resume` links, and a `⌘K` hint in `type.mono-badge`.

### 3.8 Command dock — 672 px wide, 24 px above the bottom edge

`bg-surface` at 80 % over a static backdrop blur, 1 px border, `radius.card`. A 44 px prompt input on
`bg-sunken`, and a row of four query chips.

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

### 3.9 Artifact stage — 520 px on desktop, a 72 % bottom sheet on mobile

`bg-surface`, `shadow.stage` (static). A header with the question, a close button
(`aria-label="Close artifact stage"`), the narrative, the blocks, and a footer with the run's
telemetry. On desktop it is a `complementary` landmark, not a modal: the graph stays visible and
interactive beside it. On mobile it is a `dialog`, modal, with the page behind it inert.

`Esc` closes it from anywhere; focus returns to whatever opened it (the chip, or the node).

### 3.10 Blocks

Each block is a card on `bg-surface` with `radius.card` and 16 px padding.

- **ADR card** — title, the decision in one line, and a `tablist` of `NAIVE` and `ENTERPRISE`. Both
  panels are drawn; switching tabs changes no height that is animated.
- **Topology card** — a static diagram, 1 px connectors, labels in `type.mono-uri`.
- **Stack matrix** — a table; header row on `bg-elevated`, hairline dividers, the "why" column in
  `text-muted`.
- **Contact card** — name, email and message fields plus a `SEND` button. Five states: empty,
  filled, sending (`SENDING…`, button disabled), sent (the form replaced by a confirmation line),
  failed (an error line above the button, with an icon beside the words, and
  `aria-describedby` from the control to that message).

**Sample content.** While an item carries `sample: true` (D-016), its card shows a `SAMPLE` tag in
the top-right: `type.mono-badge`, `radius.badge`, `text-faint` on `bg-elevated`. The tag is part of
the block, not of the page, so it travels with the item everywhere it is shown, including `/resume`.

### 3.11 Mobile timeline card — 358 px wide

The node's title, URI, status pill and telemetry line, with the vertical connector entering the top
and leaving the bottom. The connector segment above a node that has run is stroked in that node's
signal colour; the rest is `border-subtle`. The timeline is an ordered list (`<ol>`), which is also
the accessible view of a run on desktop (spec 03, R-6).

### 3.12 Agent trace row

A timestamp in `type.mono-telemetry`, the event name in `type.mono-badge`, and the payload as
`type.mono-code` JSON on `bg-sunken`. Every value shown is a field of an event in the run.

### 3.13 Résumé page

`/resume` uses type, hairlines and the two text colours only. No signal colour, no motion, no
client JavaScript. One 720 px column, centred.

---

## 4. Choreography

One row per `AgentEvent` from `docs/ARCHITECTURE.md` section 4, plus the five pieces of motion that
no single event drives. Order numbers are within one event: `1` starts immediately, `2` starts when
`1` has finished, and `1a`/`1b` start together.

Every animation in this table is a CSS transition, a CSS animation, or a Web Animations API call, so
a test reads it from `document.getAnimations()` and compares `getComputedTiming().duration` and
`easing` with `src/lib/motion/tokens.ts` (spec 09). The one exception is the stage drawer's spring,
which has no fixed duration and is checked by its end state and its time to settle.

### 4.1 Desktop

| Event | Order | Element | Property | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| `run-start` | 1a | agent state pill | `color`, `border-color` | `phase` | `standard` | set at once |
| | 1b | every non-agent node, every edge | `opacity` → `opacity-dim` | `dim` | `exit` | set at once |
| | 1c | idle heartbeat | cancelled | — | — | never ran |
| `tool-call` | 1 | agent state pill → `ROUTING` | `color`, `border-color` | `phase` | `standard` | set at once |
| | 2a | the called node | `opacity` → 1, `transform: scale(scale-active)` | `dim` | `standard` | set at once |
| | 2b | its edge | `stroke`, `opacity` | `dim` | `standard` | set at once |
| | 2c | a packet on that edge, agent → node | `offset-distance` 0 → 100 % | `packet` | `packet` | no packet |
| `tool-result` | 1 | a packet on that edge, node → agent | `offset-distance` 100 → 0 % | `packet` | `packet` | no packet |
| | 2a | the node → `done` | `opacity`, accent `background-color`, `border-color`, `transform` → `scale(1)` | `dim` | `standard` | set at once |
| | 2b | its telemetry line | `opacity` 0 → 1 | `fast` | `standard` | set at once |
| `tool-error` | 1 | the node → `error` | accent and border `background-color`, `border-color`, `transform` → `scale(1)` | `dim` | `standard` | set at once |
| | 1b | its message line | `opacity` 0 → 1 | `fast` | `standard` | set at once |
| | 2 | no packet returns | — | — | — | the same |
| `approval-request` | 1a | contact node → `awaiting-approval` | accent and border `color`, `opacity` → 1 | `dim` | `standard` | set at once |
| | 1b | its approve and deny buttons | `opacity` 0 → 1 | `fast` | `standard` | set at once |
| | 2 | focus moves to `Approve` | — | — | — | the same |
| `approval-response` | 1 | contact node → `active` (approved) or `denied` | accent and border `color` | `dim` | `standard` | set at once |
| | 2 | approved: a packet agent → node | `offset-distance` 0 → 100 % | `packet` | `packet` | no packet |
| `synthesis-start` | 1 | agent state pill → `SYNTHESIZING` | `color`, `border-color` | `phase` | `standard` | set at once |
| `text-delta` | — | **nothing in the graph** | — | — | — | — |
| `block` | 1 | the new block inside the stage | `opacity` 0 → 1, `transform: translateY(4px)` → none | `fast` | `standard` | set at once |
| `eval-result` | 1 | evaluator node → `verified` or `failed` | accent and border `color`, `opacity` → 1 | `dim` | `standard` | set at once |
| | 2 | its result line | `opacity` 0 → 1 | `fast` | `standard` | set at once |
| `run-finish` | 1 | agent state pill → `VERIFIED` or `FAILED` | `color`, `border-color` | `phase` | `standard` | set at once |
| | 2a | every dimmed node and edge | `opacity` → 1 | `dim` | `standard` | set at once |
| | 2b | the graph wrapper shifts left | `transform: translateX` | `shift` | `standard` | set at once |
| | 2c | the stage drawer enters | `transform: translateX(100%)` → none | spring `stage` | — | set at once, no spring |
| | 3 | focus is **not** moved; the stage is announced in the live region | — | — | — | the same |
| `run-error` | 1 | agent state pill → `ERROR` | `color`, `border-color` | `phase` | `standard` | set at once |
| | 2 | every dimmed node and edge | `opacity` → 1 | `dim` | `standard` | set at once |
| | 3 | no stage opens; the error is shown in the agent footer and announced | — | — | — | the same |

### 4.2 Motion no single event drives

| Piece | Order | Element | Property | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| Idle heartbeat (G-10) | 1 | one packet, agent → a random node, at `opacity-heartbeat` | `offset-distance` 0 → 100 % | `heartbeat` | `packet` | never starts |
| | 2 | repeats after a random `heartbeat-interval-min…max` | — | — | — | — |
| | — | stops on `run-start`, resumes when the store is idle again | — | — | — | — |
| Stage open by `Esc`-able chip, not by `run-finish` | | as `run-finish` 2b and 2c | | | | |
| Stage close | 1a | drawer leaves | `transform: translateX` → `100%` | spring `stage` | — | set at once |
| | 1b | the graph wrapper returns | `transform: translateX` → none | `shift` | `standard` | set at once |
| | 2 | focus returns to the trigger | — | — | — | the same |
| Hover and press | 1 | chips, buttons, links, mode tabs | `border-color`, `color`, `background-color`, `transform: scale(0.98)` on press | `fast` | `standard` | colour only, no scale |
| Focus ring | 1 | any focusable element | `outline-color` only; the offset is static, because a length is not an animatable property here | `fast` | `standard` | set at once |

No transition uses `transition-property: all`. Every one names its properties, so a test can read
them and a future property never starts animating by accident.

### 4.3 Mobile equivalents

The mobile timeline receives the same events and the same tokens. What changes is what moves.

| Event | Mobile behaviour |
|---|---|
| `run-start` | the timeline scrolls the first step into view (`scrollIntoView`, `behaviour: smooth`; `auto` under reduced motion); steps that have not run dim to `opacity-dim` over `dim` |
| `tool-call` | the step's card comes to `opacity` 1 and `scale(scale-active)` over `dim`; the connector segment above it fills by animating `offset-distance` of a 2 px dash along the connector path over `packet`; the card is scrolled into view |
| `tool-result` | the card → `done` over `dim`, its telemetry line fades in over `fast`; the connector segment stays in the node's signal colour; no return packet (there is nothing to travel back to) |
| `tool-error` | the card → `error` over `dim`, message fades in over `fast` |
| `approval-request` | the contact step → `awaiting-approval`, its two buttons stack full width and fade in over `fast`, focus moves to `Approve`, the step is scrolled into view |
| `approval-response` | as desktop, without the packet |
| `synthesis-start` | the agent step's pill changes over `phase` |
| `text-delta` | **nothing in the timeline**, as on desktop; the text goes to the sheet's narrative only |
| `block` | as desktop, inside the sheet |
| `eval-result` | the evaluator step changes over `dim` |
| `run-finish` | the bottom sheet enters with the stage spring, `transform: translateY(100%)` → none; the timeline behind it drops to `opacity-dim` over `dim` and is made inert; **no graph shift exists on mobile** |
| `run-error` | the pill changes; no sheet opens |
| Idle heartbeat | **does not run on mobile.** There is no edge to travel and a pulse on a scrolling list is noise |
| Sheet close | spring out, the timeline returns to `opacity` 1 over `dim`, focus returns to the trigger |

### 4.4 Replay and live are the same

No row above depends on whether the run is replayed or live. The only element that knows is the mode
badge in the top strip (`REPLAY · recorded <date>` or `LIVE`). A trace replayed at recorded pacing
produces exactly these animations, which is what makes the interaction tests possible without a
model (spec 03).

---

## 5. Keyboard and focus

- **Focus ring:** `outline: 2px solid var(--color-focus-ring)`, `outline-offset: 2px`, no change of
  box or layout. It is drawn on `:focus-visible`, never removed, and it is the same on every
  focusable element so the keyboard test reads one shape.
- **Tab order follows the DOM:** top strip links, the mode tabs, the prompt input, the query chips,
  then the nodes that carry controls, then the stage when it is open.
- **`Cmd+K` / `Ctrl+K`** focuses the prompt input and shows the dock's focused state (board D8).
- **`Esc`** closes the stage, and on mobile the sheet, from anywhere.
- **The mode switcher** is a `tablist`: left and right arrows move between tabs, `Home` and `End`
  jump to the ends, and the selected tab is the only one in tab order.
- **When a run pauses for approval**, focus moves to `Approve`. `Tab` reaches `Deny`; `Esc` does not
  deny (an accidental key must not send or cancel a message).
- **No focus trap on desktop.** The stage is a complementary region, so focus leaves it by `Tab`. On
  mobile it is a modal dialog and focus is trapped until it closes.
- **Touch targets** are at least 24 × 24 px, and 44 px where the boards give the room (the mobile
  approve and deny buttons, the prompt input).

---

## 6. Accessible names

Every region and control has the role and accessible name listed in `docs/design/BRIEF.md` section
7.2, because the comparison in spec 08 matches a board element to a page element by exactly those
two values. Three additions that the boards cannot express:

- **`aria-live="polite"` status region**, visually hidden, in the shell. It announces each phase
  change (`Routing to tool://adr-retriever`), each approval request, the evaluator's result and the
  run's end. It is the only live region.
- **`data-region`** on each region's outermost element, with the fixed names of brief section 7.1.
  The page carries the same attribute as the board, so the manifest's page selector is
  `[data-region="dock"]` and no CSS class is ever a test selector.
- **`data-status`, `data-phase`** on nodes, so a test can assert state without reading colour.

---

## How this is verified

| Claim | Check | Level |
|---|---|---|
| No component holds a raw colour, duration or easing | lint rule over `src/` for hex colours, `ms` literals and `cubic-bezier` outside the generated files | per commit |
| The tokens equal the design source | `pnpm design:tokens --check` (spec 08 section 3) | per commit |
| Every signal colour has a `-dim` partner | the token generator fails without it | per commit |
| No animation uses a forbidden property | the interaction check reads every running animation's `effect.getKeyframes()` and fails on `width`, `height`, `top`, `left`, `filter`, `backdrop-filter`, or `transition-property: all` | per pull request |
| Every row of section 4 has the duration and easing of its token | the interaction check reads `document.getAnimations()` after each event and compares with `src/lib/motion/tokens.ts` (spec 09) | per pull request |
| Reduced motion ends in the same state with no animation | the same interaction re-run under `prefers-reduced-motion: reduce`: no animation longer than 0.01 ms, and the same final `data-status` and `data-phase` on every node | per pull request |
| The stage spring settles | opened and measured: it reaches its end transform and stops within 1 s, and its end state equals board D3 | per pull request |
| Each component state matches its board | the layout and style comparison of spec 08 section 5, region by region, against boards N1, N2, N3 and D1–D8 | per pull request |
| The keyboard rules of section 5 hold | a keyboard-only walkthrough as a Playwright test: `Cmd+K`, chip to run, approval focus, `Esc` to close, focus back on the trigger | per pull request |
| Accessible names match | the comparison matches elements by role and accessible name; an element that cannot be matched fails and is named | per pull request |
| axe finds no serious or critical issue | axe per region on every board state and on each interaction's end state | per pull request |
| The résumé page needs no JavaScript or colour | loaded with JavaScript disabled, compared with board R1, and checked for any signal token in its computed styles | per milestone |
