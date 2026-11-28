# Design brief — `agent://giorgi-shubitidze`

> Roadmap tasks: F-2 (this brief), F-7 (running it). Decisions: D-010, D-012, D-016, D-018.
> This file is what the owner pastes into Claude Design. It is self-contained: a designer who has
> read nothing else about the project can do the work from it alone. Everything it asks for is
> either a starting value to keep or a decision already taken; it says which.
> The token names here are listed for the designer; `docs/specs/07-design-system.md` section 2 is
> their single definition, and the two always agree.

---

## 1. What the product is

A personal engineering portfolio built as a **live agent runtime**. One screen, served from
`agent://giorgi-shubitidze`. A visitor types a question, or clicks one of four prepared questions,
and watches an agent answer it: the agent routes to its memory clusters and tools, each one lights
up as it is used, a deterministic evaluator checks the answer, and the answer itself opens in a
panel as structured cards (not a chat bubble).

Two audiences read the same content. Humans get the screen described here. Machines get an MCP
server, an `/llms.txt` file and a Markdown view of the same page — none of which need design.

The visitor is a staff or principal engineer looking at a candidate for about ninety seconds. The
screen has to read as a working instrument, not as a landing page. Nothing on it is decoration:
every number shown is measured, every lit node was really used.

**The graph is nine fixed nodes.** There is no pan, no zoom, no dragging, no editing. The layout is
computed once and never changes. Design it as a fixed diagram, not as a canvas.

| Node | URI | Kind | Slug (used for its region name) |
|---|---|---|---|
| Core agent | `agent://giorgi-shubitidze` | agent | `agent` |
| Enterprise e-commerce | `memory://enterprise-ecommerce` | memory | `memory_enterprise_ecommerce` |
| Solutions architecture | `memory://solutions-architecture` | memory | `memory_solutions_architecture` |
| AI harnesses | `memory://ai-harnesses` | memory | `memory_ai_harnesses` |
| Next.js stack | `tool://nextjs-stack` | tool | `tool_nextjs_stack` |
| ADR retriever | `tool://adr-retriever` | tool | `tool_adr_retriever` |
| GitHub inspector | `tool://github-inspector` | tool | `tool_github_inspector` |
| Contact dispatch | `tool://contact-dispatch` | tool (needs approval) | `tool_contact_dispatch` |
| Engineering standards | `eval://engineering-standards` | evaluator | `eval_engineering_standards` |

**The contact flow is draft, then approve.** The tool never sends. It drafts a message, the agent
run finishes with the approval still pending, and the human presses `APPROVE` or `DENY`. Only then
does anything get sent. This is why the contact node has an approve/deny panel and why one board
shows a finished run that is still waiting.

---

## 2. Aesthetic direction

**"Architectural telemetry."** Teenage Engineering's tactile hardware, Linear's precision, and a
flight-deck observability console. Matte graphite surfaces. 1 px hairline borders. Monospace for
anything measured. Colour is reserved for live signal states and used nowhere else.

Rules that are settled and must hold on every board:

1. **Dark only.** There is no light theme and no theme toggle. Do not produce light variants.
2. **No gradients.** No generic "AI" purple wash, no colour fades, no gradient borders or text.
3. **No glow blurs.** No `filter: blur`, no drop-shadow haloes around lit nodes. A node reads as
   active through its accent bar, its border, its text colour and a 1.03 scale — not through glow.
4. **One backdrop blur, static.** The command dock may sit on a backdrop blur. It never animates,
   and nothing else in the product uses one.
5. **Signal colour marks live state only.** A node at rest is graphite. Amber, cyan, violet,
   emerald and coral appear only while something is happening or has just happened in this run.
6. **Dimming is opacity, not greyscale.** When the run focuses elsewhere, the inactive nodes drop to
   22 % opacity. They do **not** get a greyscale filter. Where something should look desaturated,
   give it a desaturated token colour instead of filtering it.
7. **Shadows are structural, never atmospheric.** The only shadow in the system is a 1 px inner top
   highlight on surfaces, plus one flat shadow on the artifact panel to separate it from the graph.
