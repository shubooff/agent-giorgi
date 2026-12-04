## What this is for

The interface of `agent://giorgi-shubitidze`, version 19 of the design: one page that is the agent's anatomy. Seven context cards on the left, the ask box, the input gate, the agent loop (Plan, Call, Read, Answer) and the run timeline in the centre, six tool cards on the right, and a full-width drawer with the Answer, Trace, MCP and Colophon tabs. It reads like an instrument panel, not a marketing page.

This system holds the tokens of the agent-v19 prototype: v18's page values with the corrections the project's specs rule (spec 07 §7, spec 02 §13). It replaces the graph build's system (`Agent Giorgi`, version `1795879576-fe3b`), which stays as it was.

## Three rules before any other

1. **Colour is signal.** The interface is graphite. A signal colour appears only under a state the run is in. A content level, a JSON key, a tool id, the brand mark and the visitor's typing are not states, so none of them is coloured.
2. **Nothing on screen is invented.** Every number is a field of an event. A value that was not measured is left out, never shown as a placeholder. The boot states counts and names, never `ok`, `ready` or `armed`.
3. **A state never changes a size.** States change colour and opacity. Only `transform`, `opacity`, colours, `stroke-dashoffset` and `offset-distance` animate, and `--behind`, the one registered number that weights the colours of the board behind the open drawer.

## Colour

- Dark only. No light theme.
- Ground: `color-bg-canvas` for the page, `color-bg-surface` for cards and the drawer, `color-bg-elevated` for answer cards, the selected tab, tooltips and tickets, `color-bg-sunken` for inputs, loop steps, tracks, code and JSON.
- Text: `color-text-primary`, `color-text-muted` for secondary text, `color-text-faint` for labels. Faint is `#7d8590`, raised by v18 from `#5a626e` so labels are readable: 4.62:1 on `color-bg-elevated`, 4.98:1 on surface, 5.17:1 on sunken, 5.31:1 on canvas. It is the floor for text: a quiet card dims its frame, not its words, and so does the board behind the open drawer (its words turn faint; a live signal's word and a timeline segment's keep their colour, and an open timeline bar keeps its fill).
- Borders are `border-hairline` in `color-border-subtle`; hover and focus use `color-border-active`. A hover never overrides a live status.
- Signals, one per part of the run: amber `color-signal-agent`, cyan `color-signal-context`, violet `color-signal-tool`, emerald `color-signal-eval`. Each has a literal `-dim` partner for closed timeline segments.
- Coral `color-signal-hitl` means **a human must look**: an approval pending pulses and carries a hand; a refusal or an error is steady and carries a triangle. Always with words, never hue alone. There is no separate error hue (an open question for the owner).
- No gradients, no glow, no dot grid. Four black elevation shadows exist only as tokens and never animate.

## Type

- Geist for interface and prose, Geist Mono for anything measured. Both are files in `fonts/` (variable, OFL).
- The styles are the tokens' type groups. `mono-badge` is upper case with `0.08em` tracking.
- Sizes for tablet and phone are layout overrides of a style (named in each style's usage), not styles of their own.

## Space and shape

- `space-1` to `space-7`. v18's in-between values (6, 10, 14, 18, 22, 28 px) are layout values written where the layout needs them; they are not tokens.
- Radii: `radius-node` cards, `radius-card` gate and answer cards, `radius-chip` steps, tabs, buttons and tickets, `radius-badge` tags, `radius-pill` chips and dots, `radius-input` the ask box and the drawer's top corners.

## Motion

The durations, easings and values are tokens (`motion.md`). Delays are derived from durations, never typed. Reduced motion switches every CSS animation off and the ticket code creates nothing.

## Focus and keyboard

A 2px ring in `color-focus-ring` at a 2px offset on every focusable thing, the ask box included. `/` focuses the ask box and the slash arrives in it. `Esc` closes the drawer, except while an approval is pending; **Deny** is the way out.
