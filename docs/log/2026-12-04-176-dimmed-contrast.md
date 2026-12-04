### 2026-12-04 — #176 Uncalled tool cards and the MCP run's dimmed columns fail colour contrast at 390

**What was done.**

- **Diagnosis**, measured on a flagged local production build. A quiet card (`data-s="quiet"`) took `opacity: 0.38` as a whole, which composited `text-primary` to `#646567` and `text-muted` to `#3c4046` over the quiet card's own ground (`#0c0d10`). Every word in a quiet card fell to 3.22:1 (names and titles), 1.81:1 (lines, captions, gate words) or 1.66:1 (the `MCP` tag, the gate's checks). This happened at **every** width. axe flagged it only at 390 because at 1440 and 820 the `aria-hidden` wire layer lies over the three columns: axe marked 40, 43 and 37 nodes `incomplete` (bgOverlap) and measured none of them. Filed as #181.
- A second cause turned up and is filed, not fixed: the board behind the open drawer is dimmed to 0.5 as a group at 1440 and 820. That takes every column's text to 2.07–2.60:1, and to 1.22–1.63:1 when it adds to quiet. Filed as #180.
- **Fix, design first** (D-060, which amends spec 07 §1 rule 3 and D-042's quiet look). A quiet card now dims its frame and keeps its words: its background (`bg-surface`) and border (`border-subtle`) take `opacity-quiet` as alpha through `color-mix`, and every word inside it turns `color-text-faint`. The changes, in order:
  - the prototype `docs/design/concepts/agent-v19.html`;
  - the pinned canvas CSS (`design/source/canvas/assets/v19-{1440,820,390}.css`);
  - the design system's `motion.md`, `README.md`, and both `tokens.json` (usage strings only; no token value changed); re-pinned with `design:source --record`;
  - `src/components/board/board.css`, which also transitions `background-color` and `color` over `duration-dim` instead of `opacity`.
- `design/manifest.ts`: the six `axeWaits(..., 176)` entries are `enforced` again, and the header comment says so. `tests/unit/design-extract.test.ts`'s plan test no longer reads the manifest's open issues; it uses synthetic issue numbers (901, 902).
- New `tests/e2e/contrast.spec.ts`. It runs `running` and `mcp` at 1440, 820 and 390. For every word inside a quiet card, it composites the colour of the word and of its ground down the element's ancestors and asserts 4.5:1 or better. It also asserts each quiet card is opaque, with a background alpha of `opacity-quiet`. Where a state opens the drawer at 820 or wider, it closes the drawer first.
- Docs:
  - D-060 and its index row;
  - spec 07 §1 rules 3 and 9 (rule 9 now gives the measured ratios and says against what), the `opacity-quiet` token row, the quiet rows of §3.2, §3.4 and §3.7, and §4.1's rows 1b and 2a;
  - spec 08 §5.4 (axe's blind spot, #176 fixed);
  - spec 09's browser-smoke row;
  - `docs/design/concepts/README.md`.

**How it was verified.**

- **Browser test, before the fix:** `tests/e2e/contrast.spec.ts` against a build of the old `board.css` failed 6 of 6, each on the contrast assertion.
- **Browser test, after the fix:** the full `test:e2e` suite (Playwright, Chromium) against a flagged build served on port 3241 passed all 204 tests, including the 6 new ones. The 6 contrast tests passed again after `format`.
- **Design suite:** `corepack pnpm test:design --build --port 3221 --boards-port 4181` over all 24 boards ran 225 tests. 219 passed and 6 were expected failures (the timeline's axe, #177); none failed.
- `corepack pnpm check`: lint, format:check and typecheck clean, and 700 of 700 unit tests passed. `corepack pnpm check:rules` passed. `design:source --check` passed (40 pinned files). `design:tokens --check` reported the files current.
- **Measured by script:** the composited ratios before and after, at 1440, 820 and 390, in a Playwright script run against the same build. After the fix, the only text left under 4.5:1 is the text behind the open drawer (#180). Separately, `color-text-faint`'s ratios were computed from the token values (WCAG 2 relative luminance): 4.62 on elevated, 4.98 on surface, 5.17 on sunken, 5.31 on canvas, and 5.21 on a quiet frame.
- **By hand in the browser** (agent-browser, flagged build):
  - `running` at 1440 and 390: `get_about` and `draft_contact` read as hollow cards with grey words, distinct from the called cards.
  - `mcp` at 1440 with the drawer closed: the context cards, the gate and the unused tools read dimmed, and the called `get_skills` card stands out.
  - `mcp` at 390.

**Not verified.**

- The claude.ai design artifacts (design system and canvas) were not updated. The pinned copies in `design/source/` are now ahead of them, and the owner publishes them.
- Pixel comparison (spec 08 §5.2 is not built).
- The composite ignores the card's inset shadow and anti-aliasing.

**Left undone.** #180 (the dim behind the drawer) and #181 (axe cannot see the columns at 1440 and 820) are filed in milestone U. A quiet card now looks much like `get_lab`'s `later` card; only the dashed border and the caption tell them apart. That is left as an open question for the owner.