8. **Monospace means measured.** URIs, latency, token counts, state badges and raw trace JSON are
   monospace. Prose and headings are not.
9. **A state is never told by colour alone.** Every coral state carries a text label and a small
   icon beside the words (section 3.1).

### Why these constraints exist

The implementation animates only `transform`, `opacity`, colour and `offset-distance`. It never
animates `width`, `height`, `top`, `left`, `filter`, `backdrop-filter`, `stroke-dashoffset` or
`clip-path`. If a board implies that a box grows, the growth has to be expressible as a transform or
as a swap between two states that are both drawn. Please draw both states rather than implying an
in-between.

---

## 3. Tokens to define

The design system artifact must publish a machine-readable `tokens.json`. The code generates its CSS
variables and its motion constants from that file; no value is typed twice. Use exactly these token
names. The values below are the starting values — keep them unless there is a reason, and if you
change one, say which and why in the design system's notes.

### 3.1 Colour

| Token | Value | Used for |
|---|---|---|
| `color.bg-canvas` | `#090A0C` | the page behind everything |
| `color.bg-surface` | `#111317` | node bodies, dock, artifact panel, cards |
| `color.bg-elevated` | `#181B21` | hover, active tab, code block, table header row |
| `color.bg-sunken` | `#0D0E11` | input field, inset wells |
| `color.border-subtle` | `#232730` | the default 1 px border and every divider |
| `color.border-active` | `#3B4252` | hovered or focused border |
| `color.text-primary` | `#F3F4F6` | headings, node titles, answers |
| `color.text-muted` | `#8B949E` | metadata, latency, URIs, labels |
| `color.text-faint` | `#5A626E` | disabled text, placeholder, denied labels |
| `color.grid-dot` | `#15181D` | the canvas dot grid |
| `color.grid-crosshair` | `#1B1F26` | the quadrant crosshairs |
| `color.focus-ring` | `#8B949E` | keyboard focus ring (section 6.6) |

Signal colours. The four kind signals each have a `-dim` partner: the same hue, desaturated and
darkened, used where a signal must read as past or inactive without a greyscale filter. The two
coral names below take none.

| Token | Value | Meaning |
|---|---|---|
| `color.signal-agent` | `#F59E0B` | the agent is reasoning or routing |
| `color.signal-agent-dim` | `#6B5420` | an agent accent that is not live |
| `color.signal-memory` | `#38BDF8` | a memory cluster is being read |
| `color.signal-memory-dim` | `#1F4F68` | a memory read that is finished |
| `color.signal-tool` | `#A78BFA` | a tool is executing |
| `color.signal-tool-dim` | `#4A3F73` | a tool call that is finished |
| `color.signal-eval` | `#10B981` | the evaluator verified the answer |
| `color.signal-eval-dim` | `#135943` | an evaluator result that is not live |
| `color.signal-hitl` | `#F43F5E` | waiting for a human to approve or deny |
| `color.signal-error` | `#F43F5E` | a tool failed, the evaluator failed, the run failed |

**Coral is one signal: "needs a human" — settled.** Both tokens start at the same value, and the two
states are told apart by three things, never by hue:

- **motion** — the approval state pulses between full and 60 % opacity; the error state is static;
- **a text label** — `AWAITING APPROVAL`, or the error's message. Never an icon alone;
- **an icon** beside the words — a hand for approval, a triangle for error, 12 px, drawn in the
  token colour.

Draw the label and the icon on every coral state. Whether the two should become different hues is a
question to revisit once the design exists; they are two token names so that split costs no code.

### 3.2 Type

Two families, both already chosen: **Geist Sans** for interface and prose, **Geist Mono** for
anything measured. Headings carry `-0.02em` tracking.

| Token | Size / line height | Weight | Family | Used for |
|---|---|---|---|---|
| `type.display` | 28 / 32 | 600 | sans | the artifact panel's answer heading |
| `type.title` | 18 / 24 | 600 | sans | card titles, node title on the agent node |
| `type.body` | 15 / 22 | 400 | sans | prose in cards and the résumé page |
| `type.label` | 13 / 18 | 500 | sans | node titles, buttons, chips |
| `type.mono-uri` | 12 / 16 | 400 | mono | node URIs, endpoint strings |
| `type.mono-telemetry` | 11 / 14 | 400 | mono | latency, token counts, footers |
| `type.mono-badge` | 10 / 12 | 600 | mono | state pills and tags, `0.06em` tracking, uppercase |
| `type.mono-code` | 12 / 18 | 400 | mono | raw trace JSON, connection snippets |

