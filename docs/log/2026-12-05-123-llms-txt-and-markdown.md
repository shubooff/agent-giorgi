### 2026-12-05 — W-2 `/llms.txt` and the Markdown view (#123)

Branch `123-llms-txt-and-markdown`, from `batch/b-21` at `2f5dc9d`, pull request #227.

**What was done**

1. `src/lib/content/machine-text.ts`: `llmsTxt(registry, { origin, mcpServed })` and `markdownView(registry)`, both from the registry alone, in its stable order. Every line drawn from a sample item ends with ` (SAMPLE)`; one line under the identity says what the marker means while samples remain (D-016). `/llms.txt`'s machine-access lines name the MCP endpoint as served only when the version module's `mcpRoute` is true (D-052), and carry the site origin only when the build had one.
2. `src/app/llms.txt/route.ts` (`force-static`, `text/plain`) and `src/app/api/markdown/route.ts` (`force-static`, `text/markdown`, `Vary: Accept`, `public, s-maxage=3600, stale-while-revalidate=86400`).
3. `next.config.ts`: one `beforeFiles` rewrite of `/` to `/api/markdown` on `Accept` matching `(.*)text/markdown(.*)`, and a `headers()` entry naming `Accept` in `/`'s `Vary`. No proxy file (D-009, rule 16).
4. Found while verifying: under `next start`, Next.js 16.4.6's page handler replaces `Vary` with its own, so the `headers()` entry does not reach `/`'s HTML. D-068 amends D-009's known limits; spec 05 §2.2 and §7 say what is and is not covered. #228 reads the header on the first Vercel deployment that has the change.
5. Tests: `tests/unit/llms-txt.test.ts` with committed file snapshots (`tests/unit/__snapshots__/llms.txt`, `markdown-view.md`), `tests/unit/markdown-negotiation.test.ts`, `tests/e2e/markdown.spec.ts`.

**How it was verified**

- **build:** every `corepack pnpm build` of the session (unflagged, flagged, and `check:routes --build`'s) lists `○ /`, `○ /api/markdown`, `○ /llms.txt`: `/` stays prerendered.
- **curl against a local production build** (`next start --port 3420` over the unflagged build): `Accept: text/markdown` and `text/markdown;q=0.1` answer `text/markdown; charset=utf-8` with `Vary: Accept, rsc, …` and the spec's `Cache-Control`, first line `# Giorgi Shubitidze`; a browser's `Accept` and `*/*` answer the prerendered HTML (`x-nextjs-prerender: 1`) with `Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding`, without `Accept`; `/llms.txt` answers `text/plain; charset=utf-8`.
- **read only:** the cause of the missing `Vary` value, `res.setHeader('Vary', …)` in `node_modules/next/dist/build/templates/app-page-runtime.js`, and Next.js's `matchHas`, which anchors a `has` value as `^…$`.
- **unit test:** `corepack pnpm check` passes (lint, format, type-check, 63 files, 1291 unit tests); `corepack pnpm check:rules` passes.
- **build:** `corepack pnpm check:routes --build --port 3420` passes, 12 assertions.
- **browser test:** a flagged build with `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3420`, served on 3420 through an uncommitted copy of `playwright.config.ts` in the scratch folder: 273 tests, all passing; `tests/e2e/markdown.spec.ts` 7 of 7 at Desktop Chrome. Five `mcp-tab.spec.ts` tests failed on the first run because Playwright did not have `NEXT_PUBLIC_SITE_ORIGIN` (they derive the expected origin from it); rerun with it, 8 of 8.
- **browser test:** `corepack pnpm test:design --build --port 3420 --boards-port 4420`: 219 passed in 59.7 s.

**Not verified**

- `Vary` on `/`'s HTML on Vercel (#228): Vercel deploys no task branch, so there was no deployment of this change to read.
- That `/api/mcp` and `/resume` resolve: W-1's and W-3's routes, not in this branch.
- Browsers other than Chromium.
