### 2026-12-05 — #213: the gate's check row at 820

Batch b-22, branch `213-gate-row-overflow-820`, into `batch/b-22`.

**What was done.**

- Reproduced the issue's numbers with real Linux font metrics: the official `mcr.microsoft.com/playwright:v1.65.1-noble` image (Rancher Desktop), its Chromium with hinting on, against the flagged build served on the host. At 820 on `running`, `answer` and `trace` the row is 340 px; the boards' chips need 356 px (42, 63, 56 and 91 px of text, 7 px a character) and the page squeezed its chips to 53.09, 73, 66.36 and 99.55 px, exactly CI run 47443887356's widths. On `mcp` the row is 346.8 px and the board overflows by 9 px. Unhinted (macOS, or Linux with `--font-render-hinting=none`) the boards overflow `running`, `answer` and `trace` by 1.6 px. So the flag hid a real overflow; the row does not fit with Linux's metrics.
- Where the squeeze went: the page's chips shrank through the global `min-width: 0`, and so did each chip's 8 px mark (by up to 0.6 px unhinted, 5.5 px hinted); the words themselves kept their width.
- The fix (D-072): `.gate__checks li { flex: none }`, as on the boards; and each gap after the first chip takes a margin `clamp(space-2 − 16px, (row − chips) / (count − 1), 0)`, where the chips' width at the board's gaps is the labels' characters in `ch` plus the marks and gaps. `checkRowStyle()` in `card-views.tsx` sets `--check-count` and `--check-chars` from the config on the list, which is a size container (`gate-checks`). Measured in the container: 36 `ch` is 252 px hinted and 237.6 px unhinted, the labels' exact widths. After the fix the row fits at 820 in every board state under both metrics (scroll width = client width = 340 px; gaps 15.5 px unhinted, 10.7 px hinted) and the chips keep the boards' widths.
- At 390 the chips now keep their width inside the list's 1 px clip, so the manifest's hidden list for `gate` names `ol.gate__checks > li` beside the list.
- A refusal at 820 does not fit even at the `space-2` floor (its verdict leaves 268 to 315 px): filed #242 for the owner (Bug, Design, Found, Todo in W), with the measurements and options. Not invented here.
- Tests: `tests/e2e/gate-row.spec.ts` (at 1440 and 820, in `idle`, `running`, `answer`, `trace` and `mcp`: the list does not scroll, no chip starts or ends outside it, no mark is squeezed, no word runs past its chip, no gap is under 8 px); it runs without the hinting flag, so CI measures it hinted. `tests/unit/gate-row.test.ts` for `checkRowStyle()`.
- Specs 07 §3.4 and 08 §5.1, the design suite's configuration comment, D-072.

**How it was verified.**

- browser test: `tests/e2e/gate-row.spec.ts` against the fixed flagged build: 10 passed on macOS, and 10 passed in the Playwright Linux image with hinting on. Against a build of the unfixed code (this branch with `board.css` and `card-views.tsx` stashed): 3 failed on macOS (`running`, `answer`, `trace` at 820, marks squeezed) and 4 failed on Linux (those and `mcp`), so the test catches the bug on both.
- `corepack pnpm test:design --build --port 3540 --boards-port 4540` on the head that contains `batch/b-22` at `c699804`: 219 passed in 58.5 s, every gate region at 820 with 0 unmatched on either side.
- The whole e2e suite (`playwright.config.ts` with the port moved to 3540 and `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3540`, on the flagged build the design suite made, so no sibling's server on 3100 was met): 297 passed in 2.8 min. A first run without the origin variable failed 7 tests that compare the MCP command and the JSON-LD with the 3100 origin, and once `timeline.spec.ts`'s 820 trace test (#231, a sibling task); the second run passed all.
- unit test: `corepack pnpm check` (lint, format, type-check, 1335 unit tests in 69 files) and `corepack pnpm check:rules`: pass.

**Not verified.** The design suite on Linux (CI runs it, with the flag); Windows; Safari and Firefox (container query units and `clamp()` are supported there, `ch` was not measured). The gate at 820 with hinting on against the boards: they differ by design now, since the boards overflow.
