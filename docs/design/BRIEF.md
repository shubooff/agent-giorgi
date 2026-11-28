# Design brief — `agent://giorgi-shubitidze`

> Roadmap tasks: F-2 (this brief), F-7 (running it). Decisions: D-010, D-012, D-016.
> This file is what the owner pastes into Claude Design. It is self-contained: a designer who has
> read nothing else about the project can do the work from it alone. Everything it asks for is
> either a starting value to keep or a decision already taken; it says which.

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

| Node | URI | Kind |
|---|---|---|
| Core agent | `agent://giorgi-shubitidze` | agent |
| Enterprise e-commerce | `memory://enterprise-ecommerce` | memory |
| Solutions architecture | `memory://solutions-architecture` | memory |
| AI harnesses | `memory://ai-harnesses` | memory |
| Next.js stack | `tool://nextjs-stack` | tool |
| ADR retriever | `tool://adr-retriever` | tool |
| GitHub inspector | `tool://github-inspector` | tool |
| Contact dispatch | `tool://contact-dispatch` | tool (write action, needs approval) |
| Engineering standards | `eval://engineering-standards` | evaluator |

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

### Why these constraints exist

The implementation animates only `transform`, `opacity`, colour and `offset-distance`. It never
animates `width`, `height`, `top`, `left`, `filter` or `backdrop-filter`. If a board implies that a
box grows, the growth has to be expressible as a transform or as a swap between two states that are
both drawn. Please draw both states rather than implying an in-between.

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

Signal colours. Each has a `-dim` partner: the same hue, desaturated and darkened, used where a
signal must read as past or inactive without a greyscale filter.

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

`signal-error` starts at the same value as `signal-hitl` deliberately: both are "stop and look", and
the states are told apart by their words and their motion, not by hue. They are two tokens so the
design can split them later without touching code. (See open question 1 in section 9.)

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

### 3.3 Spacing, radii, borders

- `space.1` 4, `space.2` 8, `space.3` 12, `space.4` 16, `space.5` 24, `space.6` 32, `space.7` 48.
  Everything sits on this scale.
- `radius.node` 12, `radius.card` 10, `radius.chip` 8, `radius.badge` 4, `radius.pill` 999.
- `border.hairline` 1 px. `border.accent` 3 px (the vertical accent bar on memory, tool and
  evaluator nodes).
- `shadow.inset-top` `inset 0 1px 0 rgba(255,255,255,0.05)` — on every surface.
- `shadow.stage` `-1px 0 0 var(--color-border-subtle), -24px 0 48px rgba(0,0,0,0.45)` — the artifact
  panel only, static.

### 3.4 Motion, as data

These are the real timings. Publish each as a token; the code reads them and the tests assert
against them, so a value that is wrong here produces a failing test, not a wrong-looking page.

| Token | Value | What it times |
|---|---|---|
| `motion.duration.fast` | 120 ms | hover, press, focus ring, chip state |
| `motion.duration.phase` | 180 ms | the agent's state pill changing word and colour |
| `motion.duration.dim` | 300 ms | nodes and edges dimming or coming back |
| `motion.duration.packet` | 650 ms | one signal packet travelling one edge |
| `motion.duration.shift` | 700 ms | the graph sliding when the artifact panel opens |
| `motion.duration.heartbeat` | 1400 ms | one idle pulse travelling one edge |
| `motion.easing.standard` | `cubic-bezier(0.2, 0, 0, 1)` | everything except the two below |
| `motion.easing.exit` | `cubic-bezier(0.4, 0, 1, 1)` | something leaving or dimming |
| `motion.easing.packet` | `cubic-bezier(0.35, 0, 0.65, 1)` | the packet and the heartbeat |
| `motion.spring.stage.stiffness` | 320 | the artifact panel, the only spring in the product |
| `motion.spring.stage.damping` | 28 | " |
| `motion.spring.stage.mass` | 0.8 | " |
| `motion.value.opacity-dim` | 0.22 | a dimmed node or edge |
| `motion.value.opacity-heartbeat` | 0.25 | the idle pulse |
| `motion.value.scale-active` | 1.03 | an active node |
| `motion.value.packet-radius` | 3.5 px | the packet's radius |
| `motion.value.heartbeat-interval-min` | 6000 ms | gap between idle pulses |
| `motion.value.heartbeat-interval-max` | 8000 ms | " |

