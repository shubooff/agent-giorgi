### 2026-12-03 — U-7 Drawer and the Answer tab (and #157)

**What was done.**

- **The answer accumulator**, `src/lib/run/answer.ts` (spec 02 §9.3, D-045 item 1).
  - It keeps the run's text by the step that was open when it arrived, the cards with their `seq`, and every `text-delta` and `block` in order.
  - It resets on another run's `runId`. Readers pass the current `runId`.
  - `createRunStore`'s `onAnswer(event, run)` feeds it, and the provider owns one per page.
- **Selectors** in `src/lib/run/selectors.ts`:
  - `thinkLine(state, idle, answer)`: the step's text while running (D-045 item 2);
  - `answerPane` (welcome, composing, refused, error, answer);
  - `answerSources`, `drawerStatusParts` and `traceCount`.
  - `store.ts` gains their hooks and two transition subscriptions.
- **The drawer island**, `src/components/drawer/DrawerTabs.tsx`. It renders the whole drawer:
  - the tablist with roving `tabindex`, the arrows, Home and End;
  - the status line with its `ok` and `bad` parts, the toggle and the four panels.
  - It opens and closes from the UI store, records the opener and restores focus.
  - Esc and a click outside close it, only where the toggle shows.
  - It measures `--drawer-h` always and writes it itself (D-045 item 5).
  - Run moves are pure functions in `src/lib/ui/drawer.ts`: `drawerOnRun`, `drawerOnCards`, `tabForKey` and `drawerHeight`.
  - `Drawer.tsx` stays a server component that builds the panels.
- **The Answer tab**:
  - `AnswerPane.tsx` is the island;
  - `answer-views.tsx` holds the views, with no hooks: the skeleton, the cards by kind with their kind and tool, the sources, the follow-ups, a refusal's failing checks, and the error.
  - The words are `ui.answer` in the config and spec 01's `UiSchema` (D-045 item 9).
- **`drawer.css`**:
  - the open state, and the closed panels hidden after the transform;
  - the three columns' dim by `:has()`;
  - the cards' `card-land` stagger, the skeleton, the sources, the figures, the tags and the level list.
- **The state route** applies the preset's UI again after the fixture plays (`fixture-states.ts`, D-045 item 8).
- **#157, at the orchestrator's request.** `useLanes()` reads the accumulator's events of the current run and ticks them on the events row. `/e2e/states` feeds an accumulator per played run, for its think lines and its timelines. The merge of `batch/b-8` (U-6) into this branch carries the wiring.
- **`design/manifest.ts`**:
  - three drawer waivers (D-045 item 5);
  - the phone drawer and agent regions re-pointed to #111;
  - these regions flipped to `enforced`, each at 1440 and at 820 (60 in all):

    | Board | Regions flipped |
    |---|---|
    | idle | drawer |
    | welcome | context, ask, gate, agent, timeline, tools, drawer |
    | running | agent, timeline, drawer |
    | answer | context, ask, gate, agent, timeline, tools, drawer |
    | trace | context, ask, gate, agent, timeline, tools |
    | mcp | context, ask, gate, agent, timeline, tools |

  - The welcome, answer, trace and MCP boards at both widths went from `pending` to `active`.
- **Docs.**
  - D-045.
  - Spec 02 §4.2, §7.2, §8, §9.1 and §9.3.
  - Spec 03 §5.1, §6 and §9.2.
  - Spec 01's `UiSchema` line.
- **Tests.**
  - Unit: `tests/unit/answer.test.ts` and `tests/unit/drawer.test.ts` are new; `selectors.test.ts` and `fixture-states.test.ts` are extended.
  - Browser: `tests/e2e/answer.spec.ts` is new; `tests/e2e/drawer.spec.ts` gains 12 tests; `states.spec.ts` checks each preset's drawer and selected tab; `timeline.spec.ts` ticks the answer channel.
