### 2026-12-04 — Fixes from the review of batch b-12 (#173)

The six findings of the review of batch b-12 (the comment on #173, at `ba65396`), with the orchestrating session's rulings, on `fix-b-12`, fast-forwarded onto `batch/b-12`. One commit per finding. Each changes behaviour beyond the finding's line, so each is an item of **D-059**, which amends D-057 item 5, D-058 items 3, 4 and 9, and the waivers of D-048 and D-051.

#### What was done

1. **Check 5.1 stays enforced where only axe waits for an issue** (5262a21). The twelve region-board pairs held for #176 and #177 are `enforced` with `axeExpectedFail` (`axeWaits` in the manifest): their layout and style run as a test that must pass, and axe over each such region alone is the one test marked expected to fail. `planBoard` in `tests/design/board.ts` builds a board's tests. All twelve pass check 5.1; nothing real was hidden. Spec 08 §4.2 and §5.4, D-059 item 1.
2. **The draft card posts to any path it is given** (0553041). The page passes a `ContactTarget` (`src/lib/contact/endpoint.ts`): a path is posted to whatever the URL; `TEST_CONTACT_TARGET`, which `Board` passes only in a flagged build, posts only under `?contact=endpoint`; null is the mock. The URL is read at the press (`sendTo`), since `/` prerenders. S-5 passes `CONTACT_PATH`. Spec 03 §8.4, D-059 item 2.
3. **The run prints its unmatched counts** (4b97344), and, until finding 5 removed them, the waiver notes. Spec 08 §5.1, D-059 item 3.
4. **The roles the page adds are scoped** (d879f11). `ROLES_THE_PAGE_ADDS` moves to the manifest, one entry per region and page selector, with `states` and `widths`; only an element an entry matches may carry its role, and an entry that holds on a board and matches nothing, or excuses nothing, fails. `<figure>` now has its implicit role. `design:source --check` checks the entries. Spec 08 §4.3, D-059 item 4.
5. **A waiver that absorbs nothing fails** (f777edb). `BOOT_MARK_STILL` is removed; the trace totals' drawer waiver holds at 390 only (`widths: [390]`); the `#4 get_projects` bar at 390 is waived for `padding` only, not by `widths`, because there its width is within the 1 px tolerance (about 11 px against 12) while its padding differs. Spec 08 §4.3, D-059 item 5.
6. **The extractor checks the face in use, alpha exactly, and `clip` and `clip-path`** (ab2adfd). Fonts: a loaded face of the first family covering the weight and style in use, and `document.fonts.check` with them. Alpha: no rounding. Clipping: `clip` on the element and absolutely positioned ancestors, and the bounding box of a `clip-path` basic shape on either. The pure helpers are `pageKit`, tested in Node and sent to the page with `extractRegions` (`extractScript`). Spec 08 §5.1, D-059 item 6.

#### How it was verified

Each test below was run before its fix and failed, then after it and passed.

- **Finding 1:** the reviewer's probe, a flagged build with a magenta tool title at 390: before, `running@390` exited 0 with `tools` counted as its expected failure; after, `tools` fails on the colour and the run exits 1. Unit tests (`tests/unit/design-extract.test.ts`, "the tests a board runs"): two failed against the previous manifest and suite, both pass.
- **Finding 2:** unit test (`tests/unit/contact.test.ts`, "the card's send path posts to an endpoint it is given, whatever the page's URL"): before, `{ sent: false, … }`; after, `{ sent: true, message: "Sent." }`. The e2e "without the test endpoint the mock answers Not sent and no request is made" passes.
- **Finding 3:** no test; output only. After the fix a full run prints one line of unmatched counts per region test (171 in the last run).
- **Finding 4:** unit test ("excuses an added role only on the elements its entry names"): before, `expected [] to include 'role'`; passes after.
- **Finding 5:** unit test ("fails a stale waiver, one without a match, and one that absorbs nothing"): before, 2 failures instead of 3. The suite at the fix with the previous manifest: `boot@1440`, `trace@1440` and `answer@390` fail their waivers test, each naming the waiver that absorbs nothing; with the new manifest every board passes.
- **Finding 6:** four unit tests (alpha without rounding; a face for the weight and style in use; what a `clip-path` leaves; what a `clip` rect leaves): before, with the previous logic lifted into `pageKit`'s shape, all four failed; all pass after. A Playwright probe of my own on a page with a loaded 400 face, a 700 face that 404s, and three elements hidden by `clip-path`, an ancestor's `clip` and an ancestor's `clip-path`: the previous `extractRegions` reported the bold text as loaded and all three as drawn; the new one reports the font as not loaded and none of the three as drawn. A full run after the change gives the same unmatched counts as before it.
- **The whole branch, at `ab2adfd`, in the worktree** (installed with `--ignore-scripts`):
  - `corepack pnpm check`: passes, 35 files and 700 unit tests.
  - `check:rules`, `design:source --check`, `design:tokens --check`: pass.
  - `corepack pnpm test:design --build --port 3581 --boards-port 4481`, all 24 boards: 231 passed (1.2 min).
  - The full browser suite: a flagged build (`NEXT_PUBLIC_E2E=1 NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3581`), then Playwright through a scratch config on port 3581 with the same origin: 198 passed (Chromium). A first attempt without the origin in the runner's environment failed the five MCP tab tests on the install command's origin only.
  - `check:routes --build`: passes.

Not run: the suite is still not in CI (spec 08 §5.5); no browser but Chromium.