Reduced motion is not a token. It is a rule: no packets, no heartbeat, no spring, no transitions —
every state change lands at once, and the run ends in exactly the same final state. Every board you
draw is a final state, so the boards are already the reduced-motion truth.

---

## 4. Layout

### 4.1 Desktop, 1440 × 900

Three fixed pieces plus the graph.

1. **Top strip**, full width, 48 px tall, `bg-surface` with a 1 px bottom border.
   - Left: `agent://giorgi-shubitidze` in `mono-uri`, then a 6 px status dot and
     `ONLINE · <REGION>` in `mono-badge`. The region word is read from the runtime, so draw it as
     `IAD1` and treat it as variable-length.
   - Centre: a three-way mode switcher as one segmented control: `HUMAN UI` | `AGENT TRACE` | `MCP`.
   - Right: a GitHub link, a LinkedIn link, a `/resume` link, and a `⌘K` key hint.
2. **Canvas**, everything between the strip and the bottom edge. `bg-canvas`, a 24 px dot grid, and
   faint crosshairs through the middle of the canvas.
3. **Graph**, centred in the canvas. The core agent sits at the centre; the three memory nodes are
   arranged on the left arc, the four tools on the right arc, the evaluator to the right of the
   agent between it and the panel edge. Edges are curves from the agent to each node. Give the whole
   graph a bounding box you are happy with at 1440 × 852 and keep it the same on every board.
4. **Command dock**, floating, horizontally centred, 24 px above the bottom edge, 672 px wide,
   `bg-surface` at 80 % over a static backdrop blur, 1 px border, `radius.card`.
   - A prompt input, 44 px tall, and under it a row of four query chips.
   - At launch the input is **disabled** with a short explanation beside it; the chips do the work.
5. **Artifact panel**, when open: anchored to the right edge, 520 px wide, full height under the top
   strip, `bg-surface`, `shadow.stage`. When it opens, the graph slides left so the agent node stays
   centred in the 920 px that remain. Draw the graph in its shifted position on every board where
   the panel is open.

### 4.2 Mobile, 390 × 844

No graph. A vertical **execution timeline** instead: the same nine nodes as stacked cards in the
order the run touches them, joined by a vertical connector line. The top strip collapses to 44 px
with the URI, the status dot and a menu button. The dock sits at the bottom, full width minus 16 px
each side, with the chips in a horizontally scrolling row. The artifact panel becomes a bottom sheet
that covers 72 % of the height with a 4 px drag handle at the top.

### 4.3 What must be identical across boards

A test compares a board with the built page element by element, so anything that drifts between
boards produces a false failure. Please keep these byte-identical on every board that contains them:

- The top strip: height, every item's position, every string.
- The graph's bounding box, every node's size and position, every edge's path. A board that shows a
  run must be the idle board with statuses changed — never a relaid-out graph.
