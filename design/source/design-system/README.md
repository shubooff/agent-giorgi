## What this is for

The interface of `agent://giorgi-shubitidze`: a live view of an agent run. A graph of the agent, its memory, its tools and its evaluator, and beside it the answer as structured cards. It should read like an instrument panel, not a marketing page.

## Three rules before any other

1. **Colour is signal.** The interface is graphite. A signal colour appears only while something is happening or to state a result. If nothing is live, nothing is coloured.
2. **Nothing on screen is invented.** Every number is a field of an event. A value that has not been measured is left out, never shown as a placeholder.
3. **A state never changes a size.** States change colour and opacity. Only `transform`, `opacity`, colour and `offset-distance` animate.

## Colour

- Dark only. There is no light theme and no theme toggle.
- Ground: `color-bg-canvas` for the page, `color-bg-surface` for nodes, strip, dock, stage and cards, `color-bg-elevated` for hover and selected, `color-bg-sunken` for inputs and code.
- Text: `color-text-primary` for anything a person reads, `color-text-muted` for metadata. `color-text-faint` is for disabled and placeholder text only.
- Borders are `border-hairline` in `color-border-subtle`. Hover and focus use `color-border-active`.
- Signals, one per kind of node: amber `color-signal-agent`, cyan `color-signal-memory`, violet `color-signal-tool`, emerald `color-signal-eval`. Each has a `-dim` partner for the accent bar at rest. Never grey out a signal with a filter; use its `-dim` token.
- Coral (`color-signal-hitl`, `color-signal-error`) means **needs a human**. Approval pulses and carries a hand icon and the words `AWAITING APPROVAL`. An error is static and carries a triangle and its message. Never coral alone.
- No gradients. No glow. One blur, static, behind the dock.

## Type

- Geist for interface and prose, Geist Mono for anything measured: URIs, latency, token counts, states, JSON.
- Use the eight styles only: `display`, `title`, `body`, `label`, `mono-uri`, `mono-telemetry`, `mono-badge`, `mono-code`.
- `mono-badge` is always uppercase with `0.06em` tracking. Headings take `-0.02em`.
- States are written as words in capitals: `IDLE`, `ROUTING`, `VERIFIED`, `AWAITING APPROVAL`.

## Voice

- Plain and measured. Say what happened and what it cost: `3 items · 14ms`.
- The agent speaks about Giorgi in the third person and only from what its tools returned.
- A recorded run says `REPLAY · recorded <date>`. A sample item says `SAMPLE`.
- Errors say what went wrong and what to do: "Could not send. Try again in a minute."
- No exclamation marks, no emoji.

## Shape and space

- Everything sits on the `space-1` to `space-7` scale.
- Nodes use `radius-node`, cards and the dock `radius-card`, chips, buttons and inputs `radius-chip`, tags `radius-badge`, the phase pill `radius-pill`.
- Every surface carries `shadow-inset-top`. `shadow-stage` belongs to the artifact stage alone.
- Node sizes, the stage width and the dock width are the `size-*` tokens. Layout code reads them and holds no numbers of its own.
- The canvas is a 24px dot grid in `color-grid-dot` with crosshairs in `color-grid-crosshair`.

## Icons

Two, both 12px, drawn with a 1.5px stroke in the current colour: a hand for approval and a triangle for error. They sit beside words and are hidden from screen readers; the words carry the meaning.

## Focus and keyboard

A 2px ring in `color-focus-ring` at a 2px offset, on every focusable thing. `⌘K` opens the command palette, which holds the prompt input's action along with every run, node, decision, mode and camera setting. `Esc` closes the reading view, then the stage — except while an approval is pending, when it does neither.

## The world, the camera and depth (version 2)

The graph is no longer nine nodes on one screen. It is a **world** holding twenty-eight nodes in seven labelled zones: the agent, three memory clusters and their ten item chips, four tools, the evaluator and its four checks, the output node, the content registry and three protocol nodes. One layer holds all of it, and a **camera** — a translate and a scale on that layer — keeps whatever the request is touching on screen.

- **Nothing on screen is invented, still.** An item chip lights only because a result listed its id; a check node changes only on an `eval-result`; the waterfall's bars are placed by the events' own offsets.
- **Depth is opt-in.** The ninety-second visitor sees the run and the answer. Clicking any node inspects it on the stage; a decision's **Read** button opens the reading view. Nothing hides behind a hover.
- **The camera does not follow the run; the run does.** The agent's centre is pinned to the centre of the free canvas area and **nothing moves the camera during a run** — the world is small enough to hold one. The single automatic move is the stage shift: the pin and the zoom retarget together on one soft critically damped spring. There is no mode to choose; what the visitor has is pan, zoom, double-click to frame and `RECENTER`. Under reduced motion the shift is instant, and below 768px there is no camera — the timeline is the view. **What follows the request is the run: packets, dimming, and chips and checks lighting.**
- **Structure takes no colour.** Zones, the registry and the protocol nodes are hairline and grey in every state. Colour is still signal only.
