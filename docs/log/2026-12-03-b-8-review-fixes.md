### 2026-12-03 — Fixes from the review of batch b-8 (#156)

The nine findings of the independent review of batch b-8, as the orchestrating session ruled on them, one commit each on `b-8-review-fixes`, fast-forwarded onto `batch/b-8`. D-046 records the rulings that change a spec.

#### What was done

1. **The drawer closes without `Element.checkVisibility`** (b22ff5d). `DrawerTabs` reads the toggle's computed `display` instead: Safari has the method only from 17.4, and Next 16's default targets include Safari 16.4.
2. **An answer card lands once** (56390cd, D-046 item 1). `card-land` was a CSS animation, which restarts when a `hidden` pane is shown again, so every return to the Answer tab landed every card again. `AnswerPane` now lands each card it mounts, once, with the Web Animations API (`src/lib/ui/land.ts`), and lands nothing under reduced motion. The welcome pane's fact cards no longer land.
3. **The answer line and the think line drop the run's citation markers** (79ed5c0, 80d769e, D-046 item 2).
   - `withoutCitations` in `src/lib/run/answer.ts` drops a bracket when every id in it is one that a tool of the run returned or that a card of the run carries. Any other bracket stays.
   - `answerPane` and `thinkLine` apply it.
   - Spec 03 §6 and spec 02 §7.2 say so.
   - The second commit corrects a quotation in D-046 item 2, which first quoted page text that had not been read from the page.
4. **A late card lands at most one stagger after it mounts** (4c22dfa, D-046 item 3). `landTimes` is now a running maximum over the mount times. Cards mounted together still land `n × stagger` apart. Spec 03 §6 and spec 07 §2.7 and §4.1 say so.
5. **The drawer forgets its opener** (e8513df).
   - `openerRef` is cleared on every close, and when a run opens or closes the drawer. Closing a drawer that the run opened returns focus to the selected tab.
   - A run finish that only switches the tab of a drawer the visitor opened keeps the opener.
   - Spec 03 §5.1 says so.
6. **Timeline bars have unique keys** (977c4da). `DrawnSegment.key` is the call id of a tool's bar; any other bar gets its kind and its place in the row. The left edge was the key before.
7. **No ES2023 array methods** (62b292c). The three `toSorted` calls (`bySeq` in `lanes.ts`, plus `content/load.ts` and `content/build.ts`) now sort the fresh array they already build. No guard was added to `check:rules`, because it would need a new rule row in spec 00 and a fixture for it.
8. **Two waivers on `answer@820`** (b0f2d95). They cover the boxes that the run's own card text sets: the heights of the answer pane, its `.cards` and each `.card` with its text lines, and the `y` of what follows a wrapped line. `design/manifest.ts` has no `textFromRun` field.
9. **D-043's index row** (02bd9f8).

#### How it was verified

Each behavioural test below was run against the code before its fix and failed, then passed after the fix.

- **Finding 1:** browser test (`tests/e2e/drawer.spec.ts`, "Esc and an outside click close it where Element.checkVisibility does not exist", 1440 and 820). The test deletes the method in an init script. Before the fix it failed at both widths.
- **Finding 2:** browser test (`tests/e2e/answer.spec.ts`, "returning to the Answer tab lands no card again", 1440). Before the fix it found 3 running `card-land` animations. The stagger test in the same spec now records the `animate()` calls and checks each card's duration, delay and easing against the tokens.
- **Finding 3:**
  - Unit test (`tests/unit/selectors.test.ts`, "drops the run's citation markers from the answer line and the think line"): 2 failures before the fix.
  - Browser test: `tests/e2e/answer.spec.ts`'s line assertion now expects the stripped line and no `[`.
- **Finding 4:** unit test (`tests/unit/land.test.ts`). Against item 1's rule, 3 of its 4 cases failed.
- **Finding 5:** browser test (`tests/e2e/drawer.spec.ts`, "Esc returns focus to the selected tab, not to an earlier opener", 1440). The test holds the fixture back until the visitor has opened and closed the drawer. Before the fix, focus did not go to the Answer tab.
- **Finding 6:** unit test (`tests/unit/timeline.test.ts`, "TimelineView's keys"). Before the fix it found one key for two bars.
- **Finding 7:** read only. I grepped `src/` for ES2023+ methods; the unit suite passes.
- **Finding 8:** by hand in the browser, with a script against a flagged local production build on port 3301 and the pinned boards served from `design/source/canvas/`, under reduced motion. It compared every element of the drawer region with the board's: boxes relative to the drawer, computed styles and effective opacity.
  - At 820, the differences come only from the fixture's card text: heights and the `y` of what follows (now waived), widths of ids and source codes, and the open height that was already waived.
  - At 1440, only the already-waived open height and the widths of run text differ.
  - Neither width has a style or effective-opacity difference.
  - This was run after findings 2, 3 and 4.
  - `design:source --check` passes.
- **Finding 9:** read only.
- **The whole branch, run in the worktree:**
  - `corepack pnpm check`: passes, 25 files and 514 unit tests.
  - `check:rules`, `design:source --check`, `design:tokens --check`: pass.
  - `corepack pnpm build`: passes and lists `○ /`.
  - The full browser suite through a scratch Playwright config on port 3301: 112 passed (Chromium).
  - `check:routes --build`: passes.

#### Not verified

- Finding 1 on a real Safari 16.4 or Firefox 111. The browser test removes the method in Chromium.
- Finding 7's targets in a real older browser. The method list comes from the review, not from a browserslist check.
- The landing timing of finding 4 in a live run with real network gaps. Only the unit test and the fixture played at once cover it.

#### Left open

- In the waiver paragraph of spec 08 §4.3, the sentence "Two waivers exist, both D-040's" was already stale before this session (U-7 added waivers). This session did not change it.
- Item 2 has a known limit: a marker that is still streaming shows until its closing bracket arrives (D-046 item 2).
