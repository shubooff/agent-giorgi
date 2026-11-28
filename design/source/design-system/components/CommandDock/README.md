The dock at the bottom of the canvas: a prompt input and four featured runs.

- It sits on `color-bg-surface` at 80% over a static backdrop blur. The blur never animates. Nothing else in the system uses one.
- While live prompts are off the input is disabled and says why in one line. It is still focusable, so `⌘K` has somewhere to land.
- A chip starts a run. Rest, hover (border `color-border-active`), focus (the focus ring), pressed (`scale(0.98)`), disabled (`color-text-faint`).
- The consumer provides: the chips with their ids and labels, and whether live prompts are on.
