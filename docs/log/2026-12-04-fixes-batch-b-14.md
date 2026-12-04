### 2026-12-04 — Fixes from the review of batch b-14 (#185)

This session fixed the six findings from the review of batch b-14 (the comment on #185, at `4641f70`), following the orchestrating session's rulings. The work was done on `b-14-fixes` and fast-forwarded onto `batch/b-14`, with one commit per finding. D-062 and D-063 were written in this batch, so they are amended in place, and each commit that touches them says so.

#### What was done

1. **`--behind` has a default** (7bb10be). The three columns declare `--behind: 0`. An engine without `@property` then draws the closed board exactly as it draws it in front, and the open dim switches at once. The change is in the app, the v19 prototype and the pinned canvas CSS, re-pinned.
2. **Status transitions are no longer dropped while the drawer moves** (c8f320e). Nothing is zeroed any more.
   - Every element and pseudo-element in the columns weighs the tokens by its own `--b`.
     - An element with no colour transition of its own uses `--behind`.
     - An element with one uses `--behind-to`. Its colours change once, in the frame the drawer moves, and run on their own token, together with any status change in the same render.
   - Words recede by `-webkit-text-fill-color`, which has no transition.
   - The approval pulse keeps running.
   - The design suite compares the painted fill as a colour.
   - D-062 items 1 and 3 are amended, and so are spec 07 rules 2 and 3, §3.9, §4.1 and §4.3, and spec 08 §5.1.
3. **The approval pulse dims the frame, never the words** (e5ce7f3). The pulse is now `await-frame`: border and background go to 0.6 of their alpha and back over `status`. The agent's core keeps the opacity pulse.
   - The change is in the app, the prototype and the canvas at all three widths, re-pinned.
   - D-062 gains item 5. Spec 07 §3.13 and §4.1 and `motion.md` are updated.
4. **Contrast waivers name their messageKeys** (733ff6a). `DRAWER_TEXT_OVER_COLUMNS` absorbs `elmPartiallyObscuring` only, and `DRAWER_TOGGLE_GLYPH` absorbs `nonBmp` only. A contrast waiver that names no messageKey fails the run. D-063 and spec 08 §5.4 are updated.
5. **Three gaps in `coverAt` are closed** (988ae8d).
   - The covering element's box must hold the sampled point.
   - Opacity is read up to the document.
   - An alpha it cannot read throws.
   - D-063 and spec 08 §5.4 are updated.
6. **An open timeline bar keeps its fill and its word behind the drawer** (ddf6b47). An open bar is the run's live span, so it keeps its front fill and its `bg-canvas` word. No switch point could keep a changing word at 4.5:1 over a fading fill.
   - The change is in the app, the prototype and the canvas at 1440 and 820, re-pinned.
   - D-062 item 2 is amended, and spec 07 §3.9 and §4.3.

#### How it was verified

Each behavioural fix has a test that was first seen failing:

| Finding | Test | Failed on | What it saw then |
|---|---|---|---|
| 1 | `drawer.spec.ts`, which deletes the `@property` rule | `4641f70` at 820, and with the declaration stripped at run time, at both widths | 733 colours differed at each width |
| 2 | `drawer.spec.ts` | `4641f70` | Open at 1440 and 820 and close at 820 had 74 late transitions; the follow-up chip started no transition for about 450 ms, at both widths; the pulse test reported "no pulse" |
| 3 | `contrast.spec.ts` "the approval pulse", all five cases | the finding-2 build | 3.91:1 in front of the drawer, 3.4:1 behind it |
| 4 | two unit tests | the previous `tests/design/board.ts` | — |
| 5 | three unit tests | the previous `tests/design/board.ts` | — |
| 6 | `contrast.spec.ts`, which holds the drawer move at eleven points of `dim` on `running` at 1440 and 820, opening and closing; all four cases | the finding-3 build | 1.66 to 3.24:1 |

Under four workers, one run of "lands within dim" at 820 failed. The cause was frames stalling on a loaded machine, not the page: the colours read were numerically at their end value, but Chromium still reported their transitions in flight.
- At one worker, the test passed 16 of 16.
- The test now times landing from the frame the transitions start in, on the frame clock. Its "late" check is unchanged.
- After the change, the two specs passed 165 of 165 at `--repeat-each 3` with four workers.

These ran on the final code head (ddf6b47):

- **`corepack pnpm check`**: lint, format and typecheck clean; 725 unit tests pass in 36 files.
- **`corepack pnpm check:rules`** passes.
- **`design:source --check`** passes: 40 pinned files. **`design:tokens --check`** passes.
- **`corepack pnpm test:design --build --port 3301 --boards-port 4251`**: 219 passed in 58.6 s.
  - `running@1440`: axe 87 passed, 1 incomplete, which is waived.
  - `answer@1440`: 95 passed, 41 incomplete (37 covered, 4 waived).
  - `trace@1440`: 320 passed, 50 incomplete (49 covered, 1 waived).
- **The full e2e suite** passed: 256 tests in 3.3 min, with four workers.
  - It ran against a local production build with `NEXT_PUBLIC_E2E=1` and `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3301` on port 3301.
  - It used a temporary Playwright config (deleted afterwards) with `reducedMotion: "no-preference"`.
  - Tests that emulate reduced motion themselves still did so.

#### Not verified

- **Reduced motion as a system setting.** The Mac does not report reduced motion, so the suite was not run a second time with it forced on.
- **Firefox and Safari.** Only Chromium ran. The no-`@property` path was checked by deleting the rule in Chromium, not in an engine without `@property`.
- **The claude.ai design artifacts.** They were not updated: the pin leads them (#184).