### 3.3 Spacing, radii, borders, sizes

- `space.1` 4, `space.2` 8, `space.3` 12, `space.4` 16, `space.5` 24, `space.6` 32, `space.7` 48.
  Everything sits on this scale.
- `radius.node` 12, `radius.card` 10, `radius.chip` 8, `radius.badge` 4, `radius.pill` 999.
- `border.hairline` 1 px. `border.accent` 3 px (the vertical accent bar on memory, tool and
  evaluator nodes).
- `shadow.inset-top` `inset 0 1px 0 rgba(255,255,255,0.05)` — on every surface.
- `shadow.stage` `-1px 0 0 var(--color-border-subtle), -24px 0 48px rgba(0,0,0,0.45)` — the artifact
  panel only, static.

**Sizes are tokens too**, because the layout code and the boards would otherwise each hold their own
copy of every number:

| Token | Value |
|---|---|
| `size.stage-w` | 520 px — the artifact panel's width, settled |
| `size.contact-panel-h` | 48 px — the approve/deny panel, always reserved below the contact node |
| `size.node-agent-w` / `-h` | 280 / 140 |
| `size.node-memory-w` / `-h` | 220 / 84 |
| `size.node-tool-w` / `-h` | 210 / 76 |
| `size.node-eval-w` / `-h` | 240 / 72 |
| `size.strip-h` / `size.strip-h-mobile` | 48 / 44 |
| `size.dock-w` | 672 px |

### 3.4 Motion, as data

These are the real timings. Publish each as a token; the code reads them and the tests assert
against them, so a value that is wrong here produces a failing test, not a wrong-looking page.

| Token | Value | What it times |
|---|---|---|
| `motion.duration.fast` | 120 ms | hover, press, focus ring, a telemetry line appearing |
| `motion.duration.pill` | 180 ms | the agent's phase pill changing word and colour |
| `motion.duration.status` | 300 ms | a node's status colours changing: accent, border, text |
| `motion.duration.dim` | 300 ms | dimming and undimming (opacity) |
| `motion.duration.packet` | 650 ms | one signal packet travelling one edge — the same for every edge, in both directions |
| `motion.duration.eval-flash` | 480 ms | the evaluator's verdict flash as the run finishes |
| `motion.duration.graph-shift` | 700 ms | the graph moving when the artifact panel opens |
| `motion.duration.heartbeat` | 1400 ms | one idle pulse travelling one edge |
| `motion.duration.stage-settle-cap` | 1000 ms | the time the panel's spring must settle inside |
| `motion.easing.standard` | `cubic-bezier(0.2, 0, 0, 1)` | everything except the two below |
| `motion.easing.exit` | `cubic-bezier(0.4, 0, 1, 1)` | something leaving or dimming |
| `motion.easing.packet` | `cubic-bezier(0.35, 0, 0.65, 1)` | the packet, the heartbeat, a connector filling |
| `motion.spring.stage.stiffness` | 320 | the artifact panel, the only spring in the product |
| `motion.spring.stage.damping` | 28 | " |
| `motion.spring.stage.mass` | 0.8 | " |
| `motion.value.opacity-dim` | 0.22 | a dimmed node or edge |
| `motion.value.opacity-heartbeat` | 0.25 | the idle pulse |
| `motion.value.scale-active` | 1.03 | an active node |
| `motion.value.packet-radius` | 3.5 px | the packet's radius |
| `motion.value.heartbeat-interval-min` | 6000 ms | gap between idle pulses |
| `motion.value.heartbeat-interval-max` | 8000 ms | " |

`status` and `dim` share a value on purpose: one is a colour change, the other an opacity change,
and the design may split them later without a code change.

