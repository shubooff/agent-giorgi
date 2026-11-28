# 2026-11-28 · R-2 · Artifact stage

Issue #24, into `batch/m1`.

## What was done

`src/components/stage/StageSlot.tsx` stopped being an empty `aside` and now renders
`ArtifactStage`, which is the stage of spec 03 §3 and spec 07 §3.10:

- It opens **when the output becomes active** — the first `block` event — rather than at
  `run-finish`. The contact run puts its form on the stage while the run is still awaiting a
  decision, so `run-finish` is the wrong trigger. Spec 03 §3 was changed to say so.
- `data-stage` is written on the stage root and on the app root. The stage does nothing to the
  graph; the camera reads the attribute (D-026).
- The open and close movement is the project's one `motion` spring, with the generated
  `motion.spring.stage` parameters and `transform` as the only animated property. Under reduced
  motion the transform is set directly and no animation object is created.
- Desktop: a `complementary` landmark, never a modal, never a focus trap. Phone: a bottom sheet at
  72% of the viewport, a modal `dialog`, focus trapped while open.
- Focus moves to the heading on open and to the approval's primary button while an approval is
  pending; `Esc` closes and returns focus to whatever opened it, and does nothing at all while an
  approval is pending.
- The header carries the question, the run's `queryId` as a tag and the verdict line; the footer
  carries `run-finish`'s own totals through a new `runFinishTelemetry`. The narrative comes from
  `text-delta` through the stage's own store, because that event never reaches the graph (rule 2).

Two things outside `src/components/stage/`:

- `src/app/globals.css`: `.shell` is `overflow: clip` rather than `hidden`, so a parked drawer
  cannot be scrolled to.
- `src/app/components.css`: one marked block appended at the end, `BEGIN: stage and block rules`,
  holding what the pinned design bundle has no cell for. Nothing above the marker was touched.

`motion@14.14.0` was added, pinned exactly.

**The design QA's rulings, applied in the same branch.**

- **P10.** The stage and the graph's shift are one move. The stage exports the seam rather than
  animating the graph: `data-stage` on the app root, an `ag:stage-move` `CustomEvent` dispatched
  there the moment the spring starts, and `STAGE_SPRING` as the configuration both sides pass.
- **P11, P12.** Nothing in the stage uses `--color-text-faint` for text a reader needs, and every
  element the appended CSS block styles has its user-agent margin reset.
- **P13.** The stage's z-index is above the dock's.
- **P14.** The sheet has a defined layout from 360 up, and between 768 and 1099 the dock gives the
  stage's width back so the two never overlap.

**Reaching a run state.** `/?fixture=…&pause=…` still plays nothing: `FIXTURE_MODULES` is empty
because importing `tests/fixtures/` from app code ships it, which is R-1's open question. So
`/e2e/states` — the other test-only route, not a third one — grew a `?stage=<name>` half that plays
a scripted event list into the real stores and the real stage. The `adr` list mirrors
`tests/fixtures/adr-run.json` event for event so the assertions move to the fixture route unchanged
when it works.

## How it was verified

- **Unit test.** `corepack pnpm test` — 371 tests, all passing, including the new
  `tests/unit/telemetry.test.ts` for `runFinishTelemetry` (a `null` token count renders as an empty
  side of the pair; a real zero renders as a zero).
- **Browser test.** `corepack pnpm exec playwright test` against a local production build made with
  `NEXT_PUBLIC_E2E=1` — 16 of them the new `tests/e2e/stage.spec.ts`, all passing, including the
  four for the design QA's rulings: no text in the stage under 9px, clipped, or on `text-faint`;
  the stage's z-index above the dock's; the dock's right edge moving by the stage's width at 900px
  wide; and the sheet measured at 360, 390 and 767. The rest: the
  stage opens with the run's header, tag, verdict line, narrative and footer; it is a
  `complementary` landmark that `Tab` leaves; it settles at `matrix(1, 0, 0, 1, 0, 0)` inside
  `motion.duration.stage-settle-cap`, measured by polling the computed transform rather than by
  waiting for the animation list to empty; `Esc` closes it and focus returns to the trigger; the
  parked drawer leaves `shell.scrollLeft` at 0 with `overflow-x: clip`; axe finds no serious or
  critical violation inside the open stage; under `reducedMotion: "reduce"` no animation targets the
  stage; at 390×844 it is a `dialog` with `aria-modal`, 72% of the viewport tall, and `Tab` cycles
  inside it; `Esc` and the close button both do nothing while an approval is pending.
- **By hand in the browser.** `pnpm exec agent-browser` at 1440×900 against the same build, on
  `/e2e/states?stage=adr`: the drawer sits at the right edge at 520px with the question, the
  `ADR-TRADEOFFS` tag, the green verdict line, the narrative and `2182ms · 2411/ TOK · 3 STEPS ·
  stop`. Screenshot kept outside the repository.
- `corepack pnpm check` (lint, format, typecheck, test) and `corepack pnpm build` both green.

## Not verified

- The stage has not been seen with blocks in it: `BlockView` is R-3 (#25) and the body renders the
  narrative only.
- The phone sheet was checked at 390×844 in Chromium only, and by measurement rather than by eye.
- No screen-reader pass; that is R-6's.
- The prototype comparison was structural (its CSS rules were copied) rather than a side-by-side
  screenshot; R-3 does that one, when there is something in the body to compare.
