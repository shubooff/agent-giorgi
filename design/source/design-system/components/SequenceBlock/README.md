`sequence-diagram`, the sixth block. A decision's mechanism as lanes and messages — what a topology card cannot say, because order matters.

- One lane per participant, 118 px apart: the name in `mono-telemetry` at `color-text-primary`, a 1 px `color-border-subtle` line below it.
- One row per step, 42 px apart: a 1 px `color-text-muted` arrow with a solid triangular head, and the message in `mono-telemetry` above it. Both directions are the same line; only the head moves.
- **No colour at all.** The diagram is structure, not state, so nothing in it is a signal.
- The whole thing is one `<svg role="img">` with the block's title as its accessible name, in a horizontally scrollable wrapper: four lanes do not fit in the 520 px stage, and the reading view is where it is comfortable.
- Lanes and steps come from the block's own `lanes` and `steps` fields, which the tool's output carries (`from` and `to` are lane indexes). Nothing is laid out by hand and nothing is inferred.
- Static: nothing in it animates. The block's arrival is the ordinary block fade.
- The consumer provides: the title, the lanes and the steps.
