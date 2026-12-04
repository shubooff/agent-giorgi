### 2026-12-04 — U-12 MCP and Colophon tabs (#112)

**What was done**

- The MCP tab (`McpPanel.tsx`, with the islands `CopyButton.tsx` and `McpReplay.tsx`): the install command from `mcp.name` and the build's origin (`siteOrigin()` in `src/env.ts`, `src/lib/content/mcp-snippet.ts`), a Copy button that says `Copied` for `fast` plus `hold` only after the clipboard write resolved, one row per tool with its new `returns` and `exposed` from the registry's served list, a caption while the MCP route is not built, and "Replay an MCP call", which plays the featured MCP query and shows the call's own fields in `pre#mcp-out` (`mcpCall()` selector, `useMcpCall()` hook).
- The Colophon tab (`ColophonPanel.tsx`): the version row (release link or `untagged`), the source row, the stack rows from the installed majors, the house rules with their spec 00 numbers under `h3#rules`, and the signature (`src/lib/content/colophon.ts`).
- `scripts/write-version.mjs` now writes the build facts into `src/lib/version.ts` (installed majors of `src/lib/stack-packages.mjs`'s packages, and whether `src/app/api/mcp/route.ts` exists); `src/lib/release.ts` parses them (`BuildFactsSchema`).
- Config: `mcp.name`, each tool's `returns`, `ui.mcp` and `ui.colophon` words; refinement 9 in `src/lib/schema/config.ts`. `pnpm test:e2e` builds with `NEXT_PUBLIC_SITE_ORIGIN` set to its test server's origin unless one is given.
- Styles in `src/components/drawer/mcp-colophon.css`. `CLIENT_FILES` and spec 02 §4.2 list the two islands.
- D-052; specs 00, 01, 02, 03, 05, 06 and 09 updated. `design/manifest.ts`: the drawer enforced on the six MCP and Colophon boards, and the Colophon boards' context, gate, agent, timeline and tools regions enforced, with U-12's waivers.
- `tests/e2e/ask.spec.ts` no longer injects a `#rules` heading; it checks the real `h3#rules`.

**How it was verified**

- Unit test: `tests/unit/mcp-colophon.test.ts` (snippet, origin parsing, exposure rows, the recorded call's text against `mcp-run`, stack rows, rule numbers against spec 00 §4's table, config refinements, `readBuild` over throwaway trees, `renderVersion` and `buildFactsOf`). `corepack pnpm check` passed: 29 files, 579 tests.
- Browser test: `tests/e2e/mcp-tab.spec.ts` and `tests/e2e/colophon.spec.ts` at 1440 (and 820 under reduced motion), plus the whole suite, 160 tests, all passed, against a flagged production build on port 3371 through a scratch Playwright config (same tests as `pnpm test:e2e`, another port).
- By hand in the browser (a script measuring boxes, computed styles, effective opacity and filters): the drawer on `mcp@1440/820/390` and `colophon@1440/820/390`, and every other region of the three Colophon boards, against the pinned boards. Matches but for the recorded waivers.
- `corepack pnpm check:rules`, `design:source --check`, `design:tokens --check`, `build` without any environment (lists `○ /`, prints the no-origin line), `check:routes --build`: all passed.

**Not verified**

- The install command against Claude Code (W-1), and Copy on Safari or Firefox (Chromium only).

**Merged with U-8**

- `origin/batch/b-10` (U-8, 1931567) merged into this branch, not rebased. Conflicts in `docs/DECISIONS.md` (D-051 then D-052, index and entries), spec 01 §1.3 (U-8's `trace` and `live` lines beside U-12's `mcp` and `colophon`), spec 03 §10 (U-8's two Trace rows, U-12's MCP row) and `src/app/globals.css` (both imports). D-052 item 8 now names U-8's `LiveRegion` and its `announce(text)`.
- With both tasks' drawer regions enforced, `design/manifest.ts`'s `region()` helper (which wrote `expected-fail` regions) had no caller left; the pre-commit lint caught it and it was removed. `corepack pnpm lint` does not cover `design/`, so `check` had not.
- After the merge: `corepack pnpm check` passed (31 files, 605 tests); `check:rules`, `design:source --check`, `design:tokens --check` and `check:routes --build` passed; a flagged production build with `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3371` and the whole browser suite against it on port 3371, through the scratch config, with the same origin in the test process: 171 passed. The design comparison by hand was not repeated after the merge.
