### 2026-12-03 — Fixes from the review of batch b-9 (#160)

The findings of the independent review of batch b-9, as the orchestrating session ruled on them, one commit each on `b-9-review-fixes`, fast-forwarded onto `batch/b-9`. D-050 records the rulings that change what D-048 said about the version script.

#### What was done

1. **`/rules` keeps its anchor across the switch of tab** (44dade0). In `DrawerTabs`, the pending anchor now carries its tab. The request's own render still had the previous tab, so the anchor effect cleared the anchor against the old, visible pane. Now the anchor waits for the render that selects its tab, then focuses it. A tab or the toggle that the visitor picks drops it.
2. **The gate reads a command as the ask box does** (41871af). `gateCard` uses `isCommandText` from `src/lib/ui/ask.ts`, which ignores leading spaces, instead of `startsWith("/")`. So `  /who` reads `command`, not `6 chars`. Spec 02 §7.3 and spec 03 §3.2 say so.
3. **A reduced-motion replay leaves the drawer alone** (5704a62). `replay()` in `BootOverlay` closes the drawer only before a played sequence, whose assembly reopens it. The still list no longer touches it. Spec 02 §12 and its test row say so.
4. **A shallow build asks the remote before it unshallows** (dd37857). `scripts/write-version.mjs` runs `git ls-remote --tags origin 'v[0-9]*'` first and fetches from `origin` only when that lists a release tag. A remote it cannot ask reads `untagged`, and `--offline` never reaches the network.
5. **One release-tag rule for the script and the schema** (3b31923). The pattern and the 64-character cap live in the new `src/lib/release-tag.mjs`. The script keeps a tag only if `isReleaseTag` accepts it, and `ReleaseTagSchema` in `src/lib/release.ts` is built from the same constants. So an over-long tag reads `untagged` instead of failing `next build`. Spec 00's tree lists the file.
6. **The latest valid release tag, past malformed nearer ones** (5d9f780). `describeRelease` excludes each `v…` tag that fails the rule and asks `git describe` again, at most 100 times. The review's example `v2-wip` is a well-formed pre-release, so the test uses `v2.0.0.0`, `v2_wip` and an over-long tag.
   - D-050 records findings 4 to 6 (f4216c0), because decisions are amended by a new entry. It amends D-048 items 1 and 3. Spec 00 §2 and the script's header name it.
7. **The comment above `focusesAsk` follows D-048 item 5** (16d2e3f). The comment now says the boot's skip claims no key. This was a comment-only change.
8. **Not done here.** The orchestrator filed #165: the live path must not carry a `runId` on `run-error` (S milestone).
9. **The `UNTAGGED` waiver names what moves** (5b8a841). The one waiver that named "the who line after it at 1440" is now three entries in `design/manifest.ts`:
   - the tag's width;
   - `.who`'s x at 1440;
   - `.sp`'s x and width at 1440 and 820.

   Each entry has the measured numbers.

#### How it was verified

Each behavioural test was run against the code before its fix and failed, then passed after the fix.

- **Finding 1:** browser test (`tests/e2e/ask.spec.ts`, "/rules from another tab ends with focus on the house rules, not on the tab", 1440). The test adds an `h3#rules` to the Colophon panel, as the review did, then runs `/rules` from the Answer and the Trace tab. Before the fix, focus stayed on the Colophon tab (`#rules` "inactive"). The existing test, which passes either way, is kept.
- **Finding 2:** unit test (`tests/unit/selectors.test.ts`). `  /who`, a tab before `/rules` and ` / ` are commands for both `isCommandText` and `gateCard`. Before the fix the gate read `6 chars`.
- **Finding 3:** browser test (`tests/e2e/boot.spec.ts`, "under reduced motion › a replay leaves an open drawer open, by the mark and by /replay", 1440, on `/?state=answer`, dismissed with Shift because Escape also closes the drawer). Before the fix the drawer read `closed` as soon as the still list showed.
- **Findings 4 to 6:** unit tests (`tests/unit/version.test.ts`), each over throwaway repositories.
  - **Finding 4:** a shallow clone whose origin has only `archive/*` and malformed `v` tags reported `fetched: true` before the fix. After it, nothing is fetched and the clone stays shallow. A second test removes the origin and checks that the script returns `untagged` without failing; it passes before and after.
  - **Finding 5:** before the fix, the script returned a 66-character tag (run by hand over a throwaway repository). The new test, which needs the shared constants, failed. After the fix it passes, at the cap and one character past it, against the script and the schema alike.
  - **Finding 6:** `v1.0.0` under `v2.0.0.0`, `v2_wip` and an over-long `v3` read `null` before the fix and `v1.0.0` after.
- **Finding 7:** read only.
- **Finding 9:** by hand. A Playwright script of my own compared the top bar's elements against the pinned boards. The page side was a flagged local production build of the unfixed head on port 3351; the top bar is unchanged by these fixes. The boards were served from `design/source/canvas/` on 4253, in the dark scheme, at the manifest's viewports.
  - All 16 desktop and tablet boards, plus `answer@390` and `running@390`, were compared: boxes relative to the region, ±1 px.
  - The tag is 29.6 → 70.4 px wide at 1440 and 820, and 36 → 68.4 px at 390.
  - At 1440, `.who` moves 297.6 → 338.4, and `.sp` moves 539.2 → 580 and is 40.8 px narrower.
  - At 820, only `.sp` moves, 297.6 → 338.4, and it is 40.8 px narrower.
  - At 390, nothing differs but the tag.
  - `design:source --check` passes.
- **The whole branch, run in the worktree** (installed with `--ignore-scripts`):
  - `corepack pnpm check`: passes, 28 files and 566 unit tests.
  - `check:rules`, `design:source --check`, `design:tokens --check`: pass.
  - `corepack pnpm build`: passes and lists `○ /`.
  - The full browser suite: a flagged build (`NEXT_PUBLIC_E2E=1 node --run build`), then Playwright through a scratch config on port 3351. 148 passed (Chromium).
  - `check:routes --build`: passes.

#### Not verified

- Finding 4 on Vercel's builder or CI's depth-1 checkout. Only `file://` clones in the unit test were run; no real network remote was asked.
- `test:design`, which still does not enforce waivers element by element (#151). The new waiver entries are checked only by the hand measurement above.
- Safari and Firefox.
