The whole world at `size-minimap-w`, with a rectangle showing what the camera is looking at. It is the answer to "where am I?" once the camera can move.

- One `<div>` per node, placed and sized from the world's own box times one scale factor, so the minimap cannot disagree with the world.
- `data-kind` gives the resting colour: `color-border-active` for everything, `color-text-muted` for the agent. `data-lit` gives the live colour — `memory`, `tool`, `agent`, `eval`, `error` — and is set from the same node status the world reads, so a lit dot and a lit node are the same fact.
- The camera's rectangle (`ag-minimap__view`) is a 1 px `color-focus-ring` outline moved by `transform` only. It is never animated: it follows the camera frame by frame.
- Height is the width times the world's aspect ratio (1600 / 2600), so the minimap never distorts the world.
- It is `aria-hidden`: it is a picture of state a screen reader already gets from the run log, and a 200 px map is not usable at that size. Navigation is the command palette's job, not the minimap's.
- Hidden below 768 px, where there is no camera.
- The consumer provides: the world's nodes and the camera's current box.
