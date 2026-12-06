# 2026-12-06 — #260: a live run plays like a replay

Branch `260-live-run-presentation`, cut from `batch/b-26` at `b22c665`. The owner reported, after live runs on the local endpoint, that the answer started before the board had finished, that the drawer grew while the answer typed, and that the run timeline mostly showed plan and compose. Five real model runs were made, with the owner's key through a link to the main checkout's `.env.local` that the owner created in this worktree (never read here, removed at the end); every other run in this session played recorded or captured events.

## What was found

Each live run was compared with the replay of the same query, sampling every frame (run state, gate, loop, tools, drawer state and height, the answer line, cards, timeline rows and bars, the meta line), with screenshots and videos (kept outside the repository).

1. **The drawer opened mid-run.** The model's cards arrive with its first step's tool results (spec 04 §3.1), seconds before its answer; the boards' fixture puts them at the end. The answer ticket's landing at the first card opened the drawer (D-055, review of b-11 finding 1), which then covered the board for the last 4 to 5 s of a 12 s run while the gate, the loop and the timeline still played.
2. **The open drawer grew as the answer typed**, one line at a time (372 → 444 px at 1440), because the drawer fits its panel and the line wrapped as it typed.
3. **The answer types on after `run-finish`** for 5 to 7 s at `type-char`. Kept: it now types in a drawer that no longer moves.
4. **The timeline's tool and context bars are slivers**: the model plans and composes for seconds and calls its tools for tens of milliseconds (plan 15 %, compose 64 %, the two tool bars 3.5 % and 0.06 % of the axis). Filed as #265 for the owner: every width is measured time (rule 3), and showing them better is a design choice.
5. A recorded trace (`traces/projects.json`) played as a live stream at its measured pace was the same, frame by frame, as its replay: the live path plays the events as a replay does; the problems are the real runs' shape, and the recorded traces (real runs, D-074) have them on replay too.
6. Not a difference: the meta line seemed to step back for one frame when a live clock was set again. The sampler read the page in an animation frame callback, before the stage's own; read after each frame has painted, it never goes back, with or without a change. Nothing was changed for it.

## What was done

- **D-079.** The drawer opens at the run's end (`run-finish` or `awaiting-approval`) and at nothing before it; the answer ticket still flies at the first card and lands on the closed drawer. The UI store's `answerArrival` seam, `drawerOnAnswer` and the ticket's `done` callback are removed. The answer line reserves its whole text's room while it types (`TypedText`'s `reserve`, the rest `aria-hidden` and `visibility: hidden`), so the open drawer keeps one height. Specs 02 §9.2 and §11.2, 03 §5.1, 07 §4.1 (the first `block` and `text-delta`), 09 §7.2 (`answer`).
- **A captured live response**, `tests/fixtures/live/fit-stream.json`: every line the page read from the local endpoint for "Is he a fit for a tech lead role?" and when it read it. In a folder of its own, because `tests/fixtures/` holds exactly the named fixtures of spec 03 §9.1.
- **`tests/e2e/live-presentation.spec.ts`**: the captured response at the pace it arrived (1440, and under reduced motion), and `traces/roles.json` arriving in bursts at its step boundaries three times slower (1440, 820, 390), served at the page's own `fetch` so the body arrives over time. Each painted frame is checked: the drawer closed while the run plays, one height once open while the answer types, every timeline lane at the end, the meta line never going back, and the live run's sequence of visible stages equal to the same recording's replay from its tool card.
- Unit tests: `tests/unit/live-fixture.test.ts` (the captured response is one valid live run in order, with its cards before the model's last step), `tests/unit/typed-text.test.ts`, and `tests/unit/drawer.test.ts`'s moves over the captured run. `tests/e2e/motion.spec.ts`'s answer-ticket test now also checks the drawer stays closed while the run plays; `tests/unit/store.test.ts` drops the arrival.

## How it was verified

- The new e2e tests against a flagged local production build of the branch (port 3013, `playwright.config.ts`'s settings with the port moved, a local config not committed): before the drawer change, four of five failed on the drawer open while running (from 7022 to 18538 ms in the burst run); with the drawer change and without the reserve, the open drawer grew 372 → 444 px (the captured run) and 420 → 468 px (the bursts); with both, all five pass.
- Two real runs after the change on `next dev` (`fit` at 1440, the AI-projects question at 820): the drawer was closed in every frame while the run played and kept one height once open.
- `corepack pnpm check` and `corepack pnpm check:rules`: pass. The full e2e suite, `test:design --build` and `check:routes --build`: see the pull request.

## Not verified

- A deployment; a phone with a real stream (390 ran only with the recorded bursts); a screen reader on the reserved line (its accessible text is the `sr-only` copy, as before).

## Model runs

Five of the six allowed: three before the change (`projects` and `fit` at 1440, the AI-projects question at 820), two after.
