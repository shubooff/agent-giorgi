# 07 — Design system and motion

> Roadmap tasks: B-6 (pin the v18 design system, with the rulings of section 7), U-1 (tokens and global styles), and every task that draws a region: U-2, U-5 to U-13.
> Decisions: **D-027** (the agent-v18 layout; no graph, no camera), **D-010** as amended by D-027 (choreography in CSS or the Web Animations API, with no exception left), **D-028** (statuses, the loop and the timeline are derived from events), **D-029** (six tools, `get_lab` later), **D-030** (the gate's four checks), **D-031** (slash commands only while live mode is off), **D-016** (`SAMPLE` tag), **D-018** with D-029 (contact is draft, then approve), **D-035** (the version tag), **D-061** (the timeline's lanes take focus where they scroll).
> Lessons carried from the graph build's rulings: a status never changes a size (R13); focus and `Esc` while an approval is pending (R14); coral is one signal with two states (R15); animations are read by a collector installed before the action (R21).
> Assumes spec 01 (the event union and the answer cards), spec 02 (the regions, the derived statuses, the attributes tests may read, the islands and the pacer), spec 03 (the drawer, the ask box, replay, contact and the fixture states), spec 08 (pinning and comparison), spec 09 (the check levels).

This spec is the token set and the look and motion of every region of agent-v18 (`docs/design/concepts/agent-v18.html`). It says what the code builds from the pinned design system, which state of each region looks how, what moves on each event and in which order, and where v18 itself breaks the rules and how B-6 corrects it. Where the pinned design and this spec disagree, the design wins on look, this spec wins on behaviour, and the difference is an open question for the owner. Every number below that is a design value is attributed to v18's page or to the canvas's `tokens.json`; none was measured.

---

## 1. Direction

Dark only. Matte graphite surfaces, 1 px hairlines, monospace for anything measured, and colour reserved for the live states of a run. No light theme, no theme toggle, no gradients, no glow blurs, no backdrop blur.

Rules that bind every component here:

