### 2026-12-05 — #187 The live-region test reads the shadow hosts before Next.js adds its route announcer

**What was done.**

- `tests/e2e/trace.spec.ts`, "the live region › is the page's only aria-live element, polite and empty at rest": after `page.goto("/")` it now waits (`page.waitForFunction`) until `<next-route-announcer>` exists with its shadow root, then reads the page once. Next.js's `AppRouterAnnouncer` creates that element in a `useEffect` after hydration (`node_modules/next/dist/client/components/app-router-announcer.js`), so the old read could come first and see `[]`. Both reads, the `[aria-live]` count and the shadow-host list, now run on the hydrated page, and both assertions are unchanged and run once: nothing is polled into passing.
- Looked through `tests/e2e/` for other reads of DOM that Next.js inserts after hydration straight after `goto`. None: the only test that reads the announcer or scans the whole document for shadow hosts is this one. The other one-shot reads after `goto` (`page.spec.ts` and `states.spec.ts` overflow, `states.spec.ts` animations, `colophon.spec.ts` rows, `timeline.spec.ts` boxes, `drawer.spec.ts` boxes) read the page's own server-rendered or island DOM, several after an auto-waiting `expect`; `ask.spec.ts` and `mcp-tab.spec.ts` already wait for hydration. The axe scans include open shadow roots, so they may or may not see the announcer, but it holds no violation either way.
- No spec change: spec 03 §10's test row and D-051 item 9 describe the same assertion.

**How it was verified.**

- One flagged production build (`NEXT_PUBLIC_E2E=1`, `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3187`), served by `next start` on port 3187 from a temporary Playwright config in the session's scratch directory (not committed).
- The race reproduced: a scratch test doing the old read straight after `goto`, with Chromium's CPU throttled eight times through CDP, failed 5 of 5 with `[]`; the same test with the new wait passed 5 of 5.
- The fixed test with `--repeat-each 20`: 20 of 20 passed with `reducedMotion: "reduce"`, 20 of 20 with `"no-preference"`.
- The full e2e suite with `"no-preference"` (the suite's default): 258 passed. With `"reduce"` forced on every test: 243 passed and 15 failed, all tests of motion that only runs without reduced motion (the boot, the drawer's transform, the paced replay's typing, the contact sending state); none in `trace.spec.ts`.
- `corepack pnpm check` (810 unit tests) and `check:rules`.

**Not verified.** `corepack pnpm test:e2e` itself (it serves on port 3100, which another session may hold); the run above used the same build and tests on another port. The 15 forced-reduce failures were not compared against the batch head without this change; the change touches one test's body only. CI's own run is in the pull request.
