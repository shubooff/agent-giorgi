### 2026-12-04 — Fixes from the review of batch b-10 (#166)

The five findings of the fallback review of batch b-10 (the comment on #166, at `8dc1c90`), one commit each on `fix-b-10`, fast-forwarded onto `batch/b-10`. No decision changed: D-052 item 8 left open whether Copy announces through the live region, and finding 1 settles it within the specs.

#### What was done

1. **A successful copy is announced** (ae978c4). Once `navigator.clipboard.writeText` resolves, `CopyButton` calls the UI store's `announce(ui.mcp.copied)`, so `LiveRegion`, the page's one `aria-live` element, adds `Copied`. A refused or missing clipboard announces nothing. Spec 03 §5.4, §7.2 and §10, spec 02's island table and UI store section, and the comments in `LiveRegion` and the store say so.
2. **The live region is named as `LiveRegion`** (0aba00b). `CopyButton`'s comment and spec 03 §5.4 called it the Trace tab's run log; both now name `LiveRegion` on the board (spec 03 §7.2). Comment and spec only.
3. **Each panel's `.json` is scoped to its panel** (b2ef992). `trace.css` now styles `#panel-trace .json` and its spans, `mcp-colophon.css` `#panel-mcp .json`, so neither file restyles the other's block.
4. **The MCP e2e spec reads an empty origin as unset** (040cbf1). The origin comes from the new `tests/e2e/helpers/origin.ts`, which returns the default for `undefined` and `""`, as `test:e2e`'s `${NEXT_PUBLIC_SITE_ORIGIN:-…}` does.
5. **Colophon stack labels are unique** (e96ff90). Refinement 9 in `src/lib/schema/config.ts` refuses two stack rows with one `label` (`stack row '<label>' is listed twice`). Spec 01's refinement 9 says so.

#### How it was verified

Each behavioural fix's test was run before its fix and failed, then passed after it.

- **Finding 1:** browser test (`tests/e2e/mcp-tab.spec.ts`, "Copy writes the command, says Copied and announces it…", 1440), against a flagged local production build on port 3381. Before the fix, `[data-part="live-region"] p` stayed empty after the click; after it, the region holds `Copied`. The refused and missing clipboard tests now also check that the region stays empty. `tests/e2e/trace.spec.ts` (one `aria-live` element, the run's announcements, the live-off hint) passes after the fix.
- **Finding 2:** read only.
- **Finding 3:** by hand, with a Playwright script of my own against flagged local production builds on port 3381 made before and after the change, at 1440, 820 and 390, dark scheme, reduced motion, on `/?state=trace` and `/?state=mcp`: the box and computed font, colour, background, padding, margin, radius, wrapping and display of `#panel-trace pre.json` and `#mcp-out`, and the colour of the first twelve spans of the trace JSON, were identical. No board comparison was run.
- **Finding 4:** unit test (`tests/unit/mcp-colophon.test.ts`, "the origin the MCP e2e spec expects"). With the helper holding the old `??`, `e2eOrigin("")` returned `""` and the test failed; after the fix it passes. Also by hand: `NEXT_PUBLIC_SITE_ORIGIN= playwright test --list tests/e2e/mcp-tab.spec.ts` failed to load the spec before the fix and listed its 8 tests after.
- **Finding 5:** unit test (`tests/unit/mcp-colophon.test.ts`, "refuses two stack rows with one label…"). It failed before the refinement and passes after.
- **The whole branch, at `e96ff90`, in the worktree** (installed with `--ignore-scripts`):
  - `corepack pnpm check`: passes, 31 files and 608 unit tests.
  - `check:rules`, `design:source --check`, `design:tokens --check`: pass.
  - The full browser suite: a flagged build (`NEXT_PUBLIC_E2E=1 NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3381 node --run build`), then Playwright through a scratch config on port 3381 with the same origin. 171 passed (Chromium).
  - `check:routes --build`: passes.

#### Not verified

- No screen reader ran; finding 1 is proven from the region's DOM, not from speech.
- `test:design` (still a stub) and a board comparison of the MCP and trace boards after finding 3; only the computed styles above were compared.
- Safari and Firefox.
