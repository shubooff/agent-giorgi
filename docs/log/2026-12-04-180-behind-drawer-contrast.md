### 2026-12-04 — #180 The board behind the open drawer drops its text under 4.5:1 at 1440 and 820

**What was done.**

- Design first (D-062): the v19 prototype, the pinned canvas CSS at 1440, 820 and 390, and the design system's `tokens.json`, `motion.md` and `README.md`. Behind the open drawer the three columns stay opaque; a registered `--behind` runs 0 to 1 over `dim` on them; their grounds, borders, hairlines and signal fills take `opacity-behind-drawer` as alpha, `text-primary` and `text-muted` turn `text-faint`, and the top highlight switches to two new tokens, `shadow-inset-top-behind` and `shadow-inset-top-quiet-behind`. The gate's verdict, the active step, the think line and the timeline's segments keep their colour. Re-pinned with `pnpm design:source --record`; `pnpm design:tokens` generated the two shadows.
- `src/components/drawer/drawer.css`: the same, in place of the opacity on the columns. While `--behind` moves, the columns redefine `duration-fast`, `duration-status` and `duration-dim` as zero, so the colours inside follow it instead of each restarting its own transition every frame (measured before that: the dim ran about 850 ms, not 400).
- Tests: `tests/e2e/contrast.spec.ts` measures every word of the columns behind the open drawer and the alpha of every frame paint, at 1440 and 820 on six states; `tests/e2e/drawer.spec.ts`'s dim test now checks the `--behind` transition, that nothing chases it, and that nothing is transparent.
- Merged `origin/batch/b-14` (#181, D-063) and removed its 56 `axeExpectedFail: 180` marks and the `axeWaits` helper from `design/manifest.ts`; the unit test that held the marks now checks that nothing behind the drawer waits and every column is in its board's axe run.
- Spec 03 §5.1, spec 07 (rules 2, 3, 9, the shadow and opacity tokens, the drawer's `open` row, §4.3 drawer 1b), spec 08 (§5.1, §5.3, §5.4 and the timing table), spec 09's welcome row, STATUS, and D-062 with its index row (amends D-045 item 6).
- Filed #187 (Backlog): a race in the live-region test, seen once while verifying.

**How it was verified.**

- Before the fix, against a flagged local production build on port 3271, composited contrast of every word in the columns with the drawer open (a browser test script, reduced motion): 42 to 68 words per board under 4.5:1, lowest 2.07:1, on all ten drawer-open boards. After: none under 4.5:1; the lowest 5.01:1, `text-faint` words 5.01 to 5.31, the verdict 7.59, the segments 11.58 to 12.99.
- `tests/e2e/contrast.spec.ts`: the twelve new tests failed against the old stylesheet and pass now. `tests/e2e/drawer.spec.ts`'s new test failed with the duration redefinitions removed (217 chasing transitions) and passes with them.
- The full e2e suite against a flagged build on port 3271 (a temporary Playwright config, deleted): 237 passed. Again with `reducedMotion: "no-preference"`: 236 passed and one failed, the live-region race (#187), which passed 20 of 20 alone.
- `corepack pnpm test:design --build --port 3271 --boards-port 4221` over the 24 boards: 219 passed, none failing, none expected to fail, 58.6 s.
- `corepack pnpm check` (716 unit tests), `check:rules`, `design:source --check`, `design:tokens --check`.
- By hand in the browser with agent-browser at `answer@1440` and `trace@820`: the columns' opacity 1, `--behind` 1, the words grey, the frames dim, the verdict and segments lit. Screenshots before and after under the git-ignored `qa/180/`.

**Not verified.** The claude.ai artifacts of the prototype and design system were not updated (the owner publishes them, as for #184). Safari and Firefox were not run; `@property` and `color-mix()` are in both.
