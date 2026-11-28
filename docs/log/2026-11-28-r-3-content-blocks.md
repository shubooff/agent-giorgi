# 2026-11-28 · R-3 · Content blocks

Issue #25, into `batch/m1`, on top of R-2 (#24).

## What was done

One component per block in `src/components/stage/blocks/`, each taking exactly its block type and
reading nothing from the registry and nothing from the store (D-003). `BlockView` is the exhaustive
switch over the union's discriminator, so a block added later without a component is a type error.

- **`AdrCard`** — a `tablist` of the two variants' own labels per ADR. **Both panels are always
  drawn**, stacked in one grid cell, so the card's height is the taller of the two and switching
  tabs changes no size at all. `data-hidden` rather than the `hidden` attribute, because Tailwind's
  base layer sets `[hidden] { display: none !important }` and would collapse the box; the shorter
  variant's cost line sits at the bottom of the reserved cell rather than leaving a hole.
- **`StackMatrix`** — a row group per category, the category as a group **header row** rather than a
  fourth column: at 472px four columns left the "why" column about 100px wide and unreadable, which
  the screenshots showed. `depth` is a word in a cell, never a bar.
- **`TopologyCard`** — the cluster, its items and the measured `durationMs`. It prints the cluster's
  **id**, not its `memory://` URI: rule 15 keeps URI literals in the config and the registry, and a
  block reads neither.
- **`RepoCard`** — rows with the language, stars and `pushedAt`, and `fetchedAt` as `cached <time>`.
  A null description or language renders as nothing, never as a dash.
- **`SequenceDiagram`** and **`CodeCompare`** — the two version 2 blocks of spec 11 §7, which has
  **not landed on this batch**. Their shapes match what that spec describes, so R-7 can adopt them:
  `sequence-diagram` is the ADR's own `sequence` (lanes, and steps as lane indexes with a label);
  `code-compare` is the two variants' own `code` with their labels and the ADR's `codeLanguage`.
- **`RunWaterfall`** — not a block: the run's own calls from `useCalls()`, one bar per call, placed
  at its recorded start offset and sized by its recorded `durationMs`. The geometry is pure, in
  `src/lib/stage/waterfall.ts`.

Schema and content: `AdrVariantSchema` gained an optional `code`, `AdrSchema` an optional
`sequence` and `codeLanguage`, and `UiBlockSchema` the two new members. `adr-001` gained a cache
invalidation sequence and the naive and enterprise handlers. Two pure builders,
`sequenceBlockFor` and `codeCompareBlockFor`, sit beside `blockFor` rather than in it: that map is
keyed by tool and `search_adrs` already owns `adr-card`.

`/e2e/states`'s hand-written Blocks section was replaced by the real components, rendered from the
sample corpus through the real tools and the real builders.

## How it was verified

- **Unit test.** `corepack pnpm check` green — 383 tests, including the new
  `tests/unit/waterfall.test.ts` (every bar's left and width compared with `tests/fixtures/
  adr-run.json`'s own offsets, plus a call that never returned, an errored call, no `totalMs`, and
  no calls) and `tests/unit/v2-blocks.test.ts` (both blocks parse against `UiBlockSchema`, every
  step names a lane that exists, and a decision missing any of the three fields produces no block).
- **Browser test.** `corepack pnpm exec playwright test` against a local production build with
  `NEXT_PUBLIC_E2E=1` — 43 passed, 10 of them the new `tests/e2e/blocks.spec.ts`: one of every
  block on the sheet, exactly one `SAMPLE` tag per sample-built block and none on the repo card, a
  group per category with a labelled depth cell, a lane per participant and an arrow head per step,
  both labelled code sides, no serious axe violation on any block, the ADR card's box unchanged
  across a tab switch, one waterfall bar per call inside its track with the axis at the run's own
  `totalMs`, and no horizontal overflow in the stage at 1440 or 390.
- **By hand in the browser.** `pnpm exec agent-browser` at 1440×900 against that build, region by
  region. Three things it found and this branch fixed: the stack matrix's "why" column was
  unreadable at four columns; the `SAMPLE` tag painted over long card titles; and the topology
  card's id column pushed its row past the stage at 390. A fourth, the ADR card's reserved height
  leaving a hole under the shorter variant, is now the cost line pinned to the bottom of the cell.
- **Local-only checks.** `corepack pnpm build`, `corepack pnpm check:rules`,
  `corepack pnpm check:routes` (over a flagless build) and
  `corepack pnpm check:content --allow-samples` all pass.

## Not verified

- **GitHub Actions did not run.** No workflow run was created for this branch or for R-2's, and
  none has been created for any branch in this repository since 17:43 UTC, although the workflows
  are active and other branches ran before then. The pull request level was run locally instead,
  as spec 10 §6 says to.
- No design board comparison: F-7 (#7) has not drawn the block boards yet.
- The contact card is not rendered: `BlockView` returns nothing for it, and R-4 (#26) fills it in.
- Chromium only; no Firefox, Safari or screen-reader pass.
- `repo-card`'s row on the sheet is a hand-written shape, because `inspect_github` arrives with
  A-7 (#33) and there is no tool to build one from yet.
