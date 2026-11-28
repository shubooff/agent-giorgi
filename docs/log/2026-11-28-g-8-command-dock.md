### 2026-11-28 — G-8 Command dock

#### What was done

The dock fills the `footer.dock-wrap` slot G-7 left in `src/app/page.tsx`.

- `src/components/dock/CommandDock.tsx` — the server shell. `.ag-dock` with `data-region="dock"`,
  reading `registry.config.featuredQueries` and `registry.config.features.livePrompts`.
- `src/components/dock/PromptInput.tsx` — the one client input. While live prompts are off
  (D-013, the shipped state) it is the design system's own disabled-but-focusable shape: a
  `textbox` with `aria-disabled`, `aria-readonly` and `tabIndex={0}`, carrying the one-line reason
  as visible text and as `aria-describedby`. A native `<input disabled>` could not be focused, so
  `⌘K` would have had nowhere to land. `⌘K` and `Ctrl+K` focus it from anywhere; `Esc` inside it
  blurs it. The listener is on `window`, added in an effect, removed on cleanup, and ignores the
  key when the event's target is already a field.
- `src/components/dock/shortcut.ts` — `isCommandK` and `isTypingTarget`, pure, so the shortcut's
  edge cases are unit tests rather than browser tests.
- `src/components/dock/QueryChips.tsx` — one `<button data-chip-id>` per featured query, in
  config order and so in tab order. A click calls `startRun(id)` and nothing else.
- `src/components/dock/run-adapter.ts` — the seam. It exports the `RunStarter` type, `startRun`,
  and `setRunStarter`, which R-1 (#23) calls once to register the replay player. Until then
  `startRun` is a no-op, so a chip is a real button that reaches the seam and no run is claimed to
  play.
- `src/app/globals.css` — the dock's mobile rule: below 768px the explanation takes its own line
  inside the field instead of a nowrap line pinned to the right, which at 390px painted past the
  dock's edge.
- `scripts/check-rules.mjs` — rule 7's `blur(` match now skips a member call. `element.blur()` is
  the DOM method that drops focus, not a CSS filter, and the rule's own wording scopes it to CSS.
  The case is in the control fixture `tests/fixtures/rules/allowed/src/lib/links.ts`, so the skip
  is proven rather than asserted.

Specs changed in this pull request (rule 21): spec 02 section 9 and spec 07 section 3.9 for
ruling P4 (the chips stay enabled during a run; a click restarts it), and spec 00 section 4's
rule 7 row for the `blur(` scope.

#### How it was verified

- **unit test** — `tests/unit/dock.test.ts`: `isCommandK` on `⌘K`, `Ctrl+K`, an upper-case `K`, a
  bare `k`, another key with the modifier, `Alt`/`Shift` held, and both modifiers held; the run
  adapter with no player registered, with one, with two calls for the same chip (ruling P4's
  restart), and after unregistering; and that the config still carries four featured queries in
  the order the chips render, with live prompts off. `corepack pnpm test`: 10 files, 216 tests,
  all passing — which includes `tests/unit/rules.test.ts` re-running the rule fixtures over the
  changed script.
- **browser test** — `tests/e2e/dock.spec.ts` against the local production build that
  `corepack pnpm test:e2e` makes, Chromium: the dock, the disabled field, its note and all four
  chips render with `javaScriptEnabled: false`, each chip a `BUTTON` with the config's own
  `data-chip-id` and words; the dock is `tokens.size["dock-w"]` wide and the field is at least
  44px tall; `⌘K` focuses the field from the body and from a chip, and `Esc` blurs it; tabbing
  from the strip's first link reaches the field and then every chip in config order; a chip stays
  enabled across two `Enter` activations and the page raises no error; no horizontal overflow and
  no serious or critical axe violation at 1440×900; at 390×844 every chip is present, nothing
  overflows, and no element inside the dock has more text than its own box holds. 17 tests across
  the whole suite, all passing.
- **by hand in the browser** — `corepack pnpm exec agent-browser` against `corepack pnpm dev` at
  1440×900 and 390×844, compared with
  `design/source/design-system/components/CommandDock/preview.html`. The desktop dock matches the
  preview. The first look at 390px showed the explanation painting past the dock's right edge:
  the element's box was inside the viewport, so the box-based overflow check had passed while the
  text was unreadable. Fixed with the mobile rule above, and the browser check now has a matching
  assertion on `scrollWidth` so the same thing cannot pass again.
- `corepack pnpm lint`, `format:check`, `typecheck`, `test`, `check:rules` and `build` all pass.
  Run one by one rather than through `pnpm check`, because the composed script re-enters `pnpm`
  and picks up this machine's Homebrew pnpm 11 instead of the pinned 12.

#### Not verified

- **That a chip plays a run.** G-8's "done when" is "every chip is reachable by keyboard and
  starts its run". The first half is a browser test; the second half needs R-1's player (#23) and
  G-3's store (#15), neither of which is in the batch. What is checked is that the chip reaches
  `startRun` and that `startRun` hands the id on once a player registers.
- **The live-prompt branch.** `config.features.livePrompts` is `false` and nothing turns it on, so
  the `<input>` the component renders when it is true has never been rendered in a test or a
  browser. L-2 (#46) is where it gets a submit path and its own checks.
- **The cancel control.** Spec 02 section 9 puts one in the dock while a run plays. There is no
  run to cancel until R-1, so it is not built.
- **The design board comparison.** F-7 (#7) has produced no boards, so `pnpm test:design` is still
  a stub and `dock` has no board to compare against.
