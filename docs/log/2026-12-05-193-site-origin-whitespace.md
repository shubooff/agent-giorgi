### 2026-12-05 — #193 A whitespace-only NEXT_PUBLIC_SITE_ORIGIN reads as absent

**What was done**

- `parseSiteOrigin` in `src/env.ts` trims the value first. Absent, blank or whitespace only (`" "`, `"\n"`, `"\t "`), it answers null and the MCP tab prints `ui.mcp.noOrigin` and no command, instead of the build failing while `/` prerenders. A URL padded with whitespace keeps returning its origin; a set value that is still not an http(s) URL once trimmed still throws, as `src/env.ts` says on purpose. The owner ruled the design question of #193 this way. The comment above the function says so.
- Spec 06 §1 (`NEXT_PUBLIC_SITE_ORIGIN`'s row) and spec 03 §5.4 (the install snippet) say the value is trimmed and when it counts as absent.
- `tests/unit/env.test.ts`: one case per whitespace-only value, a padded URL, and a non-URL padded with whitespace.

**How it was verified**

- **unit test** (`tests/unit/env.test.ts`): before the fix the three whitespace-only cases failed (`Invalid public environment: ✖ Invalid URL`) and the padded URL and the non-URL passed; after it, all pass. `corepack pnpm check` passes (36 files, 730 tests); `corepack pnpm check:rules` passes.
- **local production build**, flagged (`NEXT_PUBLIC_E2E=1`), with `NEXT_PUBLIC_SITE_ORIGIN=$' \n\t '` on the command line: with the fix stashed the build failed prerendering `/` (`Invalid public environment: ✖ Invalid URL`); with the fix it passed, and `next start --port 3341` served a `/` with no `claude mcp add` and the `noOrigin` line.
- **browser test** (`tests/e2e/mcp-tab.spec.ts`, 1440 wide, Chromium): all 8 passed against a flagged build with `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3341`, and again against one with `$' http://127.0.0.1:3341\n'`, through a temporary copy of `playwright.config.ts` with the port set to 3341 (not committed).

**Not verified**

- A Vercel deployment with a whitespace-only value: not run. No design board ran: the no-origin state is unchanged and no board covers it.
