`⌘K` (`Ctrl K` elsewhere). One list over everything the page can do: play a run, inspect a node, read a decision or case study, switch mode, change the camera's follow mode, open `/resume`. It replaces the old "`⌘K` focuses the dock" — the prompt input's action is one item in the list.

- A scrim of `color-bg-canvas` at 60 %, a `color-border-active` box at `radius-card` with `shadow-stage`, a 48 px search field on `bg-sunken`, and the list below it.
- Three columns per row: the kind in `mono-badge` at a fixed 76 px, the label in `label`, and the hint — a URI, a content id, an attribute — right-aligned in `mono-telemetry`. The columns are fixed so the kinds line up and the list reads as one thing.
- The selected row is `bg-elevated` and carries `aria-selected="true"`; nothing else marks it, so the pointer and the arrow keys agree.
- Roles: a modal `dialog` holding a `combobox` and a `listbox` of `option`s. The list is a `<div role="listbox">` of `<div role="option">`s rather than a `<ul>`/`<li>`: giving a list element an interactive role is what the lint rules forbid, and nothing here is a list of content. It **does** trap focus while open, because it covers the page.
- Keys: `⌘K` opens and closes, `Esc` closes, `↑` `↓` move the selection, `Enter` runs it. Filtering is a case-insensitive substring over label, hint and kind; no match says `Nothing matches.` rather than showing everything.
- Only `opacity` and `background-color` animate. The box does not slide, scale or fade in a size.
- The consumer provides: the items, the query and the selected index.
