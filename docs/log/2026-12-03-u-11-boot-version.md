### 2026-12-03 — U-11 Boot sequence and version tag

**What was done.**

- **The version module** (D-035 as amended by D-048).
  - `scripts/write-version.mjs` writes the git-ignored `src/lib/version.ts`: the latest release tag (`git describe --tags --abbrev=0 --match 'v[0-9]*'`, kept only if it matches the release pattern) or `null`.
  - A shallow clone fetches its tags once, in `build` only; `--offline` never fetches.
  - `dev`, `typecheck` and `test` run it offline first, `build` runs it online, `test:e2e` calls `build`, and `check:routes --build` runs it before its own build. `prepare` is untouched (worktrees install with `--ignore-scripts`).
  - `src/lib/release.ts` parses the module with Zod (`ReleaseTagSchema`) and builds the release link.
- **The top bar's version tag.** `untagged` is a `<span>`; a tag is a link to its release page, titled from `ui.top.versionTitle`. The phone layout from v19 sets the first row's height.
- **The mark as a control.** `BootReplay` (a new island) wraps the mark and the uri in a button that calls `requestBoot()`.
- **The boot.**
  - `src/lib/boot.ts`: the ten lines from the config, the registry and the release (counts and names only, no claim words), the timing from the motion tokens, the held frame, and the inline head script.
  - `BootScript` puts the script in `<head>`. It sets `data-boot` before the first paint, only on `/`, not under reduced motion and not once the key is set. A flagged build adds the state route's branch (`hold` for `?state=boot`); an unflagged build has none. A failsafe removes the attribute after 3,210 ms if the island never mounts.
  - `BootOverlay` (island): plays the lines, skips on any key or click without consuming it, fades, lets the board assemble (19 elements, one `assemble-stagger` apart over `assemble`), then opens the welcome at 768 px and up. It holds the still frame for `?state=boot`, replays on `bootRequest` unless a sequence shows or a run is in progress, and shows a still list under reduced motion.
  - `boot.css`: the overlay, its animations, the assembly indexes, and the `data-boot` rules in the base layer.
- **The UI store** gains `bootRequest` and `requestBoot()`. U-9 added the same pair; the merge of `batch/b-9` keeps one copy and drops two duplicated store tests from that merge.
- **Config**: `ui.boot` (the line labels, units and the skip hints) and `ui.top.versionTitle`, `ui.top.untagged`.
- **Specs and decisions**: D-048 (amends D-035 and D-047 item 5); spec 00 §2 and §3, spec 01's `UiSchema`, spec 02 §1, §4.2, §9.2, §12 and §14, spec 03 §3.3, §3.4 and §9.2, spec 07 §3.1 and §3.12. AGENTS.md's command list.
- **`design/manifest.ts`**: the waivers `UNTAGGED` (three, #129), `BOOT_MARK_STILL`, `GATE_PHONE_CHECKS` and the two `answer@390` text waivers.

  | Board | Regions flipped to enforced |
  |---|---|
  | boot @1440, @820, @390 (now active) | boot |
  | every other board (21) | top-bar |
  | idle, welcome, running, answer @390 | context, ask, gate, agent, timeline, tools, drawer |
  | trace, mcp @390 | context, ask, gate, agent, timeline, tools |
  | colophon @390 | ask |

  The colophon boards at 1440, 820 and 390 are now active with the reason that their drawer tab waits for U-12 (#112).
- **Tests.**
  - `tests/unit/version.test.ts` (10, over throwaway git repositories, including a `--depth 1` clone) and `tests/unit/boot.test.ts` (10, including the head script's branches).
  - `tests/e2e/boot.spec.ts` (13).
  - `tests/e2e/helpers/boot-seen.ts` sets the key for every other e2e spec, so they start on the board.

**How it was verified.**

- **unit test**: `corepack pnpm check` (lint, format, typecheck, 555 unit tests) passes on the merged head.
- **browser test**: `corepack pnpm test:e2e` (a flagged build, then Playwright in Chromium): 145 passed. `boot.spec.ts` covers the following at 1440:
  - the full play and the welcome, and the line timing measured by a MutationObserver against `boot-lead` and `boot-line`;
  - the bar's transition, and the key set once per tab;
  - Tab and `/` skipping the boot and still doing their own work, and a click skipping it;
  - the assembly's delays and durations read from computed styles;
  - reduced motion, `?state=idle` and `?state=boot`;
  - the mark and `/replay` replaying it, and no replay while `?state=running`;
  - no JavaScript.
- **by hand in the browser** (a Playwright script against a flagged production build on 3321 and the pinned canvas on 4223; boxes relative to the region, computed styles, effective opacity and filters):
  - boot at 1440, 820 and 390;
  - the top bar on all 24 boards;
  - every region of the seven phone boards, the ask region again after merging U-9;
  - the ask region of both desktop colophon boards.
  - What still differs is waived in the manifest with its reason.
- **Builds and rule checks**: `corepack pnpm build` without the flag lists `○ /`, and its `index.html` holds the head script with no state branch and the `untagged` span. `corepack pnpm check:routes --build`, `check:rules`, `design:source --check` and `design:tokens --check` pass.

**Not verified.**

- A real `v…` tag on a deployed build: the repository has none yet (W-8, #129). The unit tests cover it over throwaway repositories only.
- A Vercel preview, and the shallow-clone fetch on Vercel's builder.
- Touch devices: the tap hint is covered by a media query only, not checked on a device.
- Safari and Firefox.
