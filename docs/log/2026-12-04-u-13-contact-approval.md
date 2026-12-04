### 2026-12-04 — U-13 Contact draft, approve and deny (#113)

**What was done**

- The approval module, ported from `archive/r-4-contact-card-and-approval` (`lib/contact/approval.ts`, `endpoint.ts`) and adapted to the current union and spec 03 §8: `src/lib/contact/approval.ts` (the form, its validation with `ContactRequestSchema`, the first invalid field, the pending approval, the `approval-response`, `tool-result` and `tool-error` builders, `approve` and `deny`) and `src/lib/contact/endpoint.ts` (`postContact`, whose null endpoint is the mock). The archive's graph slugs, approval id and contact-card blocks were left behind.
- The draft card: `src/components/drawer/draft-views.tsx` (pure view, no hooks) and `DraftCard.tsx` (no directive; it runs inside the Answer tab's island), rendered by `AnswerPane` from a new `draft` field of the Answer tab's view (`draftView()` in `src/lib/run/selectors.ts`). Its words are the config's new `ui.contact` (`UiSchema`, `agent.config.ts`, spec 01). Styles in `drawer.css`, from tokens only.
- The contact run: the fixture `tests/fixtures/contact-run.json` (`sample: true`, spec 03 §8.1's order and field sources), played by the `contact` query through `QUERY_FIXTURES` in a flagged build, until the scripted sequence with the real gate and evaluator exists (#174, opened and added to the project as Backlog, Task, Agent).
- The batch b-11 review's ruling: `approval-response` now costs `status + ticket-call` on the `tool` wire (1250 ms on desktop and tablet, `status + hold` on a phone, 0 under reduced motion), and the approval module holds the outcome until that cost has passed since the decision; the outcome's `atMs` and `durationMs` stay the measured ones.
- The drawer opens when the run goes from `running` to `awaiting-approval` (`drawerOnRun`); the UI store gains `contactCarry` for `Start again`.
- `/e2e/states` gains the draft card sheet (empty, invalid, valid, sending, sent, not sent, denied), and its tool and agent contact statuses now come from `contact-run` played plus the approval module's builders.
- D-057 added; spec 01 §2, spec 02 §4.2, §9.2 and §10.2, and spec 03 §1, §4, §8, §9.1, §9.3 and §10 updated. `design/manifest.ts` is untouched: no board shows the draft card.

**How it was verified**

- Unit test: `tests/unit/contact.test.ts` (new, 15 tests: the form, the pending approval, the events' `seq` and `atMs`, the hold of 1050 ms after a 200 ms send and none after a 2000 ms send, a failed send, an invalid form and a second press, a run replaced mid-send, deny, and `postContact`'s mock, 2xx, refusals, unreadable body and network failure, with an injected `fetch`), plus `pacer.test.ts` (the new cost on desktop, tablet and phone), `drawer.test.ts`, `fixtures.test.ts`, `reducer.test.ts`, `announce.test.ts` and `store.test.ts` over the new fixture and field. `corepack pnpm check` passed: 34 files, 667 tests.
- Browser test: `tests/e2e/contact.spec.ts` (new, 8 tests), at 1440 by keyboard: focus on the first empty field, `Approve and send` disabled until valid and then the next tab stop, an invalid address's error tied by `aria-describedby`; `Esc` from a field and from `Deny` changes nothing and sends nothing; with `?contact=endpoint` and `/api/contact` intercepted, a 200 ends `Sent` with the server's message no sooner than `status + ticket-call` after the press, the request body the form plus the intent, focus on the note; a 502 ends `Not sent` with the message and the tool card in error, and `Start again` keeps the text and focuses `Approve and send`; deny makes no request and ends done, `not sent`; without the parameter the mock ends `Not sent` with no request; no test sees a request to `/api/agent`; axe on the landed card. At 390, from `fit`'s follow-up chip, focus lands on the first field in view and deny ends the run. The whole Chromium suite, 198 tests, passed against a production build made with `NEXT_PUBLIC_E2E=1 NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3561` (route list `○ /`), served by `next start` on port 3561, through a scratch Playwright config (the same tests as `pnpm test:e2e`, another port and no webServer). The config was copied into the worktree for the run, because `@playwright/test` resolves from there, and deleted before committing. A first run of the suite failed two of the new tests: axe ran while the card was still landing (fixed by waiting for the animations, as `answer.spec.ts` does), and a phone shows no contact suggestion chip (the phone test now goes through `fit`'s follow-up chip).
- By hand in the browser (agent-browser at 1440 on the flagged build): the pending card with focus on the name field and Approve disabled; typing the form, Tab to the enabled Approve, Enter; `sending` with focus on the note, then after about 1.25 s the mock's `Not sent` with focus on `Start again`, the run finished and the top bar `not sent`.
- `corepack pnpm check:rules`, `design:source --check`, `design:tokens --check` and `check:routes --build`: all passed.

**Not verified**

- The real send: there is no `/api/contact` until S-5; the success path is checked only against an intercepted endpoint.
- Safari 16.4 and Firefox 111: Chromium only. The new code uses no `checkVisibility` and no `toSorted` in `src/`.
- No design board shows the draft card, so it was not compared with a board; its CSS follows spec 07 §3.10 and `docs/design/concepts/agent-v19.html`'s `.dform`, except that the note sits below the buttons (D-057 item 6).
- A screen reader was not run; the note's focus and the live region's approval sentence are checked through the DOM.

**Left open**

- The contact run is a fixture in flagged builds only until #174; a production build has no contact run yet.
- The `sent` draft card on `/e2e/states` shows a stand-in message (`Delivered to his inbox.`) until S-5 gives the server's.
