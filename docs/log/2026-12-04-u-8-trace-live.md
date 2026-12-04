### 2026-12-04 — U-8 Trace tab and the accessible run log (#108)

**What was done.**

- **The Trace tab** (`src/components/drawer/TracePane.tsx`, a client island the drawer renders with `ui.trace`):
  - a toggle group (`role="group"`, two `aria-pressed` buttons) switches `traceView` between the events list and the raw JSON;
  - the list is every event of the run in `seq` order, the run store's events interleaved with the current run's answer events (`useTraceEvents()`). A row is the event's own `atMs`, its type and a detail line made from its fields alone;
  - the raw JSON is one `JSON.stringify` line per event with `seq`, `atMs` and `type` first, split into key, string and number tokens for colour. Parsed back, a line is the event and nothing else;
  - after `run-finish`, its totals as a `dl` (a null token count or finish reason is an empty cell, never 0), and the dropped count only above zero;
  - before a run, the config's empty sentence, which is also the server's HTML.
  - The formatting lives in `src/lib/run/trace.ts`; the styles in `src/components/drawer/trace.css`.
- **The live region** (`src/components/board/LiveRegion.tsx`, the page's one `aria-live="polite"` element, visually hidden):
  - `runAnnouncements()` (`src/lib/run/announce.ts`) folds the run's accepted events through the reducer and says, per event: the run's start, each loop phase it enters (the config's loop words), an approval request becoming pending (`ui.live.approval`), and the end by the status line or the run-state label. Consecutive repeats are dropped;
  - each announcement is its own paragraph, keyed by run and place, so it is added to the region once and a re-render or a tab switch adds nothing;
  - a new run clears the previous run's paragraphs and the notice.
- **The ask box's live-off hint** is announced once per showing: `AskBox` calls the UI store's new `announce(text)` when it first shows the hint, and the region adds it as a keyed paragraph after the run's.
- **Config.** `ui.trace` gained the view words, the totals heading and the dropped words; `ui.live.approval` is new (spec 01).
- **Specs and decision.** D-051 records the choices. Spec 01 (UiSchema), spec 02 (page tree, §4.2, §9.1, §9.2), spec 03 (§7, §7.1, §7.2, §10) and spec 07 (§3.11, §6) are updated.
- **Design manifest.** The `drawer` region is enforced on `trace@1440`, `trace@820` and `trace@390`, with the `TRACE_RUN_TEXT` waivers (the fixture's text is not the board's) and, at 820, the existing `DRAWER_OPEN_HEIGHT`.
- `scripts/check-rules.mjs` lists `LiveRegion.tsx` as a client island.

**How it was verified.**

- **unit test**:
  - `corepack pnpm check` passes: lint, format check, typecheck and 592 Vitest tests in 30 files.
  - New: `tests/unit/trace.test.ts`, which checks the rows and details against the fit run, and the JSON round trip and key order over every fixture and the contact runs. It also checks the totals and the dropped line.
  - New: `tests/unit/announce.test.ts`. It checks the fit run's exact sequence and that the announcements only grow event by event, for eleven runs. It also checks no repeats, no answer text, and the refusal, MCP, approval, eval-failure and run-error endings.
  - The store and drawer tests were updated for the new UI fields.
  - `check:rules`, `design:source --check` and `design:tokens --check` pass.
- **build**: `NEXT_PUBLIC_E2E=1 corepack pnpm build` lists `○ /`. `corepack pnpm check:routes --build` passes; it makes its own unflagged build and serves it on its fixed port 3150.
- **browser test**: `tests/e2e/*.spec.ts`, 159 tests, all pass in Chromium against the flagged production build. Playwright ran with a scratch config serving `next start` on port 3361 instead of the repo's 3100, so `test:e2e` itself was not run. The new `tests/e2e/trace.spec.ts` has 11 tests:
  - on `/?state=trace` at 1440:
    - each JSON line parses to the fit fixture's event, with the player's run id unstamped, and keys in order;
    - the JSON's colours are token colours only;
    - the event rows equal `traceRow` of the fixture, the count is right, and the totals are dt/dd pairs;
    - Tab from the Trace tab reaches the toggles, and Enter and Space switch views;
    - axe finds no violations on either view;
    - under reduced motion, nothing in the pane animates;
  - at 390 a row uses two grid columns;
  - before a run, the empty sentence shows;
  - the live region:
    - it is the only `aria-live` element in the document, with Next's `next-route-announcer` the only shadow host;
    - a replay started by the fit chip is recorded by a `MutationObserver`. It adds exactly the expected announcements, each once, with no removal or text change, even with tabs switched mid-run;
    - the live-off hint is added once per showing;
  - without JavaScript, the panel shows the empty sentence and the region is empty.
- **by hand in the browser**, comparing the pinned boards (served by `python3 -m http.server` on port 4263) with the flagged `next start` on port 3361. Playwright scripts compared boxes and spec 08 §5.1's computed styles on `trace@1440`, `trace@820` and `trace@390`:
  - the toggles match within 1 px, a font text-width difference;
  - the totals match cell by cell at every width;
  - the event rows have the same boxes, and differ only where the fixture's data differs from the board's;
  - the JSON has the same structure and key order. It is taller because the fixture's text is longer: 4699 characters against the board's 3503;
  - at 820 the drawer sits 3 px lower and is shorter, because the board's `--drawer-h` is 722 against the page's 719 (`DRAWER_OPEN_HEIGHT`, as on `answer@820`);
  - at 390 the drawer's height follows the content.

**Not verified.**

- No screen reader was run. "Each phase once" is proved from the live region's DOM mutations, not from what VoiceOver or NVDA speak, and how a reader queues several polite paragraphs added close together was not heard (D-051, known limits).
- No deployed preview was checked.
- Firefox and WebKit were not run; the suites are Chromium only.
