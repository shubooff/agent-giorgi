### 2026-12-05 — Fixes from the review of batch b-21

Branch `b21-review-fixes`, from `batch/b-21` at `f41535c`, for the review of pull request #226 (the MCP server, `/llms.txt` and the Markdown view, `/resume` with the JSON-LD and the OG image, and the boot test's flake). One commit per finding. Correctness 8 is pre-existing and filed as #233, so it is not touched here.

**What was done**

1. **Correctness 1** (`0036fbf`). On a phone the résumé link's 12 px vertical pad reached up into the brand's 40 px box (the boards' own `padding: 12px 0; margin: -12px 0`), and the link, at `order: 6`, was painted above it. The brand is now `position: relative; z-index: 2` on a phone, so its whole box is its own; that also takes back the strip the spacer and the run state's text covered, where a tap did nothing. The link's target starts where the brand's box ends: no pad above, 10 px below, margins of −2 px and −12 px, so the row keeps its 12 px. Its target is 24 px tall (spec 07 §5) and ends 1 px into the board's top padding, so the link is `z-index: 1` there. Spec 07 §3.1 and D-070 item 1 (amended in place, as this batch's own entry) say so.
2. **Correctness 3** (`f51f35d`). `mcp-handler` 2.5.0 calls `initializeServer` per request, so `mcpTools()` ran per request. The route now builds the list at module scope.
3. **Correctness 4** (`4ba7094`, `82b8ba5`). The wrapped handler is also exported as `PUT`, `DELETE`, `PATCH` and `OPTIONS`; it answers each with the SDK's 405 (`Allow: POST`) and `cappedMcp`'s `no-store` and `nosniff`. The second commit adds `OPTIONS`, which still answered Next.js's automatic 204 with neither header when the first was checked against `next start`.
4. **Correctness 5** (`7967451`). Next.js 16.4.6 compiles a `has` value as `^<value>$` with no flags, and its rewrites docs name none, so the pattern spells each letter as a class of both cases: `(.*)[tT][eE][xX][tT]/[mM][aA][rR][kK][dD][oO][wW][nN](.*)`.
5. **Correctness 6** (`0adec43`). The comments in `next.config.ts` and `src/app/api/markdown/route.ts` now say what D-068 records: under `next start` the HTML's `Vary` is the page handler's, and the Markdown half carries the guarantee.
6. **Correctness 7** (`5504bfe`). Spec 07 §3.1, the `RESUME_LINK` comment and D-070 (entry and index row) say the link sits right after the run state and the REPLAY badge ends the row. The CSS comment's margin arithmetic was rewritten with the CSS in `0036fbf`.
7. **Security 1** (`d19fbe7`). `publicDescription()` in `src/lib/content/json-ld.ts` is the JSON-LD's description and the three metadata descriptions, built by the new `siteMetadata()` (`src/lib/content/site-metadata.ts`), which the root layout exports. While samples remain all four start with `SAMPLE CONTENT — `. Spec 05 §5 and §7 say so.
8. **Correctness 2** (`efaf910`). Not a code change. D-048's known limits already record that a client-side navigation to `/` from `/resume` runs no head script and shows no boot. Spec 02 §12 cites D-048 and now states it. No issue was filed, because the decision covers it.

**How it was verified**

- **unit test:** each behaviour fix has a test that failed on the commit before it. `mcp-route.test.ts` imports the route with a registry serving `get_lab`, and one serving `draft_contact`, and expects the import to throw; it also calls `PUT`, `DELETE`, `PATCH` and `OPTIONS`. `markdown-negotiation.test.ts` matches mixed-case values the way Next.js compiles them. `site-metadata.test.ts` is new. `corepack pnpm check` passes on `82b8ba5`: lint, format, type-check, and 1,333 unit tests in 68 files. `corepack pnpm check:rules` passes.
- **build:** a build whose route served `get_lab` failed with "Failed to collect page data for /api/mcp", then the change was reverted. `corepack pnpm check:routes --build --port 3471` passes.
- **browser test:** a build with `NEXT_PUBLIC_E2E=1` and `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3470`, run through an uncommitted copy of `playwright.config.ts` on port 3470 (deleted afterwards). The full e2e suite passes, 287 of 287. Before the fixes, the new tap-area tests in `resume.spec.ts` failed at 390 and 360, and the description test failed against a flagged build of the commit before `d19fbe7`. The tap-area test sweeps `elementFromPoint` over every pixel of the brand's box and around the link.
- **by hand:** `elementFromPoint` over the brand's box at 390, 375, 360 and 767, sampled every 2 px: 0 of 2,040 points now miss the brand, where 486 did before. The link's hit area is x 72 to 123 and y 42 to 66 at 390. With curl against `next start`, `GET`, `PUT`, `DELETE`, `PATCH` and `HEAD` each answered `405`, `allow: POST`, `no-store` and `nosniff`, and after `82b8ba5`, against the design suite's flagged build, so did `OPTIONS`. `Accept: Text/Markdown` on `/` answered `text/markdown`.
- **design suite:** `corepack pnpm test:design --build --port 3470 --boards-port 4470` passes, 219 of 219, with every waiver used.
- **correctness 2:** measured on the flagged build at 1440. After `/resume`'s back link, `data-boot` and `sessionStorage['ag-boot']` are null and the overlay is hidden; a reload then plays the boot.

**Not verified**

- Anything on a Vercel deployment. That includes Vercel's routing layer reading the character-class pattern, and the metadata as a real link preview shows it.
- A tap on a real touch device. The tap areas were measured with `elementFromPoint` in Chromium.