1. **Colour, duration and easing come from tokens.** Type, space and radius come from tokens wherever one exists (section 2); a page-specific length such as a column width lives in the layout CSS of spec 02, never in a component.
2. **Only `transform`, `opacity`, the colour properties, `offset-distance`, `stroke-dashoffset` and the registered number `--behind` animate.** `stroke-dashoffset` is a paint property, cheap, and readable through `getAnimations()`, so the wires' draw-in and the lit-wire fill keep v18's technique. Never `width`, `height`, `top`, `left`, `filter`, `backdrop-filter`, `box-shadow` or `clip-path`. v18 animates two of those; section 7 corrects each. `--behind` (D-062) is a registered `<number>` on the board's three columns that only weights colours: it moves from 0 to 1 when the drawer opens and back when it closes, A colour inside with no transition of its own follows it frame by frame; one that has a transition changes once, in the frame the drawer moves, and runs it on its own token (`fast`, `status` or `dim`, none longer than `dim`), so it never chases `--behind`, and a status change in the same frame runs with it (review of batch b-14, finding 2). The words recede by their painted fill (`-webkit-text-fill-color`), which has no transition, so their `color` keeps its own.
3. **Dimming is opacity, and never takes words below `color-text-faint`.** Desaturation comes from a `-dim` token colour, never from a filter. A quiet card dims its frame, not its words: its background and border take `opacity-quiet` as alpha and its text turns `text-faint`, so it stays at 4.5:1 (D-060, which amends this rule; until #176 the whole card took `opacity-quiet`, which put its text at 1.66–3.22:1). The board behind the open drawer recedes the same way (D-062, #180): its columns stay opaque, their frames and signal fills take `opacity-behind-drawer` as alpha and their words' painted fill turns `text-faint`, their `color` unchanged; until #180 the columns took `opacity-behind-drawer` as a group, which put every word in them at 2.07–3.67:1.
4. **Every state is drawn.** A region with five states has five drawn states, on a board or on `/e2e/states`.
5. **A signal colour marks a state of the run, never decoration.** It appears only under a `data-s` value spec 02 derives from events. A content level, a JSON key, a card's tool id and the brand mark are not states (section 7).
6. **A hover never overrides a live status colour.** Hover rules are scoped to the resting state (`[data-s="idle"]:hover`), so a pointer cannot hide what the run is saying.
7. **A status never changes a size.** A card that goes busy, done, awaiting approval or denied keeps its box. The drawer's open height is the one size that changes, and it changes without animation (section 3.10).
8. **An interrupted animation fades, it never snaps.** A ticket cancelled by a new run goes to `opacity: 0` over `fast` with `ease-exit`.
9. **`color-text-faint` is readable text, and the floor for any word on the board.** v18 raised it from the design system's `#5a626e` to `#7d8590` because the page uses it for labels. Measured by D-060 from the token values with WCAG 2's relative luminance: 4.62:1 on `bg-elevated`, 4.98 on `bg-surface`, 5.17 on `bg-sunken`, 5.31 on `bg-canvas`, and 5.21 on a quiet card's frame (`bg-surface` at `opacity-quiet` over `bg-canvas`). Nothing on the board dims a word below it, behind the open drawer included (D-062). Spec 08's axe check confirms it at every width since #181 (D-063), and `tests/e2e/contrast.spec.ts` measures the quiet cards at all three widths and the columns behind the open drawer at 1440 and 820 itself.

---

## 2. Tokens

**This section is the single definition of the token set.** The values live in the pinned design system's `tokens.json` (`design/source/design-system/tokens.json`, spec 08 §2), which B-6 brings up to the values below. `pnpm design:tokens` generates two files from it (spec 08 §3):

- `src/app/tokens.css` — `color-scheme: dark` and the custom properties on `:root`: `--color-*`, `--font-sans`, `--font-mono`, `--type-*`, `--space-*`, `--radius-*`, `--border-*`, `--shadow-*`, `--size-*`, `--duration-*`, `--delay-after-*`, `--ease-*` and the numeric motion values; plus one `.type-<style>` class per type style, in Tailwind's `components` layer so a utility overrides it (spec 08 §3).
- `src/lib/motion/tokens.ts` — a frozen, typed object exported as `tokens`: `tokens.duration`, `tokens.delay` and `tokens.value` as numbers (milliseconds for times), `tokens.easing` as strings. Each key is the token's name without its family prefix: `duration-ticket-call` is `tokens.duration["ticket-call"]`. The interaction checks read expected values from here and from nowhere else.

**The file's shape.** The pinned file is a Claude Design System artifact. Every family except `type` is `{ "tokens": [{ "name", "value", "usage" }] }`, each `name` being the custom property's name without `--`. `type` holds `families` (`sans`, `mono`) and `groups[].styles[]`, each style with `fontSize`, `lineHeight`, `fontWeight` and `letterSpacing`. This was established by G-1 on the graph build's design system, and B-6's v19 file has the same shape. Its families are `color`, `type`, `spacing`, `radius`, `shadow`, `border` (borders and wire strokes), `size`, `duration`, `ease` and `motion` (opacities and the ticket values); `type` also lists `fonts[]`, the two variable Geist files the system holds.

**Fonts.** Geist (400, 500, 600) and Geist Mono (400, 500, 600) are self-hosted through `next/font` from the `geist` package, which publishes each as a CSS variable on `<html>`; the generator emits `--font-sans: var(--font-geist-sans), <the design system's stack>` and the same for mono. v18 loads them from Google Fonts; the app does not (no network for fonts). Carried from G-1's implementation, not re-checked against the package for this spec.

### 2.1 Colour

| Token | v18 value | Use |
|---|---|---|
| `color-bg-canvas` | `#090a0c` | page and boot background |
| `color-bg-surface` | `#111317` | cards, drawer |
| `color-bg-elevated` | `#181b21` | answer cards, selected tab, tooltip, ticket, submit button |
| `color-bg-sunken` | `#0d0e11` | ask input, loop steps, timeline tracks, code and JSON |
| `color-border-subtle` | `#232730` | every hairline at rest |
| `color-border-active` | `#3b4252` | hover, focus border, selected tab |
| `color-text-primary` | `#f3f4f6` | primary text |
| `color-text-muted` | `#8b949e` | secondary text |
| `color-text-faint` | `#7d8590` | labels, timestamps, placeholders (section 1 rule 9) |
| `color-focus-ring` | `#8b949e` | the focus outline |
| `color-grid-dot` | `#15181d` | only if the pinned design keeps a dot grid (section 7) |
| `color-signal-agent`, `-dim` | `#f59e0b`, `#6b5420` | the agent: working, loop steps, agent lane, answer ticket |
| `color-signal-context`, `-dim` | `#38bdf8`, `#1f4f68` | context cards and lane. **Renamed from v18's `signal-memory`**: there is no memory any more, only the context the agent is given |
| `color-signal-tool`, `-dim` | `#a78bfa`, `#4a3f73` | tool cards, tool lanes, call and result tickets |
| `color-signal-eval`, `-dim` | `#10b981`, `#135943` | the gate's passing checks, the gate lane, the question ticket, a verified run |
| `color-signal-hitl`, `-dim` | `#f43f5e`; v18 computes the dim as `color-mix(in srgb, hitl 38%, surface)`, about `#672432` by arithmetic | `draft_contact`, approval, and every error and refusal (section 3.13) |

The generator refuses a signal token without its `-dim` partner, and a `-dim` that is not a literal colour (section 2.8).

### 2.2 Type

The style names are the design system's eight. v18's page sets most sizes directly instead of through them; the third column is what the page uses, and where it differs from the design system B-6 decides (section 2.9). The app uses only the styles B-6 pins.

| Style | Design system (`tokens.json`) | v18 page |
|---|---|---|
| `display` | 600 28/32, −0.02em | 600 20/26, −0.02em: the answer title (18/24 at tablet, 19/25 at phone) |
| `title` | 600 18/24, −0.02em | 600 18/22, −0.02em: the agent's name (17 at tablet, 16 at phone) |
| `body` | 400 15/22 | 400 15/24: the answer line (14/22 at tablet, 15/23 at phone); body text 15/22 |
| `label` | 500 13/18 | 500 13/18: context card titles, buttons; tool title 500 14/18; chips 500 12/16 |
| `mono-uri` | 400 12/16 | 500 13/16: the brand; 500 12/16: tool names |
| `mono-telemetry` | 400 11/14 | 400 11/15: context card details; 400 11/16: trace rows; 400 11/14: gate checks |
| `mono-badge` | 600 10/12, 0.06em, upper case | 600 10/12, **0.08em**, upper case (`.mono-badge`): badges, tabs, loop step names, column heads |
| `mono-code` | 400 12/18 | 400 11/18: raw JSON; 400 12/18: the MCP snippet and colophon rows |

Sizes v18 uses that map to no style: 400 12/16 and 13/19 sans (tool captions, card text), 600 15/20 (card titles), 600 18/22 (card figures), 500 10/12 mono (tags, source ids, timeline segments), 600 9/12 mono (the `MCP` tag), 17 px (the ask input; 16 px below 1024 px, which also stops iOS zooming the field). B-6 maps each to a style or adds one; U-1 uses what is pinned.

### 2.3 Space

`space-1` to `space-7`: 4, 8, 12, 16, 24, 32, 48 px, from the design system. v18 declares no spacing tokens and uses values between them (6, 10, 14, 18, 22, 28 px). B-6 either maps each to the nearest token or adds the ones the boards need, and records which; the boards are then compared against the pinned value (spec 08 §5.1).

### 2.4 Radius

| Token | v18 value | Use |
|---|---|---|
| `radius-node` | 12 px | context cards, the agent card, the timeline, tool cards |
| `radius-card` | 10 px | gate, answer cards, rule cards, tooltip, JSON block |
| `radius-chip` | 8 px | loop steps, tabs, buttons, the drawer toggle, the draft field |
| `radius-badge` | 4 px | version tag, `MCP` tag, timeline track (segments 3 px) |
| `radius-pill` | 999 px | chips, status dots |
| `radius-input` | 14 px | ask input, submit button, the drawer's top corners (16 px on the phone drawer in v18; B-6 settles one) |

The ticket's 7 px and the tag's 5 px are v18 values with no token; B-6 maps them.

### 2.5 Borders, strokes and fixed sizes

| Token | v18 value | Use |
|---|---|---|
| `border-hairline` | 1 px | every border |
| `border-post` | 2 px | the gate's two posts (2 × 18 px) |
| `stroke-wire` | 1.25 | a wire at rest |
| `stroke-wire-lit` | 2, round caps | a lit wire |
| `size-bar-h` | 52 px | the drawer's collapsed bar, and the space the board leaves for it. v18's `--bar-h` |
| `size-top-h` | 56 px (52 px below 1024 px) | the top bar |

The graph build's `size-node-*`, `size-stage-w`, `size-dock-*`, `size-strip-*` and `size-contact-panel-h` are gone. Column widths and the board's grid are layout, owned by spec 02.

### 2.6 Shadows

| Token | v18 value |
|---|---|
| `shadow-inset-top` | `inset 0 1px 0 rgba(255,255,255,0.05)` — every card |
| `shadow-inset-top-quiet` | `inset 0 1px 0 rgba(255,255,255,0.019)` — a quiet card: `shadow-inset-top`'s alpha times `opacity-quiet` (D-060); it switches with the state |
| `shadow-inset-top-behind` | `inset 0 1px 0 rgba(255,255,255,0.025)` — a card behind the open drawer: `shadow-inset-top`'s alpha times `opacity-behind-drawer` (D-062); it switches with the drawer |
| `shadow-inset-top-quiet-behind` | `inset 0 1px 0 rgba(255,255,255,0.0095)` — a quiet card behind the open drawer: `shadow-inset-top-quiet`'s alpha times `opacity-behind-drawer` (D-062) |
| `shadow-drawer` | `0 -18px 40px rgba(0,0,0,0.45)` |
| `shadow-drawer-open` | `0 -24px 60px rgba(0,0,0,0.6)` |
| `shadow-popover` | `0 12px 28px rgba(0,0,0,0.5)` — the tool tooltip |
| `shadow-ticket` | `0 6px 18px rgba(0,0,0,0.5)` |

**Shadows exist only as tokens, and the pinned design system decides which of the four large ones survive** (section 7). Rule 7's script exempts only `src/app/tokens.css` from its shadow-radius check (spec 00 §4.2), so a large shadow written in a component fails, and one taken from a token passes. A shadow is never coloured and never animated: the drawer's two shadows switch with `data-open`, they do not transition.

### 2.7 Motion

**Durations.** Values are v18's page unless marked.

| Token | v18 value | What it times |
|---|---|---|
| `duration-fast` | 120 ms | hover, press, focus ring, tab colours, a line appearing |
| `duration-tip` | 140 ms | the tool tooltip's fade (B-6 may fold it into `fast`) |
| `duration-status` | 300 ms | a status style changing: border, background, text and dot colour, including the live border a card takes as it leaves quiet (section 4.1, `tool-call` 2b); the drawer toggle's turn |
| `duration-dim` | 400 ms | dimming and undimming: a card entering quiet on `run-start` (its background, border and every word) and leaving it on its first call (its background and every word; D-060), the board behind the open drawer (v18's board dim; v18 quiets cards over 300 ms, and B-6 settled 400 ms for every dimming) |
| `duration-drawer` | 520 ms | the drawer opening and closing |
| `duration-assemble` | 520 ms | one element of the board assembling after the boot |
| `duration-assemble-stagger` | 55 ms | the step between two assembling elements, in DOM order |
| `duration-boot-lead` | 260 ms | before the first boot line |
| `duration-boot-line` | 230 ms | between two boot lines |
| `duration-boot-result` | 160 ms | a boot line's result word after the line |
| `duration-boot-bar` | 260 ms | one step of the boot progress bar |
| `duration-boot-hold` | 650 ms | after the last line, before the overlay fades |
| `duration-boot-fade` | 600 ms | the overlay fading out |
| `duration-wire-draw` | 900 ms | one wire drawing in after the boot (`stroke-dashoffset`) |
| `duration-wire-stagger` | 40 ms | the step between two wires drawing in |
| `duration-gate-scan` | 900 ms | one sweep of the gate's scan line |
| `duration-tool-scan` | 900 ms | one sweep of a busy tool card's scan line |
| `duration-sweep` | 1100 ms | one sweep of the active loop step's bar |
| `duration-pulse` | 1100 ms | one skeleton pulse (the second bar starts 160 ms later in v18; B-6 names that delay) |
| `duration-blink` | 600 to 900 ms in v18 (state dot 700, core 800, caret 900, tool dot and boot mark 600) | one blink of a live dot or caret. B-6 settles one value or names each |
| `duration-card-land` | 420 ms | an answer card arriving |
| `duration-stagger` | 90 ms | the step between two answer cards landing, two context tickets leaving, two gate checks ticking (v18 spaced the checks over its scan instead; B-6 decides) |
| `duration-ticket-short` | 650 ms | the question ticket (gate to agent) and each context dot (card to agent) |
| `duration-ticket-call` | 950 ms | a call ticket, agent to tool |
| `duration-ticket-result` | 850 ms | a result ticket, tool to agent |
| `duration-ticket-answer` | 800 ms | the answer ticket, timeline to drawer |
| `duration-hold` | 420 ms | the pacer's stand-in for a ticket whose wire is not drawn at this width (spec 02 §10.2; v18's wait without a wire) |
| `duration-trail-fade` | 600 ms | a lit wire fading to its trail after its ticket arrives |
| `duration-heartbeat` | 1700 ms | one idle ghost ticket along a context wire |
| `duration-heartbeat-interval` | 3400 ms | between two heartbeats |
| `duration-type-char` | 14 ms | one character of the agent's text line appearing |

**Easings.**

| Token | Value | Use |
|---|---|---|
| `ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | everything not named below |
| `ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | something leaving or cancelled (design system) |
| `ease-packet` | `cubic-bezier(0.35, 0, 0.65, 1)` | tickets, the gate scan. v18's tickets use a hand-written cubic ease-in-out in `requestAnimationFrame` instead; they take this token |
| `ease-linear` | `linear` | the tool scan |
| `ease-pulse` | `ease-in-out` | the skeleton pulse |
| `ease-blink` | `steps(2, jump-none)` | blinks |

**Values.**

| Token | v18 value | Use |
|---|---|---|
| `opacity-quiet` | 0.38 | the alpha of the frame (background, border, the `MCP` tag's hairline and, through `shadow-inset-top-quiet`, the top highlight) of a card the run has not used (`data-s="quiet"`); never the card's `opacity`, so its words stay at `text-faint` (D-060) |
| `opacity-behind-drawer` | 0.5 | the alpha of the frames (grounds, borders, hairlines, signal fills and, through `shadow-inset-top-behind`, the top highlight) of the board's columns behind the open drawer at 768 px and wider; never the columns' `opacity`, so their words stay at `text-faint` or above (D-062) |
| `opacity-trail` | 0.35 | a lit wire after its ticket arrives |
| `opacity-heartbeat` | 0.35, the pinned token's value (v18: 0.35 wire, 0.6 dot) | a heartbeat ghost: its wire segment and its dot both take 0.35 (rule 8; section 3.8, D-055). The token's own description in the design source (`design/source/design-system/tokens.json`) still says its dot is at 0.6; no token holds 0.6, so the description is wrong, not the app, and the design source is not edited here (review of batch b-11, finding 7) |
| `value-ticket-dot-r` | 4.5 (3 for context tickets) | a ticket's dot radius |
| `value-ticket-lane` | 44 px | the vertical offset between two tickets in flight at once |

**Delays are derived.** For every duration token the generator emits `--delay-after-<name>: var(--duration-<name>)` and the same in `tokens.delay`, plus `delay-none` = 0. A step that waits for an earlier step takes the delay token of what it follows; where it follows two steps that run together it takes the longer. Nothing is typed twice, and spec 08's interaction check computes the expected delay from section 4's table.

**Staggers are multiples.** The nth of a staggered set has the delay `n × duration-<stagger>`, set as an inline custom property the CSS multiplies (`calc(var(--i) * var(--duration-stagger))`), so the check compares it with the token times the index. The answer cards are the one set animated by script: `AnswerPane` lands each with the Web Animations API as it mounts, with the delay in whole milliseconds, which a set mounted together reads as the token times the index; a card that mounts later lands at its mount or one stagger after the card before it landed, whichever is later (D-046).

The pacer's cost for each event (spec 02 §10.2) is a sum of the duration tokens of that event's rows in section 4, never a token of its own.

### 2.8 What the generator refuses

- `tokens.json` does not validate against the generator's Zod schema;
- a token this section names is missing (the generator holds the list);
- a signal colour without its `-dim` partner, or a `-dim` that is not a literal colour;
- a duration that is not an integer number of milliseconds, a value that is not a number, a colour that does not parse, an easing that is not a CSS easing function;
- a `color-signal-error` token: errors and refusals use `signal-hitl` (D-037);
- a token listed twice, or one whose name lacks its family's prefix (`color-`, `space-`, `radius-`, `border-` or `stroke-`, `shadow-`, `size-`, `duration-`, `ease-`, `opacity-` or `value-`), since the generated keys are the names without it (`opacity-quiet` is `tokens.value.quiet`), and two names that would become one key (`opacity-x` and `value-x`);
- a type style missing, a style naming an undefined family, or a family with no self-hosted `next/font` variable;
- a delay token written by hand instead of derived.

The required list is section 2's tokens and the twenty-three type styles of sections 2.2 and 2.9. `color-grid-dot` is not on it: the pinned design keeps no dot grid (section 7.1). `mono-badge` is the one style the generator also makes upper case, because the design system says so in prose rather than in a field.

There are no springs: the drawer is a CSS transition, and the camera and the stage spring of the graph build are gone with D-027.

### 2.9 Where the canvas's `tokens.json` and v18's page disagree

The canvas carries a copy of the graph build's design system (`ds/agent-giorgi/tokens.json`, copied 2026-11-30), not v18's values. **B-6 resolves every row**, by default in v18's favour because the boards were captured from v18's page, and records each choice in its pull request. The app uses only what is pinned.

| Token | `tokens.json` | v18 page |
|---|---|---|
| `color-text-faint` | `#5a626e` | `#7d8590` |
| the packet / ticket duration | one `duration-packet` 650 ms for every edge | 650 to 950 ms by wire kind |
| dim opacity | `opacity-dim` 0.22 | 0.38 quiet, 0.5 behind the drawer |
| heartbeat | 1400 ms every 6 to 8 s | 1700 ms every 3.4 s |
| `mono-badge` letter spacing | 0.06em | 0.08em |
| `display` | 28/32 | 20/26 |
| `signal-memory` | named so | renamed `signal-context` here |
| `signal-error` | its own token, same coral | absent; errors use `signal-hitl` (section 3.13) |
| `size-*`, `duration-pill`, `-eval-flash`, `-graph-shift`, `-stage-settle-cap`, the stage spring, `scale-active`, `packet-radius` | present | unused; B-6 removes them |

**How B-6 resolved them** (the pinned `tokens.json`, design system "Agent Giorgi v19"). Every row in v18's favour: `color-text-faint` `#7d8590`; the `ticket-*` durations by wire kind, no `duration-packet`; `opacity-quiet` 0.38 and `opacity-behind-drawer` 0.5, no `opacity-dim`; the heartbeat 1700 ms every 3400 ms; `mono-badge` 0.08em; `display` 20/26; `signal-context`; no `signal-error` (coral stays one signal, section 3.13; D-037); the graph-only tokens removed. The other "B-6 settles" points of this section: `duration-blink` is one value, 700 ms; `duration-dim` is 400 ms for every dimming; `duration-tip` stays its own token; the pulse's second bar waits `duration-pulse-offset` (160 ms); `radius-input` is 14 px on the phone drawer too; the ticket's 7 px radius maps to `radius-chip` and the tag's 5 px to `radius-badge`; the four large shadows are kept as tokens; v18's in-between spacing values (6, 10, 14, 18, 22, 28 px) stay layout values, not tokens; and the type sizes with no style get styles of their own (`body-answer`, `label-tool`, `chip`, `caption`, `think`, `card-title`, `card-text`, `figure`, `rule`, `input`, `mono-tool`, `mono-tag`, `mono-tag-mcp`, `mono-json`, `mono-ticket`), with `mono-uri` at v18's 500 13/16 and `mono-telemetry` at 11/15. Tablet and phone sizes are layout overrides of a style, named in each style's `usage`.

---

## 3. Components

One section per region of v18. Each region's root carries `data-region` (its name is spec 08 §4.2's) and, where it has states, `data-s`, set by the small client island that subscribes to one slice of the run store (ARCHITECTURE §5). **The state names and the events that produce them are spec 02's selectors'**; this section draws them. If spec 02 names a state differently, spec 02's name is used and this section is corrected in the same pull request. The server renders every region in its idle state, so the page is complete without JavaScript (rule 9).

A named element inside a region that has no accessible name carries one of spec 02 §2's `data-part` names (`card-line`, `gate-verdict`, `round`, `think`, `meter`, `run-meta`, `drawer-status`, …), so spec 08 can match it (spec 08 §5.1). Every card surface carries `shadow-inset-top`, `border-hairline` in `border-subtle`, and `bg-surface`. A card's live border is its signal colour mixed with `transparent` (60 %, active) or with `border-subtle` (30 %, done), as v18 does with `color-mix()` over tokens; the percentages are design values.

### 3.1 Top bar

`size-top-h`, one hairline below, 24 px side padding (16 px on a phone), honouring safe-area insets.

| Part | Look | Source |
|---|---|---|
| Brand (`button`) | squared-G mark (14 px) and `agent://giorgi-shubitidze` in mono 500 13/16; mark in `text-primary`, not amber (section 7). Activating it replays the boot | the URI from the config (rule 15) |
| Version tag (`a`, or `span` when untagged) | `mono-badge`, 1 px `border-subtle`, `radius-badge`, `text-muted`; the link's hover `text-primary` and `border-active`. On a phone, borderless with a 36 px hit area | `src/lib/version.ts` (D-035, D-048): the latest release tag (`v…`), a link to that tag's release titled from `config.ui.top.versionTitle`; or `untagged` (`config.ui.top.untagged`), a plain span, because there is no release to open |
| Who | sans 500 13/18, `text-muted`, ellipsis; hidden below 1024 px | config |
| Résumé link (`a`, `data-part="resume"`) | `mono-tool`, `text-muted`, hover `text-primary`, no underline; after the spacer, before the repository link. On a phone it sits on the second row right after the run state, and the REPLAY badge, pushed right by its own `margin-left: auto`, still ends that row; it has a 24 px target that starts where the brand's 40 px box ends and does not grow the row; the brand is painted above the second row, so a tap anywhere in its box replays the boot (the review of batch b-21, correctness 1). No board draws it (D-070) | `config.ui.top.resume`; the href is `/resume` (spec 05 §3) |
| Repository link | GitHub mark (15 px) and the repository name in mono 500 12/16, `text-muted`; the name hidden on a phone | config |
| Run state | `mono-badge` with a 6 px dot; see below; its word visually hidden below 380 px | run store |
| REPLAY badge | `mono-badge`, `text-faint`. **Visible at every width** (rule 4); v18 hides it on phones | spec 03 owns its words (`REPLAY · recorded <date>`) |

| Run state `data-s` | Look | Word (spec 02 owns them) |
|---|---|---|
| `idle` | `text-muted`, dot steady | ready |
| `busy` | `signal-agent`, dot blinks (`blink`) | working |
| `done` | `signal-eval`, dot steady | answered |
| `error` | `signal-hitl`, dot steady, error icon | error; answered with failed checks |

There are four values (spec 02 §7.6). Awaiting approval is `busy` with its own words, and a refusal is `done` with the word `refused`: the coral states of section 3.13 are on the gate and the `draft_contact` card, not on the top bar.

### 3.2 Context cards

Seven cards (`data-context`), in this order: `who`, `profile`, `question`, `rules`, `tools`, `format`, `limits`. A column head above them (`mono-badge`, `text-faint`: "Context · every turn"). Each card: padding 10/12 px, a title in sans 500 13/18 and a line (`data-part="card-line"`) in mono 400 11/15, `text-muted`. Accent `signal-context`.

| `data-s` | Look |
|---|---|
| `idle` | `border-subtle` |
| `active` | border `signal-context` at 60 % |
| `done` | border `signal-context` at 30 % of `border-subtle` |
| `quiet` | background `bg-surface` and border `border-subtle` at `opacity-quiet` alpha, the top highlight `shadow-inset-top-quiet`, every word `text-faint` (an MCP run, which has no context; section 4; D-060) |

Each card's line and status are spec 02 §7.5's: every number comes from `context-ready`, the last `step-start`, a `step-finish` or the config, and the profile card says `cached` only once a `step-finish` reported cached input tokens above 0. That word is `text-muted` like the rest of the line (v18 paints "cache hit" cyan; section 7).

On desktop the cards spread over the board's height; on tablet and phone they sit in a two-column grid under the agent (tablet) or under the tools (phone), the last card spanning both columns.

### 3.3 Ask box, chips and command chips

| Part | Look (v18) |
|---|---|
| Input | 60 px high (52 px below 1024 px), padding 0/20 (0/16 on a phone), `radius-input`, `bg-sunken`, `border-subtle`, 17 px (16 px below 1024 px); `maxlength` 300 |
| Input focused | border `border-active`, plus the focus ring (section 5) |
| Submit | 60 / 52 px high, padding 0/24, `radius-input`, `bg-elevated`, `border-active`, `mono-badge` "Ask" |
| Suggestion chip | 30 px high (28 at tablet, 36 on a phone), `radius-pill`, `border-subtle`, transparent, sans 500 12/16 (13 on a phone), `text-muted`; hover `text-primary` and `border-active`. At most three on a phone |
| Command chip | the same, in mono, with its description after it in `text-faint`, 6 px apart, as an inline block (hidden on a phone, where command chips are not capped at three) |
| Live-off hint | `caption` in `text-muted`, under the box and above the chips, shown after a question with live mode off until the box changes (spec 03 §3.2) |

Placeholder and the live-off message are spec 03's words (D-031). Typing `/` swaps the suggestion chips for the matching command chips; clearing it swaps them back. While a run plays the chips stay enabled and a click starts a new run.

### 3.4 The input gate

A 40 px bar (44 px on a phone) docked under the ask box: `radius-card`, padding 0/14, a 2 × 18 px post at each end, a label (v18: "Input guard"; spec 02 §1 names the group "Input gate") in `mono-badge` `text-muted`, the check list in mono 400 11/14 with a 6 × 6 px box (`radius` 2 px) before each name, and the verdict (`data-part="gate-verdict"`) in `mono-badge`. Each check is a `data-check` element with `data-pass` once `gate-result` names it. A container query hides the label below 520 px of its own width and the check list below 380 px, as v18 does.

**The check row never squeezes a chip** (D-072, #213). A chip is as wide as its mark and its label, as the boards draw it, and the chips sit 16 px apart (`space-4`), centred. Where the row is narrower than that, each gap narrows by its share of the difference, down to `space-2`; where the chips fit, nothing changes. The row knows how wide the chips are from the config: the labels are monospaced, so their width is their characters in `ch`, at whatever advance the platform gives a glyph (6.6 px unhinted, 7 px where Chromium hints on Linux). At 820, while a pass or an MCP run is shown, the row is 340 px and 346.8 px, and the chips need 341.6 px (macOS) or 356 px (Linux, hinted).

**Where the row fits, exactly** (the review of batch b-22, finding 2). The row fits wherever it is at least as wide as its chips plus three `space-2` gaps: 317.6 px unhinted, 332 px hinted on Linux. That holds at every board width in every state a board draws (1440 and 820; at 390 the checks leave the layout). Off the boards the gate is shorter at some widths, and there the gaps sit at `space-2` and the row clips at both ends, as the boards clip an overflowing row; nothing else gives way, because the design has no layout for it. Measured on a flagged production build, viewport 360 to 1440 px wide in 4 px steps, 900 px high, Playwright's Chromium; below 440 px the gate is under 380 px and the checks leave the layout:

| Verdict shown | Row clips at (macOS, unhinted) | Row clips at (Linux, hinted) |
|---|---|---|
| idle | 440–448 | 440–460 |
| pass (`running`, `answer`, `trace`) | 440–516, 580–596, 768–796, 860–876, 1024–1048, 1120–1144 | 440–528, 580–608, 768–808, 860–888, 1024–1064, 1120–1168 |
| pass, MCP run | 440–508, 580–588, 768–788, 860–868, 1024–1040, 1120–1132 | 440–524, 580–604, 768–804, 860–884, 1024–1056, 1120–1152 |
| refused · `length` | 440–540, 580–620, 768–820, 860–900, 1024–1076, 1120–1184 | 440–552, 580–632, 768–832, 860–912, 1024–1092, 1120–1212 |
| refused · `on-topic` | 440–552, 580–632, 768–832, 860–912, 1024–1092, 1120–1212 | 440–568, 580–648, 768–848, 860–928, 1024–1108, 1120–1236 |
| refused · `injection` | 440–560, 580–640, 768–840, 860–920, 1024–1096, 1120–1224 | 440–656, 768–936, 1024–1112, 1120–1252 |
| refused · `personal-data` | 440–668, 768–948, 1024–1272 | 440–680, 768–960, 1024–1300 |

Each range is a span of viewport widths where the gate itself is short. While a pass is shown, the row clips where the gate is under 491 px wide with its label hidden, or under 571 px once the label shows at 520 px (504 and 584 px hinted); the page's columns pass through those gate widths several times between 440 and 1440. A refusal's longer verdict needs a wider gate, so its ranges are longer, and 820 falls in them. Which layout replaces the clip is the owner's, #242. `tests/e2e/gate-row.spec.ts` holds the row inside its box at the board widths, and off them, at the ranges' edges and between them, holds that it clips only where the gaps are at `space-2`.

**Four checks, labelled by what they do** (D-030, rule 24): `length`, `injection`, `on topic`, `personal data`. v18 shows three; the fourth is added by B-6. A label never claims more than its check.

| Gate `data-s` | Posts | Verdict | Checks |
|---|---|---|---|
| `idle` | `text-faint` | `text-muted`; spec 02's idle word | boxes `border-active`, names `text-faint` |
| `listen` | `text-primary` | the character count, `text-muted` | unchanged |
| `active` | `signal-eval` | "screening" | boxes unchanged; nothing moves until the event |
| `pass` | `signal-eval` | "pass · 4 checks", `signal-eval` | each box filled `signal-eval`, name `text-muted` |
| `refuse` | `signal-hitl` | "refused · <check>", `signal-hitl`, error icon | passing boxes `signal-eval`; the failing box filled `signal-hitl` (no ✗, as the boards draw it; D-042), its name `text-primary` |
| `quiet` | frame at `opacity-quiet` alpha with `shadow-inset-top-quiet`, posts `text-faint` (D-060) | `text-faint` | boxes unchanged, names `text-faint` |

`listen` is UI state from the ask box (typing), not a run state, so it takes no signal colour (v18 paints it cyan; section 7). An MCP run has no gate (spec 01): the gate is `quiet` for its whole length, and v18's "checking the call / tool allowed" is not carried.

### 3.5 The agent card and the loop

Padding 20/22/18 (16/18/14 at tablet, 14/14/12 on a phone), gap 14.

| Part | Look |
|---|---|
| Core mark | the squared G, 14 px, `text-faint` at rest |
| Name | "Giorgi agent", `title` |
| Model badge | `mono-badge`, `text-faint`, from the config; hidden on a phone |
| Step counter (`data-part="round"`) | `mono-badge`, `text-muted`, right-aligned (spec 02 §7.2) |
| Loop | four steps — Plan, Call, Read, Answer — in a row of four (two by two on a phone), gap 8. Each: `radius-chip`, `bg-sunken`, `border-subtle`, padding 12 (9/10 at tablet, 8/10 on a phone), a name in `mono-badge` and a caption from the config (v18: "which tools?", "in parallel", "enough yet?", "cards + one line") in sans 400 12/16, `text-muted` |
| Text line (`data-part="think"`) | sans 400 13/18, `text-muted`, one line with ellipsis (wrapping on a phone), a caret `▍` in `signal-agent` that blinks while the agent is active. Before any run it shows the config's idle sentence (`config.ui.agent.idle`, spec 02 §1), as the v19 boards do; during a run it shows only text the model wrote in the current step (D-028), typed out at one character every `type-char` in a paced run and whole under reduced motion and in fixture states (D-053 item 4; its accessible text is the whole line at once); after a `run-error` it shows that event's message (section 4.1, D-043); otherwise it is empty, never a canned phrase |
| Meter (`data-part="meter"`) | `mono-badge`, `text-faint`: `N calls · <totalMs>` from `run-finish`; hidden on a phone. v18's "sample timings" is not carried |

The agent card has no `data-s` of its own (spec 02 §2); its core and caret follow the board's `data-run`:

| Board `data-run` | Core | Caret |
|---|---|---|
| `idle` | `text-faint` | hidden |
| `running` | `signal-agent`, blinking | blinking while the text line holds the step's text |
| `awaiting-approval` | `signal-hitl`, pulsing (section 3.13) | hidden |
| `finished` | `signal-eval` | hidden |
| `error` | `signal-hitl`, steady | hidden |

The card's border follows `data-run` too, as the boards draw it (D-042): the agent accent at 60 % while `running`, at 30 % over `border-subtle` when `finished`, and `border-subtle` otherwise, awaiting approval included.

| Loop step `data-s` | Look |
|---|---|
| `idle` | name `text-faint` |
| `active` | border `signal-agent`, background `signal-agent` 8 % over `bg-sunken`, name `signal-agent`, a 2 px bar sweeping along the bottom edge |
| `done` | name `text-muted` |

Which step is active is spec 02 §7.1's derived loop phase (D-028). An MCP run uses Call only; Plan, Read and Answer stay `idle` (rule 4: v18 animates all four for MCP). The counter shows `step N`, `N steps` or `mcp call`, in spec 02 §7.2's words.

### 3.6 The run timeline

A card (padding 12/14/10, minimum 132 px high; 250 px fixed below 1024 px) with a head — "Run timeline" in `mono-badge` and the meta line (`data-part="run-meta"`, `text-faint`) — the lanes, and an axis.

- **Lanes** are spec 02's `lanes(events)`: `gate`, `context` (not on an MCP run), `agent` (plan, read and compose segments), one lane per concurrent tool call, and an `events` row of ticks. A label column of 64 px in mono 400 10px, `text-faint`; a track per lane, `bg-sunken`, 4 px radius.
- **Rows are a fixed height in CSS**: 22 px with 8 px between (v18), and 16 px with 4 px in a compact variant at short heights. v18 computes the row height in script from the space left; the app does not, and the lanes scroll inside the card when there are more rows than fit. While they scroll they are a tab stop with the focus ring of section 5, so the keyboard scrolls them; where they fit they take no focus (spec 02 §8, D-061).
- **A segment** is placed by `left` and `width` in percent of the axis, set when its event arrives (not animated; only its colours change, over `duration-status` with `ease-standard`). `radius` 3 px, 3 px from the track's top and bottom, a 3 px minimum width, its text in mono 500 10px, clipped by CSS with an ellipsis. Its padding is 6 px a side, never more than half its width, so a short bar is exactly as wide as its duration (D-044; v19's padding widened any bar under 12 px). Closed: background the lane kind's `-dim`, text `text-primary`. Open (call sent, no result yet): background the full signal colour, text `bg-canvas`. Kinds: gate `signal-eval`, context `signal-context`, agent `signal-agent`, tool `signal-tool`, `draft_contact` and errors (`data-error`: closed by a `tool-error`, or with no result when the run ended) `signal-hitl`. Each segment's accessible name is its label, its measured duration and its offsets.
- **Ticks** are 2 × 50 % marks on the events row (a transparent track under a dashed `border-subtle` line), one per event at its `atMs`, the answer channel's included (D-044), in the kind's `-dim` (the latest, while open, in the full colour). The kind is v18's: `run-start` and `gate-result` eval, `context-ready` context, `tool-call` and `tool-result` tool, everything else agent; `tool-error`, `approval-request` and `run-error` hitl.
- **The axis** is measured run time (rule 3, D-028): 0, half and the end, in ms below a second and s above. While the run is live its end follows the shown time (`max(1500, t × 1.12)`), and once it is done it is the run's total with v18's 1000 ms floor (spec 02 §8). The shown time is the last released event's `atMs`, or, in a paced run, the **stage clock** between it and the next event (D-053 item 2, D-056): it moves linearly from one `atMs` to the next over the pacer's wait and never passes the next, so the now line, the axis, the open segments and the meta line move between events and never show a time no event has reached. There is no clock under reduced motion, in a fixture state or after the run; the timeline is then drawn at the last event's `atMs`. The now line is a 1 px `signal-agent` rule at the shown time, at 0.8 opacity while the run is live and hidden after it. Three grid lines at 25, 50 and 75 %, 1 px `border-subtle` at 0.6. Both span the tracks only.
- **Empty**: a centred sentence in sans 400 12/18, `text-faint`; the words are spec 02's.

### 3.7 Tool cards

Six buttons in this order: `get_about`, `get_skills`, `get_projects`, `get_roles`, `get_lab`, `draft_contact`, under a column head ("Tools · also over MCP"). Each: padding 10/12, the tool name in mono 500 12/16, an `MCP` tag (600 9/12 mono, `radius-badge`, `border-subtle`, `text-faint`) on the read tools MCP exposes, a 6 px status dot, a title in sans 500 14/18, a caption (`config.tools[n].caption`) in sans 400 12/16 `text-muted`, and a skeleton of two 7 px bars that replaces the caption while busy. Accent `signal-tool`; `draft_contact`'s accent is `signal-hitl`. Below 1024 px, and at heights under 820 px from 768 px wide, the captions are hidden from view but stay in each card's accessible name (spec 02 §3.1), and the skeletons are hidden; on a phone the cards form a two-column grid, 64 px minimum height, without the `MCP` tag.

| Tool `data-s` | Look |
|---|---|
| `idle` | dot `text-faint`; hover `border-active` |
| `quiet` | background `bg-surface`, border `border-subtle` and the `MCP` tag's hairline at `opacity-quiet` alpha, the top highlight `shadow-inset-top-quiet`; every word (name, title, caption, `MCP` tag) `text-faint`; the dot as at rest (a run is playing and has not called this tool; D-060). What tells it from `later` is `later`'s dashed border and its "after launch" caption: both keep their caption, but a quiet card's is the tool's own, and its frame is solid and recedes. During a run `later` keeps its full frame and its `text-muted` caption, so it reads brighter than the quiet cards; whether it should recede too is open (#179, finding 6) |
| `active` | border accent at 60 %, dot accent and blinking, skeleton shown and pulsing, a 1 px accent line scanning down the card |
| `done` | border accent at 30 %, dot accent, steady; the caption returns |
| `error` | border `signal-hitl`, dot `signal-hitl` steady, the event's message in place of the caption with the error icon |
| `awaiting` | `draft_contact` only: border and dot `signal-hitl`, the card pulsing (section 3.13) |
| `sending` | `draft_contact` only, after **Approve and send**: border `signal-hitl` at 60 %, dot blinking, "sending" |
| `denied` | `draft_contact` only: `border-active`, name and title `text-faint`, "denied" in place of the caption |
| `later` | `get_lab` (D-029): dashed `border-subtle`, name and title `text-faint`, "after launch"; `aria-disabled`, plays nothing, never changes state |

A card's contract — input, output and MCP exposure, from the registry — shows in a tooltip on hover **and on focus** (v18: mouse only): 250 px wide, padding 10/12, `radius-card`, `bg-elevated`, `border-active`, `shadow-popover` if pinned, a 34 px label column in 600 9/15 mono `text-faint` and values in 400 11/15 mono `text-primary`. It sits beside its card and never covers it; it is not shown on a phone. Activating a card plays that tool's recorded run (spec 03).

### 3.8 Wires and tickets

An SVG layer behind the three columns, drawn from the rendered boxes after hydration (D-027), `aria-hidden`, and absent on a phone. Under reduced motion the wires are drawn static: present, with no draw-in, no tickets and no heartbeat (ARCHITECTURE §5, §11). Wires (spec 02 §11.1): `ctx-<key>` (desktop only), `guard` (gate to agent), `tool-<tool>`, `answer` (timeline to the drawer's bar). A wire at rest: `stroke-wire`, `border-subtle`, no fill. A lit wire is a second path over it, `stroke-wire-lit` in the ticket's colour, with `pathLength="1"` and `stroke-dasharray: 1` so its fill is a `stroke-dashoffset` from 1 to 0 (from −1 to 0 for a returning ticket, so it fills from the tool's end) that runs with the ticket, on its duration, delay and `ease-packet`; after the ticket arrives it fades to `opacity-trail` over `trail-fade` with `ease-standard` and stays as the trail until the next `run-start` or a `run-error`, which fade every lit wire and trail out (section 4.1, D-055). `pathLength` keeps every length out of the animation, so no measured number reaches the keyframes. Each wire draws in after the boot by `stroke-dashoffset` 1 → 0 over `wire-draw`, one `wire-stagger` apart, `ease-standard` (spec 02 §11.1).

A ticket is an HTML label that travels a wire with the Web Animations API on `offset-path` (ARCHITECTURE §11), with a dot of `value-ticket-dot-r` moving with it: padding 4/9/5, `bg-elevated`, 1 px border in its colour, `shadow-ticket` if pinned. Line one in mono 600 11/14: a tag (`#n CALL`, `#n RESULT`) in its colour, then the tool or "question" or "answer". Line two in mono 400 10/13, `text-muted`: the call's input, the result's `summary`, or the question cut to 44 characters — every value a field of the event (rule 3). A returning ticket's background is its colour at 14 % over `bg-elevated`. Tickets in flight at once stack `value-ticket-lane` apart. The label sits 10 px above its dot (v18).

**The dot is its own element** (D-055). `offset-path` makes every ticket a stacking context, so a labelled ticket's dot is a second `offset-path` element (`data-dot`) on the same path with the same timing, in a layer under every label; a later ticket's dot never paints over an earlier ticket's label. The context dots and the heartbeat have no label and carry their dot inside. Each element of a ticket is one Web Animations API animation of `offset-distance` (and `opacity` 1 → 1 in the same keyframes: a ticket's resting opacity is 0, so it is not seen during its delay). **The heartbeat** is a 3 px dot at `opacity-heartbeat` with a lit segment 18 % of its wire long (`stroke-dasharray: 0.18 1`) moving with it, over `heartbeat` with `ease-packet`. `opacity-heartbeat` is one value, 0.35, in the pinned tokens; the table's 0.6 for the dot has no token of its own, so the dot takes 0.35 too.

| Ticket | Wire | Colour | Duration |
|---|---|---|---|
| question | `guard` | `signal-eval` | `ticket-short` |
| context | `ctx-<key>`, small dot, no label | `signal-context` | `ticket-short` |
| call | `tool-<tool>` | `signal-tool`; `signal-hitl` for `draft_contact` | `ticket-call` |
| result | `tool-<tool>`, reversed | as the call | `ticket-result` |
| answer | `answer` | `signal-agent` | `ticket-answer` |

### 3.9 Drawer and tabs

A full-width panel at the bottom of the board (16 px from each side, honouring safe areas), `bg-surface`, `border-subtle` without a bottom edge, top corners `radius-input`, `shadow-drawer` (`shadow-drawer-open` while open) if pinned. Its head is `size-bar-h` high: a `tablist` of four tabs — Answer, `Trace · N`, MCP, Colophon — the status line, and a 32 px toggle.

| Part | Look |
|---|---|
| Tab | 30 px high (40 on a phone), padding 0/12, `radius-chip`, `mono-badge`, `text-muted`; hover `text-primary`; selected `text-primary`, `bg-elevated`, `border-active` |
| Status line (`data-part="drawer-status"`) | `mono-badge`, `text-faint`, ellipsis, right-aligned; hidden on a phone. From `eval-result` and `run-finish` (spec 02 §7.6 owns the words); "grounded" appears only when the grounding check passed, in `signal-eval`; a failed verdict names the first failing check in `signal-hitl` |
| Toggle | 32 × 32 px, `radius-chip`, `border-subtle`, `text-muted`; turned 180° while open; hidden on a phone |
| Body | scrolls inside the drawer on desktop and tablet (on a phone the page scrolls); padding 20 / max(24 px, 4vw) / 28 (16/20/22 at tablet, 16 on a phone); content at most 1180 px wide, centred |

| Drawer `data-drawer` | Desktop and tablet |
|---|---|
| `closed` | only the bar shows: the drawer is translated down by its height less `size-bar-h` |
| `open` | its height fits the selected panel, at least 260 px and at most 64 % of the board (v18's numbers; spec 03 §5.1 measures it), and it is translated to 0; a change of content while open resizes it without animation. The board's three columns recede: their frames take `opacity-behind-drawer` as alpha and their words' painted fill `text-faint`, while a live signal's word, a timeline segment's word and an open timeline bar (its fill and its `bg-canvas` word) keep their colour (D-062); a click on the board outside the drawer closes it |

**Below 768 px the drawer is in the page flow** at the end of the column, full width and **always expanded** (spec 02 §13.24, spec 03 §5.1, v18): no open or close, no toggle, no close button, no focus trap, nothing inert, nothing dims. Its tabs still switch panels, and its body does not scroll on its own: the page scrolls. Which tab is selected, and on desktop and tablet whether the drawer is open, are UI state (rule 2).

### 3.10 The Answer tab and answer cards

| Part | Look |
|---|---|
| Kicker | `mono-badge`, `text-faint` |
| Title | `display` (section 2.2) |
| Line | `body` at v18's answer size, at most 72 characters wide; the model's text from `text-delta` |
| Cards | a grid of `minmax(260px, 1fr)` columns (220 px at tablet, one column on a phone), gap 12 (10 on a phone) |
| Sources | `mono-badge` "sources", then each cited id as a 500 10/12 mono tag, `border-subtle`, `text-muted` |
| Follow-ups | `mono-badge` "next", then suggestion chips (36 px on a phone) |
| Composing | the kicker "composing" and three skeleton cards, 120 px minimum, their bars pulsing |
| Welcome | the idle pane, server-rendered: kicker, title, line, three fact cards and "start" chips, all from the config and the content |

**An answer card** is `bg-elevated`, `border-subtle`, `radius-card`, padding 12/14, gap 6: a head row (`mono-badge`, `text-faint`) with its kind and the tool that produced it in mono 500 10/12 **`text-muted`** (v18 violet; section 7), a title in 600 15/20, text in 400 13/19 `text-muted`, and, by kind (spec 01 owns the kinds), figures (600 18/22 over a 500 10/12 mono label), tags (500 10/12 mono, `bg-sunken`), or a level list (13/18 sans, level in 500 10/18 mono `text-faint` — every level the same colour; v18's green "expert" is not carried). A `SAMPLE` tag (`mono-badge`, `radius-badge`, `text-muted` on `bg-sunken`) sits top right while the item is a sample (D-016).

**The contact draft card** (spec 03 owns its flow): the visitor's fields on `bg-sunken`, `radius-chip`, sans 400 13/20; two 32 px buttons, `radius-chip`, sans 500 13/18 — **Approve and send** bordered and lettered in `signal-eval` (disabled, `text-faint`, until the form is valid), **Deny** in `border-active` and `text-primary` (v18 has no Deny). States, with spec 03 §9.3's names: empty, invalid (field errors as visible text tied by `aria-describedby`), valid, sending (buttons disabled), sent (a confirmation line), not sent (an error line with the icon), denied (the draft kept). No state changes the card's size except the lines it adds below the buttons.

### 3.11 The Trace, MCP and Colophon tabs

- **Trace row**: a grid of 64 px / 110 px / 1fr (56 px / 1fr on a phone, the payload on its own line), padding 7/0, a hairline below, mono 400 11/16 with tabular figures: `atMs` and `ms` in `text-faint`, the event type in 600 `text-primary`, a payload summary in `text-muted`. A toggle of two tab-styled buttons (pressed: the selected tab's look) switches to **raw JSON**: mono 400 11/18 on `bg-sunken`, `radius-card`, padding 12/14, keys in `text-muted`, strings in `text-primary`, numbers in `text-muted` — no signal colours (v18 paints keys cyan and numbers amber; section 7). Raw events only; nothing is summed in the browser. Empty: one sentence, sans 400 14/21 `text-muted`.
- **MCP**: kicker, title and line as the Answer tab; the install snippet (mono 400 12/18 on `bg-sunken`, `radius-chip`, padding 10/12, wrapping on a phone) with a Copy button (v18 shows "Copied" for 1.4 s); a table of tools in mono 400 12/16, 140 px / 1fr / auto, the exposure word in `text-muted` for every row (v18 paints "exposed" green; section 7); a button that plays the recorded MCP run, and its JSON in the raw-JSON style. Exposure comes from the config (D-029).
- **Colophon**: kicker, title, line; rows of 120 px / 1fr (96 px on a phone) in mono 400 12/18, labels `text-faint`, values `text-primary`, from the config and `src/lib/version.ts`; the house rules as numbered cards (`minmax(300px, 1fr)`, `bg-sunken`, `radius-card`, padding 12/14, sans 400 14/21, the number in 600 10/12 mono `text-faint`); a signature line in mono 400 12/16 `text-muted` with the mark in `text-muted`. v18's "graph" row is reworded by U-12; the words are spec 03's.

### 3.12 The boot overlay

In the HTML but `hidden` (spec 02 §12), fixed over the whole viewport, `bg-canvas`, a centred column `min(520px, 100vw − 40px)` wide: the mark (16 px) and the URI in mono 500 14/18, the lines in mono 400 12/18 `text-muted` (190 px minimum), a 2 px progress bar on `border-subtle` filled in `text-primary`, and a skip hint in `mono-badge` `text-faint` ("Press any key to skip", or "Tap to skip" on a coarse pointer). Each line's dotted leader is `text-faint`; its value takes the signal colour of the board part its line names (D-054): `signal-agent` for `identity`, `model` and `limits`, `signal-context` for `content`, `signal-tool` for `tools` and `mcp /api/mcp`, `signal-eval` for `input gate`, and `text-primary` for `release`; the labels and the two lines of tool names stay `text-muted`. A value is a count or a name from the registry, the config or `version.ts`, never a claim such as `ok` or `signed`, and its colour previews the part that lights when the board assembles, never a result (spec 02 §12 owns the lines; U-11). The mark is `signal-agent` and blinks while the lines run; in the state route's held frame nothing moves, the mark included (spec 03 §9.2, D-048), and the colours are the same there and under reduced motion. The boot boards draw the values and the mark in `text-primary`; that is a typed waiver in `design/manifest.ts` until the canvas is re-pinned. The hint is "Tap to skip" under `(hover: none) and (pointer: coarse)`, as v18 has it.

It runs once per tab, never by itself under reduced motion (`/replay` then shows every line at once with no animation), and never without JavaScript: the overlay is `hidden` in the HTML and only spec 02 §12's inline head script shows it, so a page without JavaScript shows the board at once. Any key or click skips it.

### 3.13 Coral: one signal, three states

`signal-hitl` means **a human must look**: an approval is pending, the gate refused the question, or something failed. The states are told apart by three things, never by hue alone:

- **Motion.** Awaiting approval pulses (`status`, alternating, infinite): the `draft_contact` card by its frame, its border and background to 0.6 of their alpha and back, never its words, which stay at 4.5:1 at the trough, in front of the drawer and behind it; the agent's core, a mark with no words, by `opacity` 1 ↔ 0.6 (D-062; review of batch b-14, finding 3: an `opacity` on the card took its words to 3.91:1, and 3.4:1 behind the drawer). A refusal and an error are steady.
- **Words.** "awaiting approval", "refused · <check>", or the event's message.
- **An icon** beside the words: a hand for approval, a triangle for a refusal or an error, 12 px, in the token colour, `aria-hidden` (the words carry the meaning).

Error has no hue of its own (D-037): coral is one signal, and the words and the icon tell an error from an approval.

---

## 4. Choreography

One row per event of the union (spec 01; ARCHITECTURE §4), then the loop's phase changes, which spec 02 derives from several events, then the motion no event drives. **Order** numbers the steps of one event: `1a` and `1b` start together with `delay-none`; a later step carries the delay token of what it follows (section 2.7). The pacer releases the next event only when the current event's rows have finished (spec 02 §10), so rows never overlap and none is cut off.

Every animation here is a CSS transition, a CSS animation or a Web Animations API call, so spec 09's collector records it and the checks compare `duration`, `delay` and `easing` with `src/lib/motion/tokens.ts`. **There are no exceptions**: the stage spring and the camera left with D-027, and the tickets that v18 moves in `requestAnimationFrame` move with WAAPI.

**Reduced motion.** CSS transitions and animations are switched off by one rule under `@media (prefers-reduced-motion: reduce)` — `animation: none` and `transition: none`, not a zeroed duration, so no object is created at all (a zero-length CSS animation still creates one that runs and finishes). **That rule does not reach the Web Animations API**: the ticket and heartbeat code reads the media query itself and creates nothing. States change at once and the run ends in the same state with the same measured timings (ARCHITECTURE §11).

### 4.1 Per event

| Event | Order | Delay | Element | Property | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|---|
| `run-start` | 1a | none | top-bar state → `busy` | `color` | `status` | `standard` | set at once |
| | 1b | none | every tool card → `quiet`; on an MCP run, every context card and the gate too (spec 02 §7.4). **A run does not know in advance which tools it will call**, so all quiet and each returns when a call names it (v18 dims only the tools its script will use) | `background-color` and `border-color` → `opacity-quiet` alpha, `color` → `text-faint`, the card's and every word's, together (D-060) | `dim` | `standard` | set at once |
| | 1c | none | gate → `active` ("screening") | `color` | `status` | `standard` | set at once |
| | 1d | none | an open drawer closes; the Answer pane shows the composing skeleton | `transform` | `drawer` | `standard` | set at once |
| | 1e | — | a running heartbeat is cancelled (rule 8 of section 1); a heartbeat never starts while a run plays. Every ticket in flight is paused where it is and every lit wire and trail fades out (D-055) | `opacity` → 0 | `fast` | `exit` | never ran |
| `gate-result` pass | 1a | none | every check takes the event's `pass` together, never one by one on a timer (spec 02 §7.3); gate → `pass`: posts, verdict | box `background-color`, `border-color`; name and verdict `color` | `status` | `standard` | set at once |
| | 1b | none | the scan line sweeps the gate once, as choreography over a result already shown | `transform`, `opacity` of the line | `gate-scan` | `packet` | no scan |
| | 2a | after-gate-scan | the question ticket, gate → agent, and its lit wire | `offset-distance` 0 → 100 %, the lit wire's `stroke-dashoffset` 1 → 0 with it; then its `opacity` → `opacity-trail` over `trail-fade` | `ticket-short` | `packet` | no ticket; the static wire stays unlit |
| | 2b | after-gate-scan | the context cards → `active` (context is being assembled) | `border-color` | `status` | `standard` | set at once |
| `gate-result` refuse | 1a | none | every check set from the event; the failing one → fail; gate → `refuse` | as above | `status` | `standard` | set at once |
| | 1b | none | the scan line, once | as above | `gate-scan` | `packet` | no scan |
| | — | — | no ticket; `run-finish` follows with no steps (spec 01) | — | — | — | — |
| `context-ready` | 1 | none | one context ticket per card, card → agent, the nth after `n × stagger` (desktop only) | `offset-distance` | `ticket-short` | `packet` | no tickets |
| | 2 | after the last ticket | the context cards → `done`; their detail lines take the event's values | `border-color` | `status` | `standard` | set at once |
| `step-start` | 1a | none | the agent's core blinks and the caret shows beside the step's text (D-042) | `color`; `opacity` (blink) | `status`; `blink`, infinite | `standard`; `blink` | colour only, no blink |
| | 1b | none | the step counter and the limits card's detail take the step number; the limits card → `active` | text; `border-color` | `status` | `standard` | set at once |
| `tool-call` | 1 | none | a call ticket, agent → tool, with its lit wire | `offset-distance` | `ticket-call` | `packet` | no ticket |
| | 1b | none | a new open segment on its lane | none: placed at once | — | — | the same |
| | 2a | after-ticket-call | the card un-quiets: its frame's background and every word fade back together; its border is 2b's | `background-color`, `color` (the card's and every word's) back to the state's own | `dim` | `standard` | set at once |
| | 2b | after-ticket-call | the card → `active`: border, dot blinking, skeleton pulsing, scan line | `border-color`, `background-color`; `opacity`; `transform` of the line | `status`; `blink`, `pulse`, `tool-scan`, infinite | `standard`; `blink`, `pulse`, `linear` | colour only, nothing loops |
| `tool-result` | 1a | none | the card → `done`; loops stop | `border-color`, `background-color` | `status` | `standard` | set at once |
| | 1b | none | a result ticket, tool → agent | `offset-distance` 100 → 0 % | `ticket-result` | `packet` | no ticket |
| | 1c | none | the segment closes at `durationMs` and takes its `-dim` colour | `background-color` | `status` | `standard` | set at once |
| `tool-error` | 1a | none | the card → `error`; loops stop; the message and icon replace the caption | `border-color`, `background-color`; `opacity` 0 → 1 of the message | `status`; `fast` | `standard` | set at once |
| | 1b | none | the segment closes at `durationMs` in `signal-hitl-dim` | `background-color` | `status` | `standard` | set at once |
| | — | — | no ticket returns | — | — | — | — |
| `step-finish` | — | — | no motion of its own; it may change the loop phase (section 4.2) | — | — | — | — |
| `approval-request` | 1a | none | `draft_contact` → `awaiting`, its frame pulsing (section 3.13); the top bar's words become "awaiting approval" | `border-color`, `color`; the card's `border-color` and `background-color` to 0.6 of their alpha and back, the core's `opacity` 1 ↔ 0.6 | `status`; `status`, alternate, infinite | `standard` | colour only, **`animation: none`** |
| | — | — | the draft card shows at `run-finish`, which opens the drawer (spec 03 §8.2) | — | — | — | — |
| `approval-response` | 1 | none | the pulse ends; the card → `sending` (approved) or `denied` | `border-color`, `color` | `status` | `standard` | set at once |
| | 2 | after-status | approved: a call ticket, agent → `draft_contact`, in `signal-hitl`, with its lit wire (spec 02 §11.2, D-055) | `offset-distance`; the lit wire's `stroke-dashoffset` 1 → 0 with it | `ticket-call` | `packet` | no ticket |
| `text-delta` | 1 | none | **nothing in the run regions** (rule 2). The answer line receives the text and the agent's text line shows the current step's text; in a paced run both are typed out, one character per `type-char` (a code point, so an emoji never shows half of its surrogate pair), continuing as the text extends, their accessible text whole at once (D-053 item 4). The answer line lays out its whole text from the first character, the untyped rest unseen (`visibility: hidden`), so the open drawer keeps its height while the line types (D-078) | text | `type-char` per character | — | the whole text at once |
| `block` (the first) | 1 | none | the answer ticket, timeline → drawer | `offset-distance` | `ticket-answer` | `packet` | no ticket |
| | 2 | after-ticket-answer | the ticket lands on the closed drawer; the skeleton goes. The drawer stays closed until the run ends, which opens it (`run-finish`, spec 03 §5.1, D-078), so it is never over the ticket | — | — | — | set at once |
| | 3 | after-ticket-answer | the card lands, once (WAAPI as it mounts; showing the pane again lands nothing, D-046) | `opacity` 0 → 1, `transform: translateY(6px)` → none | `card-land` | `standard` | set at once |
| `block` (a later one) | 1 | none | the card lands as it mounts, or one `stagger` after the previous card landed if that is later; cards mounted together land `n × stagger` apart (D-046) | as above | `card-land` | `standard` | set at once |
| `eval-result` | 1 | none | the status line takes the verdict (spec 03 owns the words) | `color` | `status` | `standard` | set at once |
| `run-finish` | 1a | none | the agent's loops stop (`data-run` becomes `finished`, `awaiting-approval` or `error`); the counter shows the step count; the meter the totals | `color` | `status` | `standard` | set at once |
| | 1b | none | top-bar state → `done`, `busy` (awaiting approval) or `error` | `color` | `status` | `standard` | set at once |
| | 1c | none | a `quiet` card stays quiet: the run never called it (spec 02 §7.4; D-042) | — | — | — | — |
| | 1d | none | context cards and limits → `done`; the axis takes its final end | `border-color` | `status` | `standard` | set at once |
| | 2 | after-status | the drawer opens on Answer if it is still closed (an MCP run on MCP); with an approval pending, focus moves to the draft's first empty or invalid field, or to **Approve and send** on the live path (spec 03 §8.2) | `transform` | `drawer` | `standard` | set at once |
| `run-error` | 1a | none | `data-run` → `error`; the core turns steady coral; loops stop; the message in the text line and the live region | `color` | `status` | `standard` | set at once |
| | 1b | none | top-bar state → `error`; open segments close in `signal-hitl-dim`; quiet cards stay quiet (D-042) | `color`, `background-color` | `status` | `standard` | set at once |
| | 1c | none | every ticket in flight is paused where it is and fades, and every lit wire and trail fades out, as on `run-start` (D-055, spec 02 §11.2): no signal colour outlives the run | `opacity` → 0 | `fast` | `exit` | none were in flight or lit |

The contact run's order is spec 03's (draft, then approve, D-018): `tool-call` on `draft_contact`, `approval-request`, the answer, `eval-result`, `run-finish` with the run `awaiting-approval`, then — after the human — `approval-response`, and `tool-result` or `tool-error` with the duration the browser measured, after which the top bar moves to `done` or `error` over `status`. These rows do not change; only their order does. **Deny** ends the run `finished` with the card `denied`, never awaiting approval (spec 02 §6).

**The drawer never drops these.** A row of this table that lands while the drawer opens or closes runs on its own token from its own frame. The board's recede (section 4.3, drawer 1b) changes each colour that has a transition once, in the same frame, so the two compose; it never shortens or skips a status's transition, and the approval pulse keeps its period (D-062; review of batch b-14, finding 2).

### 4.2 The loop's phase changes

The loop phase is derived (spec 02; D-028): Plan from step 1's `step-start` to its first `tool-call`; Call from a `tool-call` to its result; Read from a `step-finish` with reason tool calls to the next `step-start`; Answer from the last step to `run-finish`. On every change:

| Order | Delay | Element | Property | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|
| 1a | none | the step leaving → `done`; its sweep stops | `color`, `border-color`, `background-color` | `status` | `standard` | set at once |
| 1b | none | the step entering → `active`; its sweep starts | the same; `transform` of the bar | `status`; `sweep`, infinite | `standard` | colour only, no sweep |

On an MCP run only Call ever becomes active.

### 4.3 Motion no event drives

| Piece | Order | Delay | Element | Property | Duration | Easing | Reduced motion |
|---|---|---|---|---|---|---|---|
| Boot | 1 | `boot-lead` | each line, the nth after `n × boot-line` | `opacity` 0 → 1 | `fast` | `standard` | **never runs** |
| | 1b | after `boot-result` | the line's result word | `opacity` 0 → 1 | `fast` | `standard` | never runs |
| | 1c | with each line | the progress bar | `transform: scaleX()` (v18 animates `width`; section 7) | `boot-bar` | `standard` | never runs |
| | 2 | `boot-hold` after the last line, or at once on skip | the overlay leaves | `opacity` → 0 | `boot-fade` | `standard` | never runs |
| Assemble | 1 | with the boot's fade | each assembling element, the nth after `n × assemble-stagger`: from `translateY(10px)`, or `translateX(∓16px)` for the side columns | `opacity` 0 → 1, `transform` → none | `assemble` | `standard` | never runs |
| | — | — | **only after a boot**: spec 02 §12's inline script holds the board at its start state while the overlay covers it, so the server's HTML is always visible and a page without JavaScript never starts at `opacity: 0` | — | — | — | — |
| Wires draw in | 1 | after the last assemble step | each wire, the nth after `n × wire-stagger` (`pathLength="1"`, as v18 and spec 02 §11.1) | `stroke-dashoffset` 1 → 0 | `wire-draw` | `standard` | drawn static, no draw-in |
| Heartbeat | 1 | every `heartbeat-interval` while idle | a ghost ticket along a random context wire, at `opacity-heartbeat` | `offset-distance` | `heartbeat` | `packet` | **never starts**; nor on tablet or phone, nor while the tab is hidden |
| Drawer (desktop and tablet) | 1a | none | the drawer opens or closes | `transform: translateY()` (v18 animates `height`; section 7) | `drawer` | `standard` | set at once |
| | 1b | none | the board's columns recede or return (D-062): a colour inside with no transition of its own follows it; one with a transition runs it once, from this frame, on its own token; the words recede by their fill; an open timeline bar does not recede | `--behind` 0 → 1 or 1 → 0 on the three columns | `dim` | `standard` | set at once |
| | 1c | none | the toggle turns | `transform: rotate()` | `status` | `standard` | set at once |
| Tabs | 1 | none | the selected tab's colours; the panel swaps at once | `color`, `background-color`, `border-color` | `fast` | `standard` | set at once |
| Hover, press, focus | 1 | none | chips, buttons, links, tabs, idle cards | `color`, `border-color`, `background-color`; the focus ring's `outline-color` | `fast` | `standard` | set at once |
| Tooltip | 1 | none | the tool contract | `opacity` | `tip` | `standard` | set at once |
| Phone follow | — | — | the page scrolls to the working card, then to the drawer (`scrollIntoView`, `behavior: 'smooth'`, `'auto'` under reduced motion — spelled `behavior`) | not an `Animation`: **unchecked** by the collector | — | — | instant |

No transition names `all`; every one names its properties.

### 4.4 By width

The same events and tokens at every width. What changes: **below 1024 px** there are no context wires and no heartbeat; **below 768 px** there are no wires, tickets or tooltips at all (a step that waits for a ticket waits `delay-none`, and the pacer waits `hold`), the drawer is always expanded in the page flow and never moves (the `drawer` rows do nothing), and the page follows the run by scrolling.

### 4.5 Replay and live are the same

No row depends on whether the run is replayed or live. The only element that knows is the REPLAY badge (rule 4). A trace replayed through the pacer produces exactly these animations, which is what makes the interaction checks possible without a model.

---

## 5. Keyboard and focus

ARCHITECTURE §12 is the source; this section adds the look.

- **Focus ring:** `outline: 2px solid var(--color-focus-ring)`, `outline-offset: 2px`, on `:focus-visible`, the same on every focusable element, changing no box.
- **Tab order follows the DOM:** brand, version tag, repository link; the ask input, submit and chips; the run timeline's lanes, only while they scroll (at 820 and 390 on the running, answer and trace boards; spec 02 §8, D-061); the tool cards (the `later` card is `aria-disabled` and stays in order so its tooltip can be read); the drawer's selected tab, the toggle, then the panel's controls — on desktop and tablet only while the drawer is open, because the closed drawer's panels are hidden (spec 03 §5.1, D-041).
- **`/`** outside a text field focuses the ask box **and the slash is typed into it**, so the command chips appear (v18 swallows it).
- **`Esc`** leaves the ask box; with focus elsewhere it closes the drawer on desktop and tablet (on a phone there is nothing to close) — **except while an approval is pending, when it neither closes nor denies** (R14). **Deny** is the way out.
- **When an approval is pending**, focus moves to the draft's first empty or invalid field, or to **Approve and send** when the draft arrives valid (spec 03 §8.2).
- **The drawer never traps focus** at any width, and nothing outside it is made inert (spec 03 §5.1). Closed, its own panels are hidden, which takes their controls out of the tab order.
- **The drawer's tabs** are a `tablist` with `aria-controls` and panels: left and right arrows move, `Home` and `End` jump, and only the selected tab is in tab order. The Trace tab's Events / Raw JSON switch is two buttons with `aria-pressed`.
- **A tool card** is a `button`: `Enter` or `Space` plays its recorded run, and focus shows its contract tooltip.
- **The run timeline's lanes**, while they scroll, scroll by `ArrowUp`, `ArrowDown`, `Home` and `End`, as any focused scroll container does; they are named by the meta line and have no other control.
- **The boot** is skipped by any key or click and never takes focus.
- **Touch targets** are at least 24 × 24 px; v18 makes the phone's chips 36 px, tabs 40 px and the ask input 52 px, and gives the version tag and repository link 36 px hit areas.

## 6. Attributes, names and the one live region

The attributes a test may read are spec 02's list. This spec's components carry `data-region` on each region root, `data-s` where a region has states, `data-drawer` on the drawer, `data-context`, `data-tool`, `data-step`, `data-check`, `data-lane` and `data-seg` on their elements, and `data-part` on the unnamed elements named in section 3. Regions are landmarks or labelled sections; their roles and labels are spec 02 §1's (the gate is a `group` labelled "Input gate").

**There is exactly one `aria-live="polite"` region** (ARCHITECTURE §12), visually hidden, announcing what spec 03 §7.2 lists: a run's start, phase changes, the finished run's status line and an approval request. v18 has three more and the app has none of them: the gate is not `role="status"`, the Answer pane is not `aria-live`, and the boot overlay is not `role="status"` (it is `aria-hidden`; it is decoration over a page that is already complete). The Trace tab is the accessible run log; the timeline's segments carry accessible names, and the wires and tickets are `aria-hidden`.

---

## 7. Rulings for B-6: where v18 breaks rules 7 and 8

v18 is the look; it is not allowed to break the rules. B-6 corrects the pinned design system and the boards as below before pinning, and the app builds the corrected version. The rule-3 and rule-4 corrections (invented values, canned text, the REPLAY badge on phones, the MCP run's phases, contact without Deny) are spec 02's and spec 03's rulings; this section covers colour, shadow and motion.

### 7.1 Rule 7 — colour

| v18 | Ruling |
|---|---|
| The squared-G mark in `signal-agent` everywhere (top bar, boot, colophon signature, favicon), and the brand's hover in amber | The mark is `text-primary` (`text-muted` in the signature); the brand's hover is `text-primary`. Amber appears on the mark only as the agent core while the agent is active (section 3.5), and in the boot overlay, where the owner brought it back (D-054, section 3.12). The favicon follows; the owner can ask to keep an amber favicon as identity, by a decision |
| Skill level "expert" in green; the skill-match card's gaps in amber | Levels are all `text-faint`; the gap list is not carried (spec 02) |
| Boot result words in green, "armed" and "listening" in amber | The words are true and never a verdict (spec 02). Their values take the signal of the board part each line names, `release` `text-primary` (D-054, section 3.12): the boot overlay is rule 7's one exception, a preview of the board coming up, and no colour stands for a result |
| JSON keys in cyan, numbers in amber | `text-muted` keys and numbers, `text-primary` strings |
| "cache hit" in cyan | plain `text-muted`, and only when the provider reported cached tokens |
| Card tool ids in violet | `text-muted` |
| MCP "exposed" in green | `text-muted` |
| The gate's `listen` state in cyan | `text-primary` posts and `text-muted` count: typing is UI state, not the run |
| `signal-hitl-dim` as a `color-mix()` | a literal token |
| A `radial-gradient` dot grid on the board | **removed**. If the owner wants it kept, it is an inline SVG `<pattern>` filled with `var(--color-grid-dot)`, server-rendered and `aria-hidden`, which needs no gradient and no carve-out in rule 7's script (spec 00 §4.2 has none) |
| Four large black drop shadows (drawer closed and open, tooltip, ticket) | **The design system decides.** If kept, each is a `shadow-*` token, black only, never animated, and components reference the token; if dropped, elevation is `bg-elevated` with `border-active`. Rule 7 forbids glow; a neutral elevation shadow from a token passes the script because only `tokens.css` may hold a blur above 2 px |

### 7.2 Rule 8 and section 1 rule 2 — motion

| v18 | Ruling |
|---|---|
| Tickets moved by `requestAnimationFrame` on a hand-written ease, 650 to 950 ms by call site | WAAPI on `offset-path`, the `ticket-*` tokens and `ease-packet` (section 3.8) |
| The lit wire's fill and the wires' draw-in set `stroke-dashoffset` per frame, in pixels measured from the path | Kept as a technique (section 1 rule 2 allows `stroke-dashoffset`), but as CSS or WAAPI animations on `pathLength="1"` with the ticket's or `wire-draw`'s token, never per frame and never in measured pixels (section 3.8) |
| The drawer's `height` transitions | Fixed content height, moved by `transform` (section 3.9) |
| The boot bar's `width` transitions | `transform: scaleX()` from the left |
| The timeline redrawn every frame, its open bars and axis growing with the wall clock, a "now" line | Redrawn when an event arrives, on recorded `atMs`, and between two events on the stage clock (D-053, D-056): a frame loop in `src/lib/replay/stage-store.ts` moves the shown time from one `atMs` toward the next over the pacer's wait, never past it; it animates no property, and the timeline's positions are still percentages of the axis set by React. No clock under reduced motion, in a fixture state or after the run (rule 3 as D-053 words it) |
| The gate scan's duration as a fallback literal (`var(--scan, 900ms)`); waits of 450 to 1200 ms hard-coded between steps | `duration-gate-scan`; the waits are not carried — a replay's timing is its recorded gaps plus the pacer |
| The canvas `tokens.json` disagrees with the page (section 2.9) | B-6 resolves each row and pins one set |
| Reduced motion by one CSS rule | Kept, plus the ticket and heartbeat code checking the media query itself, because the CSS rule does not stop WAAPI (section 4) |

---

## How this is verified

Levels are spec 09's. Design board checks at the pull request level are the boards whose regions the pull request builds or touches (spec 08 §5.5).

| Claim | Check | Level |
|---|---|---|
| No component holds a raw colour, duration or easing; no gradient; no large shadow outside the tokens | `check:rules` rows 7 and 8 (spec 00 §4.2) | PR |
| The generated tokens equal the pinned design system, delays included | `pnpm design:tokens --check` | commit, PR |
| Every signal colour has a literal `-dim`, every named token exists, delays are derived | the generator refuses otherwise (section 2.8) | commit |
| Every row of section 4 runs with its token's duration, delay and easing, and nothing else animates in the region | spec 09 check 2, the collector installed before the action; a row with nothing collected fails | PR (touched boards), milestone |
| Only allowed properties animate; no SMIL; no `requestAnimationFrame` in components | spec 09 check 2; `check:rules` row 8 | PR |
| Reduced motion ends in the same state with nothing animated, tickets included | spec 09 check 3 | PR |
| A status never changes a size | the card boxes read on the `running` and `answer` boards and on `/e2e/states` are equal across states | PR |
| Each region's states look as drawn | spec 08 §5.1 against the boards and `/e2e/states` | PR (touched), milestone |
| The keyboard rules of section 5 hold | `tests/e2e/keyboard.spec.ts`: `/` types into the box, chip to run, tabs by arrows, approval focus, `Esc` refused while pending, **Deny**; the timeline's lanes as a tab stop where they scroll, in `tests/e2e/timeline.spec.ts` (D-061) | PR |
| One live region; no other `aria-live` or `role="status"` | a unit test over the server-rendered page, and axe per board state (spec 08 §5.4) | PR |
| Section 7's corrections were made before pinning | B-6's pull request lists each row and the boards show it; the owner looks at the corrected boards (roadmap B-6) | once, at B-6 |
| Whether the motion reads well | the owner, from the milestone clips (spec 09 check 4) | milestone |