**Delays are derived, not designed.** A step that waits for an earlier step uses a delay equal to
that step's duration, and the code generates one delay token per duration token. Nothing to draw,
nothing to choose — but it is why the timings above must be right: a wrong duration shifts
everything that follows it.

Reduced motion is not a token. It is a rule: no packets, no heartbeat, no pulse, no spring — every
state change lands at once, and the run ends in exactly the same final state. Every board you draw
is a final state, so the boards are already the reduced-motion truth.

---

## 4. Layout

### 4.1 Desktop, 1440 × 900

1. **Top strip**, full width, `size.strip-h`, `bg-surface` with a 1 px bottom border.
   - Left: `agent://giorgi-shubitidze` in `mono-uri`, a 6 px status dot, `ONLINE · <REGION>` in
     `mono-badge`, and a **mode badge** reading `REPLAY · recorded 2026-12-04` (it can also read
     `REPLAY · fixture adr-run` or `LIVE`, so treat it as variable-length). The region word is read
     from the runtime, so draw it as `IAD1` and treat it as variable-length too.
   - Centre: a three-way mode switcher as one segmented control: `HUMAN UI` | `AGENT TRACE` | `MCP`.
   - Right: a GitHub link, a LinkedIn link, a `/resume` link, and a `⌘K` key hint.
2. **Canvas**, everything between the strip and the bottom edge. `bg-canvas`, a 24 px dot grid, and
   faint crosshairs through the middle.
3. **Graph**, centred in the canvas. The core agent at the centre; the three memory nodes on the
   left arc, the four tools on the right arc, the evaluator to the right of the agent between it and
   the panel edge. Edges are curves from the agent to each node. Give the whole graph a bounding box
   you are happy with at 1440 × 852 and keep it the same on every board.
4. **Command dock**, floating, horizontally centred, `space.5` above the bottom edge, `size.dock-w`
   wide, `bg-surface` at 80 % over a static backdrop blur, 1 px border, `radius.card`.
   - A prompt input, 44 px tall, and under it a row of four query chips.
   - At launch the input is **disabled** with a short explanation beside it; the chips do the work.
5. **Artifact panel**, when open: anchored to the right edge, `size.stage-w` (520 px), full height
   under the top strip, `bg-surface`, `shadow.stage`. When it opens, the graph moves left and
   rescales so the agent node stays centred in the 920 px that remain. Draw the graph in that moved
   position on every board where the panel is open.

### 4.2 Mobile, 390 × 844

No graph. A vertical **execution timeline** instead: the same nine nodes as stacked cards in the
order the run touches them, joined by a vertical connector line. The top strip collapses to
`size.strip-h-mobile` with the URI, the status dot and a menu button. The dock sits at the bottom,
full width minus 16 px each side, with the chips in a horizontally scrolling row. The artifact panel
becomes a bottom sheet that covers 72 % of the height with a 4 px drag handle at the top.

### 4.3 What must be identical across boards

A test compares a board with the built page element by element, so anything that drifts between
boards produces a false failure. Keep these byte-identical on every board that contains them:

- The top strip: height, every item's position, every string except the mode badge and the region.
- The graph's bounding box, every node's size and position, every edge's path. A board that shows a
  run must be the idle board with statuses changed — never a relaid-out graph.
- The dock: width, position, the four chips and their copy, in the same order.
- The artifact panel: width, the position of its header, close button and footer.
- Every node's size, as given in section 5. **A status never changes a size.** The contact node's
  approve/deny panel lives in space that is always reserved below it: draw that reserved space on
  **every** board, empty where there is nothing to approve (boards D1, D2, D3 show it empty), and
  filled with the two buttons on D4 and M4. Nothing around it moves between those boards.

---

## 5. Component blueprints

All nodes share: `bg-surface`, 1 px `border-subtle`, `radius.node`, `shadow.inset-top`.

### 5.1 Core agent — `size.node-agent-w` × `size.node-agent-h` (280 × 140)

