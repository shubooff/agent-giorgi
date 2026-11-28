`code-compare`, the seventh block. The naive and the enterprise answer as the code each one actually is, side by side.

- Two `ag-codecol`s, each a `mono-badge` label over a `ag-code` well on `bg-sunken`.
- **One column in the stage, two in the reading view.** 520 px cannot hold two readable code columns, so the grid is `1fr` by default and `1fr 1fr` only inside `ag-reading`. The rule lives on the container, not on a prop, so no component decides its own width.
- Each well scrolls horizontally with `white-space: pre`: code is not reflowed, because a wrapped line changes what the code says.
- No syntax colour. Signal colours mark live states only, and a keyword is not a state.
- The two snippets are the `naive.code` and `enterprise.code` fields of the ADR the block cites, so this block and the ADR card's variants cannot disagree.
- The consumer provides: the title, the two labels and the two snippets.
