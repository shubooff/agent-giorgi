### 2026-11-28 — Review fixes for batch m1

The findings of the independent review of `batch/m1` at 23ddfab (pull request #68): 7 **must** and
12 **should**. Branch `review-m1-fixes`, cut from `origin/batch/m1` at 3ab49c6 — three task pull
requests had merged into the batch since the review was written, which matters for two findings
below.

## What was done

**Must 1 — the pnpm install-script allowlist.** The finding's premise does not hold: `permissions`
*is* the setting the pinned pnpm honours. It arrived in pnpm 12.11.0 (the package's own CHANGELOG)
and `package.json` pins 12.23.0. The warning the review quotes comes from the Homebrew pnpm 11.25.0
*launcher*, which validates `pnpm-workspace.yaml` against its own older schema and prints
`[WARN] … not recognized …: "permissions"` **before** it self-switches to the pinned 12.23.0, which
then reads the key and enforces it. `pnpm-workspace.yaml`'s header is rewritten to say that, to say
how to re-prove it, and to drop its stale sentence about `allowBuilds` replacing
`onlyBuiltDependencies` — neither is the key in use, and `permissions` is the only one of the two
that can express `skills: false`.

**Must 2 — rule 7's glow check.** `scripts/check-rules.mjs` read `box-shadow` lengths with
`.match(/-?\d+(?:\.\d+)?px/g)?.slice(2)`, which only ever saw px-suffixed numbers, so
`box-shadow: 0 0 24px …` — the canonical spelling — yielded one match and an empty slice. Lengths
are now tokenised positionally per comma-separated shadow, with a unitless `0` counted as a length
and `var()`/`rgb()` arguments stripped first, and `rem`/`em` taken at 16px. `drop-shadow(` is added
to the `filter` check with the same `backdrop-filter` carve-out.

**Must 3 — a fixture per enforced rule.** Six folders added: `07-glow/` (the two glow spellings and
nothing else, so it reports only while both clauses fire), `10-process-env/`, `11-log-verification/`,
`15-uri-literal/`, `16-loading-file/` (both clauses: a `loading.tsx` and a root `proxy.ts`) and
`22-todo/`. `23-secret/` is gitleaks' fixture and holds a fake `RESEND_API_KEY`.
`tests/unit/rules.test.ts` already ran each folder and asserted its reports exactly — the review's
"only asserts the fixtures folder is non-empty" describes one extra case beside that loop, not the
loop. Three assertions are added instead: every rule the script enforces has a fixture folder (the
list read from the script's own success line, so the two checks that read the repository rather than
`--root` are the only exemptions); every report in a folder carries that folder's own rule number;
and `allowed/` is clean as its own named case. `allowed/` gains the controls the new clauses need —
a hairline `0 1px 2px` shadow, a `backdrop-filter` carve-out, the registry's own URI literals and
each attribute form of the fragment skip. A repository-wide `check:rules` now skips
`tests/fixtures/rules/`, which it had to once a fixture held a bare `TODO`.

**Must 4 — the test-only route's absence.** `scripts/check-no-test-routes.mjs`, wired as
`pnpm check:routes`, asserts over a build made **without** the flag: `NEXT_PUBLIC_E2E` is not
inlined as on, each route under `src/app/e2e/` is prerendered with status 404, no marker from those
pages reaches `.next/static/`, and the running server answers 200 for `/` and 404 for each route.
The route list comes from disk, so a fixture route added later is covered. It refuses to run with
`NEXT_PUBLIC_E2E` set. The claim that the route is *absent* is corrected everywhere it appeared —
the page's own header, spec 00 rule 19, spec 00 section 2, spec 03 (twice), spec 06 section 1 and
its table, spec 08 and spec 09 — to the honest one: the route is built and answers 404.
**Not wired into CI**, because `.github/` branches from `main` and opens into `main` (D-025) and so
cannot ride a batch pull request: issue #73, with the step, its position and its cost.

**Must 5 — rule 15.** `src/app/layout.tsx` takes its title from `registry.config.identity.uri`, and
`/e2e/states` reads its nine URIs from `registry.nodeBySlug(<slug>).uri` by the same slugs its
`data-region` attributes already use. The check is implemented: the four schemes anywhere under
`src/` outside `src/lib/content/registry.ts`, matched with comments removed so the headers
documenting the rule do not report themselves. No carve-out was written for the sheet.

**Must 6 — `corepack pnpm check`.** `check` chained four bare `pnpm` calls, which under Corepack
resolve to the Homebrew pnpm 11.25.0 and refuse (`pnpm does not switch versions when running under
corepack`). It now chains them with `node --run`, so no nested package-manager call has to resolve
and the script behaves the same either way. `lefthook.yml` needed nothing: every job already goes
through `corepack pnpm` and none nests. CI needs nothing: `ci.yml` already runs the four steps
separately.

**Must 7 — `@theme inline` self-references.** Deleted, and the reason written into the block's
comment. The review found two (`--color-grid-dot`, `--color-grid-crosshair`); there were **seven** —
the five `--radius-*` entries are the same defect, because Tailwind's radius namespace is already
`--radius-*`. None of the seven is read by a utility class; all seven tokens are read directly as
`var(--…)` by `globals.css` and `components.css`.

**Shoulds fixed.** 8 (rule 7's fragment carve-out removes the attribute *value* from the line, not
the line, with every form in the control and a positive case in `07-raw-colour/`); 9 (both
hard-coded `rgb(9, 10, 12)` assertions compare against the resolved value of `--color-bg-canvas`
instead); 11 (the dock note is `aria-hidden`, so a `textbox`'s value no longer contains its own
description, and the redundant `aria-readonly` is gone — the pinned preview carries neither);
12 (`check-secrets.mjs` tests for the `[[allowlists]]` stanza, not for the word `[allowlist]` in the
file's own prose); 13 (`.gitleaks.toml` no longer allowlists itself, so every rule runs over the
scanner's configuration, and the `23-secret/` fixture it allowlists now exists); 14 (spec 00
section 1 and `AGENTS.md` now describe the two design `--check` jobs that pre-commit really runs);
15 (`tests/unit/content.test.ts`'s tautological re-parse of `registry.items` is replaced by two
negative cases against `parseContentEntries`); 16 (spec 06 section 1 no longer promises a two-build
assertion `tests/e2e/strip.spec.ts` cannot make); 19 (`@axe-core/playwright` pinned exactly).

**Shoulds not fixed.** 10 → #74. 17 → answered: already fixed on the current batch head, which the
review did not see — `useShellRun` reads `useAgentPhase()` and `useRunSource()` since #67 and #70
merged, and `runAttrForPhase` has a real caller. 18 → #75.

## How it was verified

Every claim below was run on this machine (macOS arm64, Node 24.20.0, pnpm 12.23.0 via Corepack).

- **Must 1 — by hand, twice, in a throwaway directory** holding this project's `permissions` block,
  `packageManager: pnpm@12.23.0` and one dependency with an install script (`esbuild@0.25.0`).
  With the key as written, `corepack pnpm install` **refused the unlisted build script**:
  `Error: ERR_PNPM_IGNORED_BUILDS … Ignored build scripts: esbuild@0.25.0`, and the install failed.
  With the key misspelled to `permissionz`, pnpm 12.23.0 refused the whole install with
  `ERR_PNPM_UNRECOGNIZED_WORKSPACE_SETTINGS … (did you mean "permissions"?)` — so an unrecognised
  key here is an error and cannot fail open, which is the opposite of the finding's concern. Under a
  bare `/opt/homebrew/bin/pnpm install` the 11.25.0 warning printed **and** the build script was
  still refused, which is what identifies the warning as the launcher's. `corepack pnpm install
  --frozen-lockfile` over the repository prints no such warning.
- **Must 2 — by hand, old against new.** `git show origin/batch/m1:scripts/check-rules.mjs` run
  over the new `tests/fixtures/rules/07-glow/` exits **0** and reports nothing; the fixed script
  reports both lines and exits 1. That folder holds nothing else that trips rule 7, so it fails the
  unit suite if either hole reopens.
- **Must 3 — unit test** (`tests/unit/rules.test.ts`, 12 cases) and by hand: `check-rules.mjs
  --root` over each of the ten folders, checking the reports one by one. `allowed/` exits 0 with no
  report. The `23-secret/` key was checked against the scanner rather than assumed: the pinned
  gitleaks 8.30.1 over that folder reports `generic-api-key` and exits 1. AWS's own
  `AKIAIOSFODNN7EXAMPLE` was **not** reported, which is why it is not the fixture.
- **Must 4 — by hand, both ways.** Against the flagged build `pnpm test:e2e` leaves behind,
  `pnpm check:routes` fails four of its six assertions (`GET /e2e/states answers 404 (was 200)`
  among them). Against `env -u NEXT_PUBLIC_E2E pnpm build`, all six pass. The two build-artefact
  markers were measured on Next 16.4.6 before being relied on: a flagged build holds
  `NEXT_PUBLIC_E2E:"1"` in three chunks under `.next/` and no `status` key in
  `.next/server/app/e2e/states.meta`; an unflagged build holds neither the inlined flag nor a
  missing status — `"status": 404`.
- **Must 5 — script.** `grep -rnoE '(agent|memory|tool|eval)://[a-z0-9-]+' src/` returns nothing,
  where it returned ten hits. `check:rules` reports rule 15 over `15-uri-literal/` and not over the
  registry's literals in `allowed/`.
- **Must 6 — by hand.** `corepack pnpm check` exits **0** (it exited 1 with no step run);
  `pnpm check` exits 0 as well. Both run all four steps.
- **Must 7 — by hand in the browser**, against `next start` over an unflagged production build, the
  same measurement the review made: `getComputedStyle(document.documentElement)` gives
  `--color-grid-dot: #15181d`, `--color-grid-crosshair: #1b1f26`, `--radius-node: 12px`, and
  `main#shell`'s computed `background-image` is
  `radial-gradient(rgb(21, 24, 29) 1px, rgba(0, 0, 0, 0) 1px)` — unchanged. The built stylesheet now
  holds exactly one declaration per token (`--color-grid-dot:#15181d`), where it held the
  self-reference inside `@layer theme` as well.
- **Should 8 — by hand.** The new line in `07-raw-colour/src/lib/palette.ts` — an `href` and a
  `style="color:#ff0000"` on one line — is reported; `allowed/src/lib/links.ts`, with the fragment
  in each attribute form, is not.
- **The gates.** `corepack pnpm check` exits 0: oxlint clean, oxfmt clean on 145 files,
  `tsc --noEmit` clean, **341 unit tests in 16 files pass**. `corepack pnpm build` succeeds and `/`
  prerenders. `corepack pnpm test:e2e` — **17 Playwright tests pass**, Chromium, including the two
  axe cases and the two rewritten canvas-colour assertions. `corepack pnpm check:rules` passes.
  `corepack pnpm check:secrets` passes (gitleaks 8.30.1, 38 commits, no leaks) and still prints
  "(repository allowlist applied)", now because the stanza is there.

## Not verified

- **`pnpm check:routes` has never run in CI.** It is in no job; issue #73 wires it. Its cost there
  is stated from the local measurement (about 4 seconds against an existing unflagged build, which
  the `browser` job already makes) and not from a CI run.
- **`check:routes`' `.next/static/` marker assertion has not been seen to fail.** It passes over a
  flagged build too, because the sheet is server-rendered and its text never reaches a client
  chunk. The other five assertions do fail over a flagged build. It is kept as a guard against the
  sheet's text being bundled, not as a check with a demonstrated failing case.
- **The design boards.** No board was run (`pnpm test:design` is still a stub). Three changes are
  visible or near-visible and were not compared against a board: the dock note's `aria-hidden` and
  dropped `aria-readonly` (no rendered text or style changes), the `@theme inline` deletions (proved
  equal at runtime instead, above), and `/e2e/states` reading its URIs from the registry (the same
  strings).
- **No `pnpm check:content` run is claimed.** It is release-only and in no composed script, and this
  branch changes nothing it reads.
- **pnpm's behaviour on another machine.** Must 1 and must 6 both turn on which pnpm launcher is
  first on `PATH`. Everything above was measured with Homebrew pnpm 11.25.0 first on `PATH` and
  Corepack 0.35.0 beside it. CI enables Corepack and never sees the 11.x launcher.