```
┌────────────────────────────────────────┐
│ ●  agent://giorgi-shubitidze           │  ← dot in signal-agent, URI in mono-uri
│    SR. SOLUTIONS ARCHITECT             │  ← mono-badge, text-muted
│                                        │
│    ┌──────────────┐                    │  ← phase pill, radius.pill, mono-badge
│    │ SYNTHESIZING │                    │    border and text in signal-agent
│    └──────────────┘                    │
├────────────────────────────────────────┤  ← hairline
│ 1240ms · 820/430 TOK · 4 STEPS         │  ← mono-telemetry, text-muted
└────────────────────────────────────────┘
```

The phase pill shows one of **eight** words: `IDLE`, `PLANNING`, `ROUTING`, `SYNTHESIZING`,
`AWAITING_APPROVAL`, `VERIFIED`, `FAILED`, `ERROR`. `IDLE` is graphite (`text-muted` on
`bg-elevated`); the working states are `signal-agent`; `AWAITING_APPROVAL` is `signal-hitl` with its
label and icon; `VERIFIED` is `signal-eval`; `FAILED` and `ERROR` are `signal-error`.

**Draw the pill at one fixed width — the width of `AWAITING_APPROVAL`, the longest word.** It must
never change size when the word changes, because a width cannot be animated.

The footer shows only measured fields, and only ones the run has produced:

| When | Footer |
|---|---|
| before a run | `MODEL: HAIKU · --ms · TOOLS 4 READY` |
| during a run | `<n> STEPS`, counted from the calls seen so far |
| after a run | total ms, input and output tokens, and steps — all three from the run's final event |

### 5.2 Memory node — 220 × 84

A 3 px left accent bar in `signal-memory`, a title in `type.label`, a URI in `mono-uri`, and one
telemetry line in `mono-telemetry` that appears only once the node has been read:
`3 items · 14ms`.

Four states: **idle** (dim accent, no telemetry line), **active** (full accent, `READING…`),
**done** (dim accent, the telemetry line), **error** (coral accent, the message with its icon). A
memory read is a tool call, so a memory node can fail.

### 5.3 Tool node — 210 × 76, with 48 px always reserved below it

A 3 px left accent bar in `signal-tool`. Title, URI, and a telemetry line after the call returns.

Six states: **idle**, **active** (`CALLING…`), **done** (the summary and the duration), **error**
(coral, the message with its icon), **awaiting approval** (coral, pulsing, `AWAITING APPROVAL` with
its icon), **denied** (`DENIED` in `text-faint`, grey border, no signal colour — it is not live).

`tool://contact-dispatch` is the only node with the **approve/deny panel**. The panel sits in
`size.contact-panel-h` (48 px) of space that `layout.ts` reserves below the node's body on every
board — so the node's body stays 210 × 76 always and nothing moves when the panel appears. Inside
it: two 32 px buttons side by side with 8 px between them, `mono-badge`, `radius.chip`, `[ APPROVE ]`
bordered in `signal-eval` and `[ DENY ]` in `signal-error`. On mobile they stack full width at 44 px
each and the reserved space is taller by the same rule.

### 5.4 Evaluator node — 240 × 72

Sits between the agent and the right edge. A 3 px accent bar in `signal-eval`. Title, URI, and a
result line. The evaluator runs **four** checks: `SCHEMA`, `GROUNDING`, `TOOL USE`, `COMPLETION`.

Four states:

| State | Result line |
|---|---|
| **idle** | absent |
| **verified** | `SCHEMA ✓ · GROUNDING ✓ · TOOL USE ✓ · COMPLETION ✓`, accent `signal-eval` |
| **failed** | the four checks with the failing ones marked and the first failure named, accent `signal-error` |
| **ungrounded** | `TOOL USE ✗ · UNGROUNDED` — the answer followed no tool result, accent `signal-error` |

### 5.5 Edges

One curve per node, from the agent's edge to the node's edge, 1 px, `border-subtle`. An edge whose
node is active is drawn in that node's signal colour at 40 % opacity. The **signal packet** is a
3.5 px circle in the node's signal colour that travels along the curve. Draw the packet at the
midpoint of one edge on the boards that say so.

### 5.6 Blocks in the artifact panel — there are five

Each block is a card: `bg-surface`, 1 px `border-subtle`, `radius.card`, 16 px padding.

