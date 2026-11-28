One decision or case study read at length, over the stage. It is where the depth lives: the ninety-second visitor never opens it, and the one who wants the argument gets prose rather than bullet points.

- `size-reading-w` (880 px) wide, which is wider than the stage on purpose: the prose column is capped at 720 px and the extra room is what lets the code-compare block stand in two columns.
- A 2 px progress rail sticks to the top; its fill is `transform: scaleX()` driven by the panel's own scroll, never by a timer, and is the only thing in the panel that moves while reading.
- Content, in order: the item's id and kind in `mono-telemetry`, a close button, the title in `display`, a lede at 18/28, one hairline figure with a caption, the sections as `h3` + `p`, and a row of figures.
- A **figure** (`ag-fig`) is a measured number and its unit: the value in `display`, the unit in `mono-badge`, a note in `body`. A figure carries the item's `SAMPLE` tag while the item is sample content, because a number with a tag beside it cannot be mistaken for a measurement of the owner's own.
- It enters by `transform` over `duration-graph-shift` and leaves the same way; on mobile it is a 88 % bottom sheet and the transform is vertical. Under reduced motion it is simply there.
- Focus moves to the title (`tabindex="-1"`) on open and back to the stage's heading on close. `Esc` closes the reading view **before** the stage, so one key is one step back.
- The consumer provides: the item's reading content — the lede, the sections and the figures — from the content registry.
