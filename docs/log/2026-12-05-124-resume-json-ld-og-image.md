### 2026-12-05 — W-3 Résumé page, JSON-LD and the OG image (#124)

Branch `124-resume-json-ld-og-image`, from `batch/b-21` at `2f5dc9d`. W-2 (#227) and W-1 (#230) reached the batch first and took D-068 and D-069, so this task's decision is D-070 (each merged in, no rebase).

**What was done**

- **`/resume`** (`src/app/resume/page.tsx`, `resume.css`): a static Server Component (`dynamic = "error"`) built from the registry alone, laid out in one column of token type and colour.
  - It has a back link, the name, role, location, summary and links, then sections for about (story, principles, now, availability), roles (dated, with proof links to projects on the page), projects, skills (a table with one row group per area) and the lab when it has items.
  - Each item is under its own id. Every sample carries the `SAMPLE` tag.
  - Every word comes from the new `ui.resume` config block (spec 01).
- **The top-bar link** (`TopBar.tsx`, `top-bar.css`): `ui.top.resume`, a `next/link` with `prefetch={false}`, as the ask box's link to `/resume` is.
  - It sits after the spacer. On a phone it sits at the end of the second row.
  - No board draws it, so the design manifest's `RESUME_LINK` waiver (`presence` only) is on all 21 boards with a top bar (D-070, spec 07 §3.1).
- **JSON-LD** (`src/lib/content/json-ld.ts`, `src/components/shell/JsonLd.tsx`): a `ProfilePage`/`Person` on `/` and `/resume`.
  - The description starts with `SAMPLE CONTENT — ` while samples remain.
  - `url` is set only when the build has an origin.
  - `sameAs` lists every link except e-mail. `<` is escaped.
  - `https://schema.org` is added to rule 5's URL list by file.
- **Open Graph image** (`src/app/opengraph-image.tsx`, `src/lib/og-card.ts`): `next/og`'s `ImageResponse`, 1200 × 630, prerendered.
  - Colours, type and lengths are read from the generated `src/app/tokens.css` and drawn at 2x.
  - It uses Geist TTFs from the `geist` package.
  - It shows the mark, the URI, `SAMPLE`, the version (`untagged`), the name, role and summary, and the six tool chips, with `get_lab` faint and marked `later`.
- **Metadata** (`src/app/layout.tsx`): title, description, `openGraph`, `twitter` and `alternates` → `/llms.txt`. `metadataBase` is set only from `NEXT_PUBLIC_SITE_ORIGIN`.
- **Docs:**
  - D-070.
  - Spec 00 rule 5's list, spec 01 (UiSchema), spec 05 §3, §4, §5 and §7, and spec 07 §3.1.
- **Tests:** `tests/unit/json-ld.test.ts`, `tests/unit/og-card.test.ts`, `tests/e2e/resume.spec.ts`, `tests/e2e/og.spec.ts`.

**How it was verified**

- **unit test:** `corepack pnpm check` passes: lint, format, type-check, 63 files, 1285 tests, including the two new suites.
  - `og-card.test.ts` parses the real `tokens.css`.
  - `json-ld.test.ts` plants `</script>` in the summary and parses the escaped text back.
- **rules:** `corepack pnpm check:rules` passes.
- **build:** `corepack pnpm check:routes --build --port 3431` passes. A flagged build lists `/`, `/resume` and `/opengraph-image` as static (`○`).
- **design suite:** `corepack pnpm test:design --build --port 3430 --boards-port 4430` gives 219 passed. It ran again after the switch to `next/link`, against a flagged build with `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3100`: 219 passed. Every board's waiver test passed, so `RESUME_LINK` is used on each board and stale on none.
- **browser test:** a flagged build was served by `next start` on 3430, driven through an uncommitted copy of `playwright.config.ts` with the port changed.
  - The whole `tests/e2e/` suite gave 274 passed and 1 failed. The failure is the lanes test that fails on the base too; see below.
  - After the last change, `resume`, `og`, `no-js`, `page`, `smoke` and `ask` gave 61 of 61.
  - `resume.spec.ts` runs with JavaScript disabled at 1440 and 390, and checks the top bar's link to `/resume` with JavaScript disabled.
- **HTML validation:** the built `/resume` (36 KB, sample content only) was posted to the W3C Nu checker (`validator.w3.org/nu/?out=json`). It reported 0 errors and 0 warnings, and 27 info notes about React's trailing slash on void elements.
- **by hand in the browser:** Playwright screenshots with JavaScript disabled show the page and the top bar correctly.
  - `/resume` at 1440 and 390.
  - The top bar of `/` at 1440 (the link before GitHub) and 390 (the link after "ready" on the second row).
- **by hand:** the rendered `/opengraph-image` PNG was viewed and looks correct, with token colours and no signal colour.

**Not verified**

- A link preview of the image on a deployment (W-7), and `metadataBase` on Vercel. Local builds without the origin use Next.js's `localhost` fallback, with its build warning.
- The JSON-LD in a structured-data validator: only its shape was checked, by the tests.

**Found, not fixed**

- #232: `tests/e2e/timeline.spec.ts:357` (the lanes' `ArrowUp` after `End`) is flaky. It failed 4 of 48 times on `batch/b-21` without this change, served from a flagged build on 3430.
- #233: rule 17's check is not built, and `src/components/shell/BootScript.tsx` also uses `dangerouslySetInnerHTML`.
