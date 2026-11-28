# Motion

Motion shows that something happened. It never decorates.

| Moment | What animates | Token |
|---|---|---|
| Hover, press, focus | colour, `transform` | `duration-fast`, `ease-standard` |
| The phase pill changes | colour | `duration-pill`, `ease-standard` |
| A node changes status | colour, `transform: scale(scale-active)` | `duration-status`, `ease-standard` |
| Nodes outside the run dim | `opacity` to `opacity-dim` | `duration-dim`, `ease-exit` |
| A packet travels an edge | `offset-distance` | `duration-packet`, `ease-packet` |
| The evaluator's verdict | colour | `duration-eval-flash`, `ease-standard` |
| The graph shifts for the stage | `transform` | `duration-graph-shift`, `ease-standard` |
| The idle heartbeat | `offset-distance` at `opacity-heartbeat` | `duration-heartbeat`, `ease-packet` |
| The stage opens | a spring: stiffness 320, damping 28, mass 0.8 | settles inside `duration-stage-settle-cap` |
| Approval waits | `opacity` between 1 and 0.6, alternating | `duration-status` |

## Rules

- Only `transform`, `opacity`, colour properties and `offset-distance` animate. Never width, height, position, filters or the blur.
- A packet takes the same time on every edge.
- A step that follows another waits exactly the earlier step's duration.
- Under reduced motion: no packets, no heartbeat, no spring, no pulse. States change at once and end the same.
