# 2026-12-05 — W-4 · Performance budgets (#125)

Branch `125-performance-budgets`, cut from `batch/b-22` at `2068e76` (the status commit after batch b-21 reached `main`).

## What was done

- **The budgets, measured and set** (spec 09 §9, D-071): lab mobile LCP ≤ 2.0 s and CLS ≤ 0.05, as ARCHITECTURE §10 had them; the JavaScript of `/` ≤ 760,000 bytes uncompressed (local build and deployment) and ≤ 240,000 bytes transferred (deployment), about 5 % over the larger measurement. The byte budget is on the uncompressed size because the transferred size depends on the server's compression (below), while the uncompressed size is the same in both places.
- **`node scripts/perf-budget.mjs`**, not a package script (spec 00 §2's eighteen stay the whole set): reads the prerendered `/` from an unflagged `.next/` and sums the scripts the document loads, less the `noModule` polyfills; refuses a flagged build; `--build` builds unflagged first; `--url <origin>` runs the pinned Lighthouse 13.6.0 three times (mobile preset, simulated throttling, performance only) and judges the medians; `--serve --port <n>` does the same over a local `next start`, labelled local; `--out` keeps the reports; exits 0, 1 (over or not measured) or 2 (bad argument). The numbers and the pure parts are in `scripts/perf-budget-core.mjs`.
- **`tests/unit/perf-budget.test.ts`** (31 tests): the arguments, the scripts read from a document of Next's shape, the median, the Lighthouse report's Zod schema (a malformed report is refused), the verdict (equal is within), the exit code 2 before anything runs, and that spec 09 §9's table carries the module's numbers.
- **Documents**: spec 09 §9 (new), the §2 performance row and its note, the header's decisions; ARCHITECTURE §10; spec 10 §4's "not in CI yet" line; the `qa-pass` skill's step 3 now runs the script; D-071.

## How it was verified

All on 2026-12-05, on this branch at `2068e76` plus this change, Chromium from Playwright (Chrome for Testing, `chromium-1255`), Lighthouse 13.6.0 from `node_modules`.

**Local production build** (unflagged, `corepack pnpm build`, `next start` on 127.0.0.1:3510; version tag `untagged`, `NEXT_PUBLIC_SITE_ORIGIN` unset):

- Bytes read from `.next/` by the script: 9 scripts, **721,244 bytes uncompressed**, 218,628 gzip -9, 188,188 brotli 11. The document names 10 `<script src>`; the tenth is the `noModule` polyfill chunk, which Lighthouse also shows the browser does not load.
- Lighthouse by hand, three runs (`--only-categories=performance`): LCP 906, 903, 903 ms; CLS 0 each; TBT 9 ms each; score 1.00; scripts 222,737 bytes transferred (gzip from `next start`), 721,244 uncompressed, each run.
- Lighthouse through the script (`--serve --port 3510`), three runs: LCP 0.91, 0.90, 0.90 s; CLS 0.000; 222,737 / 721,244 bytes each run. Medians: LCP 0.90 s, CLS 0.000. All within budget, exit 0. A local number, not the budget's.

**Production alias** <https://agent-giorgi.vercel.app/>, which serves batch b-21 (`main`'s Vercel status is green at `2068e76`; its chunk names differ from the local build's, being another build; the preview deployments are behind Vercel Authentication, so the alias stands in for them, as in U-14):

- Lighthouse by hand, three runs: LCP 906, 927, 1069 ms; CLS 0.0043 each; TBT 7.5, 45, 7 ms; score 1.00; scripts 227,076, 227,050, 227,076 bytes transferred, 721,756 uncompressed each run.
- Lighthouse through the script (`--url https://agent-giorgi.vercel.app`), three runs: LCP 0.95, 0.97, 0.93 s; CLS 0.004 each; 227,074, 227,076, 227,074 bytes transferred, 721,756 uncompressed. **Medians: LCP 0.95 s, CLS 0.004, 227,074 bytes transferred, 721,756 uncompressed.** All within budget, exit 0.
- U-14's figures on the same alias two days earlier (b-16): LCP 0.94 s, CLS 0.004, 222,019 bytes transferred, 709,193 uncompressed. Batches b-17 to b-21 added about 12,600 bytes uncompressed.

**The script's own paths**: a flagged build (`NEXT_PUBLIC_E2E=1 node --run build`) is refused with exit 1; `--build` then rebuilt unflagged and passed (721,244 bytes); `--bogus` and `--runs=nope` exit 2; `--serve` leaves no server listening on its port afterwards. With spec 09's 760,000 changed to 770,000, the agreement test failed, and passed again once restored.

**Checks**: `corepack pnpm check` (lint, format check, typecheck, 1,364 unit tests in 69 files) and `corepack pnpm check:rules` pass.

## Not verified

- A preview deployment: behind Vercel Authentication; the production alias was measured instead (spec 09 §8).
- Lighthouse's own run-to-run noise beyond three runs, other machines, and any field data.
- Whether a dynamic import ever loads a chunk the `.next/` count misses: none did on 2026-12-05 (the two uncompressed figures agree to 512 bytes, the deployment's build environment).
- The byte budget in CI: not wired (a `.github/` task, #239).

## Deferred

- Wiring `node scripts/perf-budget.mjs` into CI's `browser` job after the unflagged build: a `.github/` task outside the batch, filed as #239 (Kind Bug, Area CI, Origin Found, Todo in milestone W).