- The dock: width, position, the four chips and their copy, in the same order.
- The artifact panel: width, the position of its header, close button and footer.
- Every node's size, as given in section 5. A status never changes a node's size. Where a status
  needs more room (the contact node's approve and deny buttons), the node is drawn taller **and**
  that taller box is the node's size in every board where that status appears, with the surrounding
  layout unchanged.

---

## 5. Component blueprints

All nodes share: `bg-surface`, 1 px `border-subtle`, `radius.node`, `shadow.inset-top`.

### 5.1 Core agent — 280 × 140

```
┌────────────────────────────────────────┐
│ ●  agent://giorgi-shubitidze           │  ← dot in signal-agent, URI in mono-uri
│    SR. SOLUTIONS ARCHITECT             │  ← mono-badge, text-muted
│                                        │
│    ┌──────────────┐                    │  ← state pill, radius.pill, mono-badge
│    │  SYNTHESIZING│                    │    border and text in signal-agent
│    └──────────────┘                    │
├────────────────────────────────────────┤  ← hairline
│ MODEL: HAIKU · 1.24s · TOOLS 4 READY   │  ← mono-telemetry, text-muted
└────────────────────────────────────────┘
```

The state pill's word is one of `IDLE`, `PLANNING`, `ROUTING`, `SYNTHESIZING`, `VERIFIED`, `FAILED`,
`ERROR`. `IDLE` is graphite (`text-muted` on `bg-elevated`); the four working and successful states
are `signal-agent`, except `VERIFIED`, which is `signal-eval`; `FAILED` and `ERROR` are
`signal-error`. The footer's latency reads `--ms` before a run.

### 5.2 Memory node — 220 × 84

A 3 px left accent bar in `signal-memory` (dim when idle, full when active, `-dim` when done). Title
in `type.label`, URI in `mono-uri` under it, and one telemetry line in `mono-telemetry` that appears
only once the node has been read: `3 ADRs · 14ms`.

### 5.3 Tool node — 210 × 76 (awaiting approval: 210 × 124)

A 3 px left accent bar in `signal-tool`. Title, URI, and a telemetry line after the call returns.

`tool://contact-dispatch` has one extra status, **awaiting approval**: the accent bar and border turn
`signal-hitl`, the node is drawn 48 px taller, and two buttons sit inside it side by side,
`[ APPROVE ]` and `[ DENY ]`, 32 px tall, `mono-badge`, approve bordered in `signal-eval` and deny in
`signal-error`. Draw this taller box on every board where that node is awaiting approval, and keep
every other node where it was.

### 5.4 Evaluator node — 240 × 72

Sits between the agent and the right edge. A 3 px accent bar in `signal-eval`. Title, URI, and a
result line that reads `GROUNDED ✓ · TOOL USE ✓ · BUDGET ✓` when verified, and names the failed
check when it fails (`GROUNDED ✗ · UNGROUNDED`) in `signal-error`.

### 5.5 Edges

One curve per node, from the agent's edge to the node's edge, 1 px, `border-subtle`. An edge whose
node is active is drawn in that node's signal colour at 40 % opacity. The **signal packet** is a
3.5 px circle in the node's signal colour that travels along the curve. Draw the packet at the
midpoint of one edge on the boards that say so.

### 5.6 Blocks in the artifact panel

Each block is a card: `bg-surface`, 1 px `border-subtle`, `radius.card`, 16 px padding.

- **ADR card** — a title, a one-line decision, and a two-tab control `NAIVE` / `ENTERPRISE` whose
  panel is prose plus a short list. Draw both tab states.
- **Topology card** — a small static diagram of a system, boxes and 1 px connectors, labels in
  `mono-uri`.
- **Stack matrix** — a table: layer, choice, why. Header row on `bg-elevated`, hairline dividers,
  `type.body` cells, the "why" column in `text-muted`.
- **Contact card** — a form: name, email, message, and a `SEND` button. Draw it empty, filled,
  sending (button shows `SENDING…`, disabled), sent (the form is replaced by a confirmation line)
  and failed (an error line above the button with an icon beside its words).

**Every block that shows portfolio content carries a `SAMPLE` tag** while the content is sample
content: `mono-badge`, `radius.badge`, `text-faint` on `bg-elevated`, top-right of the card. Draw
each content block twice, with and without the tag.

### 5.7 The rest

- **Query chip** — 32 px tall, `radius.chip`, `bg-elevated`, 1 px border, `type.label`. States:
  rest, hover, focus, pressed, disabled.
- **Mode switcher segment** — 28 px tall inside a 1 px bordered group, selected segment on
  `bg-elevated` with `text-primary`, others `text-muted`.
- **Timeline card (mobile)** — 358 px wide, the node's title, URI, status pill and telemetry line,
  with the vertical connector entering the top and leaving the bottom. The connector above a node
  that has run is drawn in that node's signal colour.
- **Agent trace row** — one event: a timestamp in `mono-telemetry`, the event name in `mono-badge`,
  and the payload as `mono-code` JSON on `bg-sunken`.

---

## 6. The boards

Sixteen boards. Draw every one; the set is settled — if you think a board is missing or wrong, add a
note on the canvas rather than changing the set.

Each board is one artboard at the exact size given. The width is fixed. The heights of the four
sheets (N1–N3, R1) are starting values: make them as tall as the content needs and the code will
read the real size from the canvas.

Name each board exactly as written in the **Board** column. The code looks boards up by that name.

### Desktop — 1440 × 900

| Board | Name | State |
|---|---|---|
| D1 | `D1 · desktop idle` | Nothing has run. Every node idle, no signal colour anywhere, the agent pill `IDLE`, the footer latency `--ms`. Dock closed, input disabled with its explanation, four chips at rest. No artifact panel. |
| D2 | `D2 · desktop run in progress` | The agent pill `ROUTING` in `signal-agent`. `memory://solutions-architecture` **done** (dim accent, telemetry `3 ADRs · 14ms`). `tool://adr-retriever` **active** (full accent, scale 1.03, its edge in violet). Every other node dimmed to 0.22. One packet drawn at the midpoint of the agent → ADR retriever edge. No artifact panel. |
| D3 | `D3 · desktop run finished, stage open` | The run is over. Agent pill `VERIFIED` in `signal-eval`, footer `MODEL: HAIKU · 1.24s · 4 CALLS`. Evaluator verified. Memory and tool nodes that ran are `done`; the ones that did not are at full opacity again, idle. The artifact panel open at 520 px with an ADR card (enterprise tab) and a short narrative above it. The graph shifted left with the agent node centred in the remaining 920 px. |
| D4 | `D4 · desktop approval pending` | `tool://contact-dispatch` awaiting approval: coral, 124 px tall, approve and deny buttons, keyboard focus on `APPROVE`. The agent pill `ROUTING`. Every other node dimmed. The artifact panel open with the contact card **filled**. |
| D5 | `D5 · desktop evaluator failed` | The run finished but the evaluator failed. Agent pill `FAILED` in `signal-error`, evaluator node in `signal-error` with `GROUNDED ✗ · UNGROUNDED`. The artifact panel open, its header carrying a failure notice with an icon beside its words, the answer below it still shown. |
| D6 | `D6 · desktop agent trace mode` | The `AGENT TRACE` segment selected. The graph is replaced by a full-canvas trace view: a header row of counts (events, tool calls, tokens in and out, total ms) and about twelve event rows of raw JSON. No artifact panel. |
| D7 | `D7 · desktop mcp mode` | The `MCP` segment selected. A centred panel, 720 px wide, on the dot grid: the endpoint `https://…/api/mcp`, the list of exposed read-only tools with their descriptions, and two copyable snippets (Claude Code, Cursor) as `mono-code` on `bg-sunken`, each with a copy button. |
| D8 | `D8 · desktop dock focused` | The idle board with the dock focused by `⌘K`: the dock's border `border-active`, the prompt input showing its focus ring and its disabled explanation, and the first chip reachable. Live prompts are off, so the input shows no caret. |

### Mobile — 390 × 844

| Board | Name | State |
|---|---|---|
| M1 | `M1 · mobile idle timeline` | The collapsed strip, the nine nodes as timeline cards all idle, the connector grey, the dock at the bottom with the chips in a scrolling row. |
| M2 | `M2 · mobile run in progress` | The same timeline with the first three steps done, the fourth active, the rest idle and dimmed; the connector coloured up to the active step. |
| M3 | `M3 · mobile sheet open` | The bottom sheet open over the timeline at 72 % height, drag handle, an ADR card inside it, the timeline visible and dimmed behind. |
| M4 | `M4 · mobile approval pending` | The contact step awaiting approval, coral, with the approve and deny buttons stacked full width, 44 px each, and the sheet showing the filled contact card. |

### Sheets

| Board | Name | Size (starting) | Content |
|---|---|---|---|
| N1 | `N1 · node states` | 1440 × 1100 | Every node type in every status, each drawn at its real size on a labelled grid: **agent** `IDLE`, `PLANNING`, `ROUTING`, `SYNTHESIZING`, `VERIFIED`, `FAILED`, `ERROR`; **memory** idle, active, done; **tool** idle, active, done, error, awaiting approval, denied; **evaluator** idle, verified, failed. Then one dimmed example of each of the four types. 23 cells. |
| N2 | `N2 · blocks` | 1440 × 1700 | Every block in every state: ADR card naive, ADR card enterprise, topology card, stack matrix, contact card empty, filled, sending, sent, failed. Each one drawn twice, with and without the `SAMPLE` tag. |
| N3 | `N3 · strip and dock states` | 1440 × 760 | The top strip with each of the three modes selected, and with a long region string. The dock at rest, focused, with a chip hovered, with a chip focused, with a chip pressed, and with the input enabled (the later milestone's state). |
| R1 | `R1 · resume page` | 1440 × 1700 | The plain `/resume` page: no graph, no dock, no panel. A single column, 720 px wide, centred: name, role, a summary paragraph, experience, the stack matrix as a plain table, selected ADRs, and links. This page is the fallback with no JavaScript, so it uses only type, hairlines and the two text colours — no signal colour at all. |

---

## 7. Stable names the code needs

A test finds an element on the board and the matching element on the page by its **role** and its
**accessible name**, so the two have to agree. Two things are needed from the canvas.

### 7.1 Region names

Each board carries named regions. Put the name on the region's outermost element as
`data-region="<name>"`. These are the names, and they are fixed:

`top-strip`, `graph`, `dock`, `stage`, `timeline`, `sheet`, `trace`, `mcp-panel`, `resume`.

Each node is its own region, named `node-<slug>`: `node-agent`, `node-enterprise-ecommerce`,
`node-solutions-architecture`, `node-ai-harnesses`, `node-nextjs-stack`, `node-adr-retriever`,
`node-github-inspector`, `node-contact-dispatch`, `node-evaluator`.

Each block is its own region: `block-adr`, `block-topology`, `block-stack`, `block-contact`.

### 7.2 Roles and accessible names

| Element | Role | Accessible name |
|---|---|---|
| Top strip | banner | `Runtime status` |
| Graph | region | `Agent graph` |
| A node | group | its URI, exactly: `tool://adr-retriever` |
| State pill | status | its word |
| Dock | region | `Command dock` |
| Prompt input | textbox | `Ask the agent` |
| Query chip | button | its own copy |
| Artifact panel | complementary | `Artifact stage` |
| Bottom sheet | dialog | `Artifact stage` |
| Approve, deny | button | `Approve`, `Deny` |
| Mode switcher | tablist, tab | `Mode`; `Human UI`, `Agent trace`, `MCP` |
| Trace view | region | `Agent trace` |
| MCP panel | region | `MCP connection` |
| Timeline | region | `Run timeline` |
| Résumé page | main | `Résumé` |

Where a board cannot express a role, write the intended role in a note on the element. Buttons must
be drawn as buttons, links as links: the test checks the role, and a link drawn where the page has a
button fails for a real reason.

---

## 8. What to deliver

Two artifacts.

1. **A design system artifact** holding every token in section 3, published as a machine-readable
   **`tokens.json`**, plus the component anatomy from section 5 and a short page of notes saying
   which starting values were changed and why. The JSON is what the code generates from, so every
   token in section 3 must appear with its token name spelled exactly as written there. Tokens the
   design adds are welcome; tokens that disappear break the build.
2. **A canvas artifact** built on that design system, with **one named board per row of section 6**,
   at the size given, named exactly as the **Name** column says, and with the `data-region` names of
   section 7.1 on their regions.

Treat section 4.3 as the acceptance test: the built page is compared with these boards element by
element, within 1 px, and an element that moved between two boards for no reason costs a session an
hour. Draw the run boards by changing statuses on a copy of the idle board.

---

## 9. Open questions for the owner

1. `signal-error` and `signal-hitl` start as the same coral. Should a failure be a different hue
   from an approval request, or is "stop and look" one colour?
2. The artifact panel starts at 520 px, inside the 480–560 px range originally written down. Confirm
   520, or pick another width; the graph's shifted position depends on it.
3. The four query chips need their final copy. The brief draws them as four chips; their words come
   from the config and the recorded runs.