- **ADR card** — a title, a one-line decision, and a two-tab control `NAIVE` / `ENTERPRISE` whose
  panel is prose plus a short list. Draw both tab states.
- **Topology card** — a small static diagram of a system, boxes and 1 px connectors, labels in
  `mono-uri`.
- **Stack matrix** — a table: layer, choice, why. Header row on `bg-elevated`, hairline dividers,
  `type.body` cells, the "why" column in `text-muted`.
- **Repo card** — rows of the owner's public repositories: name, description, language, stars and
  the date of the last push, with a `cached 41m ago` line in `mono-telemetry` at the bottom (the
  data is fetched and cached, and the card says so rather than implying it is live).
- **Contact card** — a form: name, email, message, and a `SEND` button. Draw it empty, filled,
  sending (button shows `SENDING…`, disabled), sent (the form is replaced by a confirmation line)
  and failed (an error line above the button with its icon beside the words).

**Every block that shows portfolio content carries a `SAMPLE` tag** while the content is sample
content: `mono-badge`, `radius.badge`, `text-faint` on `bg-elevated`, top-right of the card. That is
the ADR card, the topology card and the stack matrix — draw each of those twice, with and without
the tag. The repo card shows real GitHub data and the contact card shows no content item, so neither
takes the tag.

### 5.7 The rest

- **Query chip** — 32 px tall, `radius.chip`, `bg-elevated`, 1 px border, `type.label`. States:
  rest, hover, focus, pressed, disabled.
- **Mode switcher segment** — 28 px tall inside a 1 px bordered group, selected segment on
  `bg-elevated` with `text-primary`, others `text-muted`.
- **Timeline card (mobile)** — 358 px wide, the node's title, URI, status pill and telemetry line,
  with the vertical connector entering the top and leaving the bottom. The connector above a node
  that has run is drawn in that node's signal colour; the rest is `border-subtle`.
- **Agent trace row** — one event: a timestamp in `mono-telemetry`, the event name in `mono-badge`,
  and the payload as `mono-code` JSON on `bg-sunken`.

---

## 6. The boards

Sixteen boards. Draw every one; the set is settled — if you think a board is missing or wrong, add a
note on the canvas rather than changing the set.

Each board is one artboard at the exact size given. The width is fixed. The heights of the four
sheets (N1–N3, R1) are starting values: make them as tall as the content needs and the code will
read the real size from the canvas.

Name each board exactly as written in the **Name** column, and give it the **Id** as well; the code
looks a board up by its id (`D2`) and shows its name in reports.

### Desktop — 1440 × 900

| Id | Name | State |
|---|---|---|
| D1 | `D1 · desktop idle` | Nothing has run. Every node idle, no signal colour anywhere, the agent pill `IDLE`, the footer `MODEL: HAIKU · --ms · TOOLS 4 READY`. The contact node's reserved space is **empty**. Dock closed, input disabled with its explanation, four chips at rest. No artifact panel. |
| D2 | `D2 · desktop run in progress` | The agent pill `ROUTING` in `signal-agent`. `memory://solutions-architecture` **done** (dim accent, telemetry `3 items · 14ms`). `tool://adr-retriever` **active** (full accent, scale 1.03, its edge in violet). Every other node dimmed to 0.22. One packet at the midpoint of the agent → ADR retriever edge. The contact node's reserved space empty. No artifact panel. |
| D3 | `D3 · desktop run finished, stage open` | The run is over. Agent pill `VERIFIED` in `signal-eval`, footer showing total ms, tokens and steps. Evaluator **verified** with all four checks. Memory and tool nodes that ran are `done`; the ones that did not are at full opacity again, idle. The contact node's reserved space empty. The artifact panel open at 520 px with an ADR card (enterprise tab) and a short narrative above it. The graph moved left with the agent node centred in the remaining 920 px. |
| D4 | `D4 · desktop approval pending` | A finished run that is still waiting. Agent pill **`AWAITING_APPROVAL`** in `signal-hitl` with its icon. `tool://contact-dispatch` awaiting approval: coral, its reserved space now holding `[ APPROVE ]` and `[ DENY ]`, keyboard focus on `APPROVE`. The evaluator has already given its verdict. The artifact panel open with the contact card **filled**. |
| D5 | `D5 · desktop evaluator failed` | The run finished and the evaluator failed. Agent pill `FAILED` in `signal-error`; the evaluator node in `signal-error` showing the four checks with `GROUNDING ✗` and the failure named. The artifact panel open, its header carrying a failure notice with its icon beside the words, the answer below it still shown. |
| D6 | `D6 · desktop agent trace mode` | The `AGENT TRACE` segment selected. The graph is replaced by a full-canvas trace view: **raw events only**, about twelve rows of timestamp, event name and JSON payload. Any total shown is a field of the run's final event, not a sum — so draw the header as the final event's own fields, or draw no header. No artifact panel. |
| D7 | `D7 · desktop mcp mode` | The `MCP` segment selected. A centred panel, 720 px wide, on the dot grid: the endpoint `https://…/api/mcp`, the list of exposed read-only tools with their descriptions, and two copyable snippets (Claude Code, Cursor) as `mono-code` on `bg-sunken`, each with a copy button. |
| D8 | `D8 · desktop dock focused` | The idle board with the dock focused by `⌘K`: the dock's border `border-active`, the prompt input showing its focus ring and its disabled explanation, and the first chip reachable. Live prompts are off, so the input shows no caret. |

