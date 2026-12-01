### 2026-12-01 — B-2 Port the scaffold, tooling and hooks to main

Issue #95, branch `b-2-port-scaffold`, into `batch/b-2`.

## What was done

- **Ported unchanged from `archive/batch-m1`:** `package.json` (Next.js 16.4.6, React 19.3, Zod 4.6, Zustand 5, Tailwind CSS 4.3, TypeScript 7, oxlint, oxfmt, Vitest 5, Playwright 1.65, agent-browser 0.45, lefthook 2.2.4, pnpm 12.23.0 through Corepack), `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.nvmrc`, `next.config.ts` (React Compiler, typed routes), `postcss.config.mjs`, `.oxlintrc.json`, `vercel.json` (only `main` and `batch/**` deploy), `.gitleaks.toml`, `scripts/check-secrets.mjs`, the `.gitignore` additions (`qa/`, `.cache/`).
- **Ported and adapted:**
  - `src/env.ts`: `CONTACT_TO` optional and validated with `z.email()`; `GITHUB_TOKEN`, `NEXT_PUBLIC_RUNTIME_LABEL` and the `runtimeLabel` export removed (spec 06 §1). `.env.example` matches.
  - `src/app/layout.tsx`: no registry yet, so a plain title instead of the agent's URI (rule 15); the Geist fonts stay.
  - `scripts/check-rules.mjs`, per spec 00 §4.3: rule 2 on `src/lib/run/store.ts` and the UI store `src/lib/ui/store.ts` (may call `.setState(`, may not import `src/lib/run/` or the event schema); rule 7 with one carve-out (`tokens.css`), the dot-grid and backdrop-filter carve-outs removed; rule 9 with the graph, canvas and chart list plus `<canvas` and `getContext(`; rule 15 on `agent://` and `eval://` only; rule 19 on `src/lib/replay/fixture-states.ts`. `.claude/worktrees/` is skipped, since it holds other checkouts.
  - Fixtures: `02-store-setter/` rewritten for the run and UI stores (self-contained, so it typechecks); `07-glow/carve-outs.css` holds the two removed carve-outs; new `09-canvas/`; `15-uri-literal/` has both schemes; `19-fixture-leak/` renamed `19-state-leak/`; `allowed/` gained the run store, the UI store, `fixture-states.ts` and the dropped `memory://`/`tool://` schemes as controls. `tests/unit/rules.test.ts` no longer exempts rule 9.
  - `scripts/check-no-test-routes.mjs`: asserts `/?state=answer` serves the same page as `/`, and greps `.next/static/` for `tests/fixtures/` and every fixture name.
  - `scripts/design-source.mjs`: hashes all of `design/source/`, `--record` keeps the other keys of `source.json`, `--check` passes while `design/source/` does not exist (B-6 pins it).
  - `tests/unit/env.test.ts`, `tests/e2e/smoke.spec.ts` (served, `x-nextjs-cache: HIT`, Geist variables), `vitest.config.ts`, `playwright.config.ts`, `lefthook.yml` and `.oxfmtrc.json` (no `design/prototype`; lefthook's format job excludes `docs/**` to agree with oxfmt), `tsconfig.json` (excludes `.claude`).
- **Written new:** `src/app/page.tsx` (an empty `<main data-region="board">` with `dynamic = "error"`, so a dynamic `/` fails the build), a minimal `src/app/globals.css` (Tailwind and the reduced-motion rule).
- **Stubs:** `check-content.mjs` (exits 1 until B-4), `design-tokens.mjs` (`--check` passes only while no generated token file exists; U-1 ports the generator), `design-suite.mjs`, `record-trace.mjs`.
- **Hooks:** `corepack pnpm install` in the main checkout. `.git/hooks/pre-commit` and `pre-push` now name `/Users/giorgi.shubitidze/Projects/portfolio/node_modules/...`; before, they named a removed `/private/tmp/.../scratchpad/handoff/` checkout.
- `AGENTS.md`: the Commands section lists the eighteen scripts and the hooks; worktrees install with `--ignore-scripts`. `next dev` appended its block, committed.

## How it was verified

All on this machine, against the branch's working tree, with Node 24.20.0 and pnpm 12.23.0:

- `corepack pnpm check`: lint, format check, type-check and 25 unit tests passed (unit test: `tests/unit/env.test.ts`, `tests/unit/rules.test.ts`). About 1 s.
- `corepack pnpm check:rules`: passed. Each fixture folder was also run by hand with `--root` and reported exactly its rule.
- `corepack pnpm build`: passed, `/` listed as `○ (Static)`. Next.js loaded `.env.local` itself; nothing reads it at build.
- `corepack pnpm test:e2e`: browser test `tests/e2e/smoke.spec.ts`, Chromium, Desktop Chrome viewport, against a local production build: 1 passed.
- `corepack pnpm check:routes --build`: every check `ok`.
- `corepack pnpm check:secrets`: no leaks over the full history (68 commits, about 3 s with the first download). The pinned gitleaks still reports the `23-secret` fixture (exit 1).
- `ruby .github/check-workflows.rb`: every check passed. `.github/` is unchanged.
- `next dev`: `GET /` answered 200, by curl, not by hand in the browser.
- The commit ran the lefthook pre-commit hook without `LEFTHOOK=0`, and the push ran pre-push.

## Not verified

- CI on the pull request: not waited for.
- `scripts/write-version.mjs` and the version step of `build`/`prepare`: not built; spec 00 §2 gives them to U-11.
- `design:source --record` on real pinned files: not verified, since `design/source/` does not exist yet.
