One of the evaluator's four checks, as its own node below the evaluator: `schema`, `grounding`, `tool-use`, `completion`. Four nodes, derived from the evaluator's check list — never typed into the config.

- `data-status`: `idle`, `pass`, `fail`. Size is `size-node-check-w` × `size-node-check-h` in all three.
- A check leaves `idle` only on an `eval-result` event, and its mark and detail line are that event's `pass` and `detail` fields. Nothing here is computed.
- Emerald for a pass, coral for a fail, and the words `✓` / `✗` beside the name carry the meaning: the mark is never the only difference.
- The detail line is clamped to two lines. The full text is on the stage and in the inspector.
- It is a `<button>` — a real one, with no role override — named `check://<name>`: clicking it inspects what that check compares. Its role is `button`.
- The consumer provides: the check's label, its status and its detail string.