### Mobile — 390 × 844

| Id | Name | State |
|---|---|---|
| M1 | `M1 · mobile idle timeline` | The collapsed strip, the nine nodes as timeline cards all idle, the connector grey, the dock at the bottom with the chips in a scrolling row. The contact step's reserved space empty. |
| M2 | `M2 · mobile run in progress` | The same timeline with the first three steps done, the fourth active, the rest idle and dimmed; the connector filled in signal colour up to the active step. |
| M3 | `M3 · mobile sheet open` | The bottom sheet open over the timeline at 72 % height, drag handle, an ADR card inside it, the timeline visible and dimmed behind. |
| M4 | `M4 · mobile approval pending` | The contact step awaiting approval, coral with its label and icon, the approve and deny buttons stacked full width at 44 px each in its reserved space, and the sheet showing the filled contact card. |

### Sheets

| Id | Name | Size (starting) | Content |
|---|---|---|---|
| N1 | `N1 · node states` | 1440 × 1200 | Every node kind in every state it can reach, each at its real size on a labelled grid: **agent** — the eight phases `IDLE`, `PLANNING`, `ROUTING`, `SYNTHESIZING`, `AWAITING_APPROVAL`, `VERIFIED`, `FAILED`, `ERROR`; **memory** — idle, active, done, error; **tool** — idle, active, done, error, awaiting approval, denied; **evaluator** — idle, verified, failed, ungrounded. That is 22 cells. Then one dimmed example of each of the four kinds: **26 cells**. |
| N2 | `N2 · blocks` | 1440 × 1700 | Every block in every state: ADR card naive, ADR card enterprise, topology card, stack matrix — each drawn twice, with and without the `SAMPLE` tag (8 cells); the repo card (1); the contact card empty, filled, sending, sent, failed (5). **14 cells.** |
| N3 | `N3 · strip and dock states` | 1440 × 760 | The top strip with each of the three modes selected, with each of the three mode-badge forms (`REPLAY · recorded …`, `REPLAY · fixture …`, `LIVE`), and with a long region string. The dock at rest, focused, with a chip hovered, with a chip focused, with a chip pressed, and with the input enabled (the later milestone's state). |
| R1 | `R1 · resume page` | 1440 × 1700 | The plain `/resume` page: no graph, no dock, no panel. A single column, 720 px wide, centred: name, role, a summary paragraph, experience, the stack matrix as a plain table, selected ADRs, and links. This page is the fallback with no JavaScript, so it uses only type, hairlines and the two text colours — no signal colour at all. Sample items still carry their `SAMPLE` tag. |

---

## 7. Stable names the code needs

A test finds an element on the board and the matching element on the page by its **role** and its
**accessible name**, so the two have to agree. Three things are needed from the canvas.

### 7.1 Region names — `data-region`

Each board carries named regions. Put the name on the region's outermost element as
`data-region="<name>"`. These are the names, and they are fixed:

`top-strip`, `graph`, `dock`, `stage`, `timeline`, `sheet`, `trace`, `mcp-panel`, `resume`.

Each node is its own region, named `node-<slug>` with the slugs from section 1:
`node-agent`, `node-memory_enterprise_ecommerce`, `node-memory_solutions_architecture`,
`node-memory_ai_harnesses`, `node-tool_nextjs_stack`, `node-tool_adr_retriever`,
`node-tool_github_inspector`, `node-tool_contact_dispatch`, `node-eval_engineering_standards`.

Each block is its own region: `block-adr`, `block-topology`, `block-stack`, `block-repo`,
`block-contact`.

### 7.2 Part names — `data-part`

Some elements cannot be named: a paragraph and a list item take no accessible name, so the node
caption, the telemetry line, the message line and the verdict line would all be indistinguishable to
a test. Mark each of them with `data-part`:

`uri`, `caption`, `telemetry`, `verdict`, `phase-pill`, `status-dot`, `role-badge`, `accent`,
`approval-panel`, `message`, `sample-tag`, `mode-badge`.

### 7.3 Roles, accessible names, and the anatomy contract

| Element | Role the board must use | Accessible name |
|---|---|---|
| Top strip | banner | `Runtime status` |
| Graph | region | `Agent graph` |
| A node | group | its URI, exactly: `tool://adr-retriever` |
| Phase pill | status | its word |
| Dock | region | `Command dock` |
| Prompt input | textbox | `Ask the agent` |
| Query chip | button | its own copy |
| Artifact panel | complementary | `Artifact stage` |
| Bottom sheet | dialog | `Artifact stage` |
| Approve, deny | button | `Approve`, `Deny` |
| Mode switcher | tablist, tab | `Mode`; `Human UI`, `Agent trace`, `MCP` |
| ADR card tabs | tablist, tab | `Variant`; `Naive`, `Enterprise` |
| Trace view | region | `Agent trace` |
| MCP panel | region | `MCP connection` |
| Timeline | region | `Run timeline` |
| Stack matrix, repo card rows | table, row, cell | the table's own caption |
| Résumé page | main | `Résumé` |

**This table is a contract, not a suggestion.** The comparison matches a board element to a page
element by role and accessible name, so a chip drawn as a styled `<div>`, a table drawn as a grid of
`<div>`s or a heading drawn as a positioned `<div>` will not match anything, and the failure will
read as "board-side, 4 elements unmatched" rather than as a style difference. Buttons must be
buttons, links links, tables tables, headings headings. Where a board cannot express a role, write
the intended role in a note on the element.

---

## 8. What to deliver

Two artifacts.

1. **A design system artifact** holding every token in section 3, published as a machine-readable
   **`tokens.json`**, plus the component anatomy from section 5 and a short page of notes saying
   which starting values were changed and why. The JSON is what the code generates from, so every
   token in section 3 must appear with its name spelled exactly as written there. Tokens the design
   adds are welcome; tokens that disappear break the build.
2. **A canvas artifact** built on that design system, with **one named board per row of section 6**,
   at the size given, with the **Id** and the **Name** as written, carrying:
   - `data-region` on every region of section 7.1;
   - `data-part` on every unnamed element of section 7.2;
   - the roles and accessible names of section 7.3.

Treat section 4.3 as the acceptance test: the built page is compared with these boards element by
element, within 1 px for containers and controls, and an element that moved between two boards for
no reason costs a session an hour. Draw the run boards by changing statuses on a copy of the idle
board.

---

## 9. Open questions for the owner

1. The four query chips need their final copy. The brief draws them as four chips; their words come
   from the config and the recorded runs.
2. The `SAMPLE` tag is on the ADR card, the topology card and the stack matrix. Should it also sit on
   the résumé page's heading, so the whole page is marked while any item is sample content, or only
   on the individual items?
3. The repo card shows `cached 41m ago`. Confirm that showing the cache age is wanted; the
   alternative is to show only the push date and say nothing about freshness.
