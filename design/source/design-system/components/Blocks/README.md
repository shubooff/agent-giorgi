The cards the artifact stage shows. A block is built from a tool's result, never written by the model, so everything in it can be traced to an item id.

- Five blocks: ADR card, topology card, stack matrix, repo card, contact card. Each is a card on `color-bg-surface` with `radius-card` and `space-4` padding.
- The ADR card has two tabs, `NAIVE` and `ENTERPRISE`. Switching tabs changes no size.
- An item marked as a sample carries a `SAMPLE` tag in its top-right corner, wherever it is shown.
- The contact card's states are `form`, `awaiting-approval`, `sent`, `failed`, `denied`. A failure shows a triangle and a message the button points to with `aria-describedby`.
- The consumer provides: the item (or the form state and handlers).
