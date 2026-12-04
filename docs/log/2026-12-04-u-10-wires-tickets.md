### 2026-12-04 — U-10 Wires and tickets (#110)

**What was done**

- `src/lib/run/wires.ts` (new, pure): `wirePaths()` turns the measured boxes into the wire set of spec 02 §11.1 (context wires on desktop only, the guard, one wire per tool, the answer wire; none on a phone), v18's horizontal cubics with control points half the distance out and at least 24 px; `ticketsFor()` and `answerTicket()` are spec 02 §11.2's table; `acceptedSince()` finds the events a store change appended, or the whole new log after a `run-start`; `HELD_FRAME` and `timeAt()` hold the state route's open calls part-way.
- `src/components/board/Wires.tsx` (new client island) replaces the board's static SVG and ticket layer. It measures the cards after hydration (a `ResizeObserver` on the board, its columns and cards, and `document.fonts.ready`), writes one `pathLength="1"` path per wire, draws them in after the boot assembles (`wire-draw`, one `wire-stagger` apart), and starts each ticket as one Web Animations API animation of `offset-distance` on its token duration and `ease-packet`, with a lit wire filled by `stroke-dashoffset` and a trail that fades to `opacity-trail` over `trail-fade`. Labels stack one `value-ticket-lane` per ticket in flight. A labelled ticket's dot is its own element in a layer under every label (D-055 item 3). `run-start` and `run-error` pause every ticket and fade everything out over `fast`. The heartbeat runs while idle on desktop only. Everything is `aria-hidden`; on a phone nothing is drawn, and under reduced motion the wires are static and no animation is created.
- `src/lib/run/store.ts`: `useTicketEvents(listener)`, a synchronous subscription to the run store, so every event the instant pacer applies in one task starts its ticket (D-055 item 2).
- `src/components/board/wires.css` (new), imported from `globals.css`; `Board` takes `stateRoute` from `page.tsx` (true only in a build made with the flag).
- The config gains `ui.tickets` (`question`, `answer`, `CALL`, `RESULT`): schema, `agent.config.ts`, the test fixtures.
- Merged `origin/batch/b-11` (U-15, #171) into the branch; the one conflict, `page.tsx`, keeps U-15's `StageProvider` and passes `stateRoute` to `Board`.
- D-055 added. Spec 01 §2, spec 02 §2, §4.2, §9.1, §11 and §14, spec 03 §9.2 and spec 07 §3.8 and §4.1 updated; `design/manifest.ts` notes the comparison. `src/lib/replay/pacer.ts`, its costs, `GAP_CAP_MS` and the timeline are untouched.

**How it was verified**

- Unit test: `tests/unit/wires.test.ts` (new, 19 tests): the wire set and order at each width, the 24 px minimum, each path's end points on its boxes; over the `fit-run` fixture, one question, seven context, four call and four result tickets, with their labels and order; a repeated result appends nothing and starts nothing; restart detection; a refused gate sends no question; the MCP run sends one call and one result; an approved draft sends a call after `after-status`, a denied one none; the held frame; `timeAt()` against a forward solver of the easing. `corepack pnpm check` passed on the merged head: 33 files, 644 tests.
- Browser test: `tests/e2e/motion.spec.ts` (new, 11 tests, Chromium): at 1440 a `fit` replay records every ticket and dot animation from the page and compares its duration, delay and easing with `src/lib/motion/tokens.ts` (the question after `after-gate-scan`, the context dots `n × stagger`), checks the trails at `opacity-trail`, and that a new run clears them; at 820 no context tickets; at 390 no wires and no tickets; under reduced motion 15 static wires, no ticket, no heartbeat and `document.getAnimations()` empty; each wire's end points within 1 px of its boxes at 1440 and 820 and after a resize; the heartbeat's tokens on desktop and its absence on a tablet; the state route's three held calls at 72, 50 and 30 % in lanes 0 to 2; the draw-in's timings after the boot. The whole Chromium suite, 186 tests, passed on the merged head against a production build made with `NEXT_PUBLIC_E2E=1 NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3461`, served on port 3461 through a scratch Playwright config outside the repository (the same tests as `pnpm test:e2e`, another port).
- By hand (a Playwright script reading label boxes and the paths' classes, opacity and `d` from the pinned boards served from `design/source/canvas` on port 4363 and from the app): `running` at 1440, 820 and 390, and `answer` at 820, on the merged head. On the running boards the same wires are drawn and lit and the call labels sit in the same order and lanes, within 1 px across and 2 to 11 px down, because the boards' baked paths meet the agent card about 15 px below its rendered box. The answer boards draw no trails; the app keeps them. Earlier in the session, screenshots of `running` at 1440 and 820 showed a later ticket's dot over an earlier label, which the separate dot element fixed.
- `corepack pnpm check:rules`, `design:source --check`, `design:tokens --check`, `NEXT_PUBLIC_E2E=1 corepack pnpm build` (lists `○ /`) and `check:routes --build`, on the merged head: all passed.

**Not verified**

- Safari 16.4 and Firefox 111: Chromium only. `offset-path: path()` and `commitStyles()` are the parts most worth checking there.
- How the flights look over a whole run was judged from screenshots and measured values, not recorded as a clip.
- A duplicated `tool-result` in a browser run: `TraceSchema` refuses such a trace, so no fixture can carry one; it is unit-tested only.
- The contact flow's approved call ticket on a page: no fixture plays an approval in the browser suite; it is unit-tested only.

**Left open**

- The approved draft's call ticket (`after-status` plus `ticket-call`, 1250 ms) is longer than `approval-response`'s cost (`status`, 300 ms); the pacer was not changed (D-055).
- The heartbeat's dot takes `opacity-heartbeat` (0.35); spec 07's table names 0.6 for the dot, which has no token.
- The answer boards draw no trails; the app keeps the run's trails until the next run.
