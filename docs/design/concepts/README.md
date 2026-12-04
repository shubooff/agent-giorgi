# Design concepts

`agent-v19.html` is the current direction: `agent-v18.html` (D-027) with the corrections that spec 02 §13 and spec 07 §7 rule, made by B-6 (#99). The design boards of spec 08 were captured from v19, and the app builds v19. Both prototypes are single HTML files that open in a browser with no build and no network beyond the Geist fonts.

`agent-v18.html` stays as it was: earlier designs are never overwritten. The versions before it — the 3D concepts, the blueprints and agent-v6 to agent-v17 — were removed from the tree by D-033. They are in the git history before the commit that applied D-033 (for example at `2d833b8`, "Add the design concepts, with agent-v18 as the current direction").

Both are prototypes, not specifications. The specs say what the app does; where a prototype and a spec disagree, the spec wins and the owner decides (spec 08 §1).

## What v18 settles, and v19 keeps

- **Layout.** Seven context cards on the left (who, profile, this question, rules, tools, format, limits). In the centre the ask box, the input gate and the agent loop (Plan, Call, Read, Answer) with its step counter. Tools on the right: `get_about`, `get_skills`, `get_projects`, `get_roles`, `get_lab` (after launch) and `draft_contact`. A full-width drawer at the bottom with the Answer, Trace, MCP and Colophon tabs.
- **Run timeline.** Lanes for the gate, context, agent and each tool call, drawn from the run's events on one clock.
- **Breakpoints.** Desktop from 1024 px, tablet 768 to 1023 px, phone below 768 px.
- **Limits shown on screen** come from the spec: one prompt of at most 300 characters with no history, four steps, 1,200 output tokens.
- **Personal touches.** The squared-G mark in the agent core and the favicon, a boot sequence, slash commands (`/whoami`, `/stack`, `/rules`, `/replay`, `/help`), the Colophon tab, and a version tag with a link to the repository's releases.
- **The look and the motion values** that spec 07 §2 takes as tokens.

## What v19 corrects

Each line names the ruling it applies. Layout, content placeholders and behaviour are otherwise v18's.

**Nothing invented (rule 3, spec 02 §13).**

- The page replays recorded traces of the event union (spec 01 §1.5), each event with its own `atMs`, and derives every card, counter, line and timeline bar from those events. v18 drove the board with timers and canned strings (§13.21).
- No skill-match card and no "gap" in the fit answer (§13.1); the answer's heading is the prompt and its line the run's recorded text (§13.2, spec 03 §6).
- The think line shows only the current step's recorded text, and the config's idle sentence before a run (§13.4). No "round" words: the counter says `step N`, `N steps` or `mcp call`.
- No "sample timings": the meter is `N calls · <totalMs>` from `run-finish`, the timeline's meta `running · <nowMs>` or `N calls · <totalMs>`, and the axis is measured run time, never the wall clock (§13.10, spec 02 §8).
- "cache hit" only from a `step-finish`'s cached input tokens, with the count; the idle profile line says nothing about a cache (§13.8).
- The status line says `verified · N sources · N calls` from `eval-result`; "grounded" is not claimed (§13.5).
- Boot lines are counts and names from the config (identity, content, tools, input gate, mcp, model, limits, release), never `ok`, `armed`, `listening`, `ready`, `signed` or `tagged` (§13.6).
- Tool cards go quiet at `run-start` and return on their first call; nothing is dimmed from knowledge of the run (§13.9).
- An MCP run shows Call only, the gate `not used · mcp` and the context cards quiet (§13.12). The MCP tab shows the recorded request and response.
- A free question with live mode off runs nothing and says so (§13.20, D-031).

**Visible at every width (rule 4).**

- The REPLAY badge shows on phones (§13.11), with spec 03 §2's words (`REPLAY · fixture fit-run` in a `#state=` fixture). On a phone the top bar wraps to two rows to make room: the run state and the badge sit on the second.

**Colour (rule 7, spec 07 §7.1).**

- The squared-G mark is `text-primary` (`text-muted` in the colophon signature), the brand's hover too, and the favicon follows. Amber is only the agent core while it works.
- Skill levels are all `text-faint` (no green "expert"); boot values are `text-primary`; JSON keys and numbers `text-muted`; card tool ids `text-muted`; MCP "exposed" `text-muted`; the gate's typing state has `text-primary` posts and a `text-muted` count.
- `signal-hitl-dim` is a literal (`#672432`); `signal-memory` is renamed `signal-context`.
- No dot grid (it was a `radial-gradient`).
- A quiet card dims its frame, not its words: its background and border take `opacity-quiet` as alpha and its text goes to `color-text-faint`. v18 dimmed the whole card by `opacity`, which left its title at 3.3:1 and its lines at 1.9:1 (D-060, #176).
- The board behind the open drawer (768 px and wider) recedes the same way: its columns stay opaque, every ground, border, hairline and signal fill in them takes `opacity-behind-drawer` as alpha, and its words go to `color-text-faint`, except a live signal's word and a timeline segment's, which keep their colour. One registered number, `--behind`, runs from 0 to 1 over `duration-dim` on the columns and weights every one of those colours. v18 dimmed the columns by `opacity`, which took every word in them to 2.07–2.60:1 (D-062, #180).
- The four large shadows are kept as tokens (`shadow-drawer`, `shadow-drawer-open`, `shadow-popover`, `shadow-ticket`), black only, never animated; the drawer's two switch with `data-open`.
- Every colour, radius, shadow and duration in the stylesheet is a token of the v19 design system; v18's 7 px ticket and 5 px tag radii map to `radius-chip` and `radius-badge`, its 16 px phone drawer corners to `radius-input`, its five blink durations to one `duration-blink` (700 ms).

**Motion (rule 8, spec 07 §7.2).**

- The drawer keeps its open height and moves by `transform`, not `height`; the boot bar by `transform: scaleX()`, not `width`.
- The gate's checks light together from `gate-result`; the scan is choreography after it, on `duration-gate-scan` (§13.3).
- Timeline rows are a fixed height in CSS (22/8 px, 16/4 px at short heights), not computed in script.
- Not corrected in the prototype: tickets and the wires' draw-in still move on `requestAnimationFrame` in measured pixels. The app uses the Web Animations API on `offset-path` and `pathLength="1"` (spec 07 §3.8); the static boards are not affected.

**Interaction and accessibility.**

- Contact: the draft card is the visitor's form (name, email, message) with **Approve and send** (disabled until valid) and **Deny**; Deny ends the run `not sent` with the text kept, and Approve meets the mock that sends nothing (§13.16, spec 03 §8). `Esc` does nothing while an approval is pending.
- The drawer's tabs are a `tablist` with panels, `aria-controls`, a roving `tabindex`, arrow keys and Home/End; the Trace tab's Events / Raw JSON switch is two buttons with `aria-pressed` (§13.17).
- The tool contract shows on focus as well as hover (§13.18); `/` focuses the ask box and the slash arrives in it (§13.19); the ask box has the focus ring.
- One `aria-live` region; the gate is a `group` labelled "Input gate", not `role="status"`; the boot overlay is `aria-hidden`.
- The gate lists four checks, `length` included (§13.23, D-030).
- The board is visible without script; only the boot hides it while it plays (§13.22).
- `get_lab` is `aria-disabled` and plays nothing (D-029).

## States

Both prototypes open straight into a state through the hash: `#state=boot`, `idle`, `welcome`, `running`, `answer`, `trace`, `mcp` and `colophon`. The app uses the same eight names for its test-only route, `/?state=<name>` (D-032). In v19 each state is spec 03 §9.2's preset: `running` is `fit-run` paused at the third `tool-call` of step 1, `answer` and `trace` are `fit-run` at its last event, `mcp` is `mcp-run` at its last event. The design boards are these states at 1440, 820 and 390 px wide (spec 08 §1).

## Not settled

- **The content** is placeholder and will be rewritten (W-6).
- **The version tag** reads `v1` from a constant; the app sets it from the latest git tag at build time (D-035).
- **The owner has not yet looked at the corrected boards**; B-6 counts as done when they have.
