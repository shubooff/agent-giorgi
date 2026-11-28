A zone: the hairline bracket and the mono label that say which part of the world you are looking at. Seven of them — `memory://`, `registry://content`, `protocols`, `agent://`, `tool://`, `eval://`, `artifact://`.

- The bracket is **four corners, not a box**: one `<path>` per zone with a 26-unit arm at each corner, `color-border-subtle` at `0.8` opacity. A full rectangle reads as a container and would fight the node borders.
- The label sits 20 units above the bracket's top-left corner, in `mono-badge` at `color-text-muted` — not `text-faint`, which is for disabled and placeholder text alone.
- A zone is drawn in the world's own units inside the camera's layer, so it scales with everything else.
- Zones carry **no colour and no state**. They never light up, never dim and are `aria-hidden`: the node titles and URIs already say what each thing is, and a screen reader meets the nodes, not the frames around them.
- The consumer provides: the label and the box, both from the world — and the box is **computed from the nodes in the zone**, never typed, so a bracket cannot go out of date with the layout (spec 11 section 2.4).
