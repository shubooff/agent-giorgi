One content item of a memory cluster, standing in the world beside its cluster. Ten of them, derived from the content registry — never typed into the config.

- `data-lit`: `idle`, `lit`. Size is `size-node-chip-w` × `size-node-chip-h` in both, and `lit` adds `scale-active` and nothing else.
- A chip lights **only** because a `tool-result` listed its id in `sourceIds`, in the order the result listed them. There is no other way to light one.
- `data-dimmed` is the run's dimming, the same `opacity-dim` as every other untouched node.
- The id is shown in `mono-telemetry` and is the content id itself, so a reader can see what the answer was built from.
- It is a `<button>` — a real one, with no role override — and the item's URI is its accessible name: clicking it inspects the item on the stage. Its role is therefore `button`, which is what spec 08 matches it by.
- The consumer provides: the item's id, its short title and whether this run lit it.