- **Existing tests changed to fit.**
  - `states.spec.ts` selects tool cards as `.tool[data-tool]`, because the answer cards carry `data-tool` as the boards do.
  - `page.spec.ts` checks that the closed drawer's bar, not its whole box, ends at the viewport.

**How it was verified.**

- **unit test**: `corepack pnpm check` passes: lint, format check, typecheck and 508 Vitest tests. `check:rules`, `design:source --check` and `design:tokens --check` pass.
- **browser test**: `corepack pnpm test:e2e` (Chromium, local production build with `NEXT_PUBLIC_E2E=1`): 108 tests pass. The new ones, at 1440 × 900 and 820 × 1180 unless named:
  - **the tablist**: roles, the arrows, Home, End and roving `tabindex`;
  - **axe** (`@axe-core/playwright`) on the drawer closed and open, and on the answer pane once its cards have landed;
  - **opening and closing**:
    - the toggle opens and closes by `transform` only, to a height between 260 px and the cap;
    - `aria-expanded` follows, focus moves to the tab and back to the opener;
    - Esc closes it, but not from the ask box;
    - a click on a control leaves it open, and one on the board's empty space closes it;
    - Tab leaves it;
  - **the dim**: 0.5 on every column region while open, never on the drawer;
  - **reduced motion**: nothing animates, and it opens and closes at once;
  - **390 × 844**: in the flow, no toggle, the tabs switch, Esc does nothing, no dim;
  - **the Answer tab, from the fixture files**, every expectation computed from `tests/fixtures/*.json` and the config:
    - the welcome chips;
    - the `running` skeleton;
    - fit-run's prompt and line, then its cards in block order with kind and tool, its sources in first-returned order and its follow-ups;
    - the status line's `ok` part;
    - a refusal's failing checks;
    - the loader's error;
    - the cards' stagger on the motion token;
  - **JavaScript off**: the island's first render;
  - **#157**: on `answer` the events row has one tick per fixture event, the `text-delta` and `block` ones included; at `pause=14` it has the first 15 events.
- **by hand in the browser**, comparing the pinned boards (served locally on port 4183) with a flagged `next start` on port 3271:
  - **How**: a Playwright script compared each region's boxes relative to the region, the spec 08 §5.1 computed styles, effective opacity and filters (D-043), and text.
  - **Drawer**:
    - welcome@1440 matches but for the height, 374 against 380, waived;
    - answer@1440 is 491 against 493, waived, plus text from the run;
    - idle and running match but for the waived closed height and visibility, at 1440 and 820.
    - Re-checked after the closed-height change, with the same results.
  - **Columns**: effective opacity is 0.5 on every column region of welcome, answer, trace and MCP at 1440 and 820, and 1 at idle and running, as on the boards.
  - **Timeline (#157)**: running, answer, trace and MCP at 1440 and 820 now match, element count (the ticks) included. What still differs:
    - the heading and figure tags, which U-6 already compares by style;
    - the short open bars on running, which are waived (D-044).
  - **Phone**: the same regions match inside, 8 px high (#111).
- `corepack pnpm build` (no flag) lists `○ /`. `corepack pnpm check:routes --build` passes.

**Not verified.**

- The run-driven opening and closing in the browser. The state route re-applies the preset, and the chips that would start a run are U-9's. The moves are covered by unit tests of `drawerOnRun` and `drawerOnCards`, not by a browser test.
- `pnpm test:design` is still a stub (#151), so no enforced region or waiver is machine-checked.
- Safari and Firefox; only Chromium ran.
- Code review: none at task level. The batch pull request is reviewed once.

**Left undone**:
- the welcome's opening after the boot (U-11);
- the think line's typewriter;
- the phone's scroll at `run-finish`;
- the chips' wiring (U-9);
- the draft card (U-13);
- the Trace, MCP and Colophon contents (U-8, U-12);
- moving focus when `run-start` hides a focused chip.

These are D-045's known limits.
