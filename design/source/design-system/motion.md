# Motion

Motion shows that something happened in the run. It never decorates. The full choreography, one row per event, is the project's spec 07 §4; this page is the summary.

| Moment | What animates | Token |
|---|---|---|
| Hover, press, focus, tab colours | colour | `duration-fast`, `ease-standard` |
| A card's status changes | colour | `duration-status`, `ease-standard` |
| Cards go quiet or return | the frame's background and border to `opacity-quiet` as alpha, every word to `color-text-faint` (never by `opacity`); a card returning into a live status takes that status's border over `duration-status` | `duration-dim`, `ease-standard` |
| The board behind the drawer (768 px and wider) | the columns' `--behind` from 0 to 1 and back: every ground, border, hairline and signal fill in them to `opacity-behind-drawer` as alpha, every word's painted fill (`-webkit-text-fill-color`) to `color-text-faint`, its colour unchanged (never by `opacity`); a colour with a transition of its own runs it once, from the frame the drawer moves, on its own token; a live signal's word and a timeline segment's keep their colour, and an open timeline bar (the run's live span) keeps its fill and word; the top highlight switches to `shadow-inset-top-behind` | `duration-dim`, `ease-standard` |
| The drawer opens or closes | `transform: translateY()` | `duration-drawer`, `ease-standard` |
| A ticket travels a wire | `offset-distance`, the lit wire's `stroke-dashoffset` | `duration-ticket-*`, `ease-packet` |
| A lit wire after its ticket | `opacity` to `opacity-trail` | `duration-trail-fade` |
| The gate scans once after its result | `transform`, `opacity` | `duration-gate-scan`, `ease-packet` |
| A busy tool | dot blink, skeleton pulse, scan line | `duration-blink`, `duration-pulse`, `duration-tool-scan` |
| The active loop step | its bar sweeping | `duration-sweep` |
| Approval waits | the card's border and background to 0.6 of their alpha and back, never its words; the agent's core `opacity` 1 ↔ 0.6; alternating | `duration-status` |
| An answer card lands | `opacity`, `translateY(6px)` → none, staggered | `duration-card-land`, `duration-stagger` |
| The boot | lines, `scaleX` bar, fade, then the board assembles and wires draw in | `duration-boot-*`, `duration-assemble*`, `duration-wire-*` |
| The idle heartbeat (desktop only) | `offset-distance` at `opacity-heartbeat` | `duration-heartbeat`, every `duration-heartbeat-interval` |

## Rules

- Only `transform`, `opacity`, colours, `stroke-dashoffset` and `offset-distance` animate, and `--behind`, the registered number that weights the colours of the board behind the drawer (D-062). Never width, height, position, filters or shadows; no transition names `all`.
- A step that follows another waits exactly the earlier step's duration: delays are derived, `--delay-after-<name>` = `--duration-<name>`.
- A stagger is `n × duration-stagger`.
- Under reduced motion: no tickets, no heartbeat, no draw-in, no pulse, no blink. States change at once and end the same.
