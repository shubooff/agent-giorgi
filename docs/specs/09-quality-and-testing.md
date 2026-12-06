# 09 — Quality and testing

> Roadmap tasks: U-14 and W-7 (the deep passes, and the `qa-pass` skill), W-4 (performance budgets), S-7 (the runtime's QA and security review), Y-3 (the abuse pass). Also names the verification for U-3 (derived state), U-5 and U-6 (card states and the timeline), U-8 (the accessible run log), U-13 (approval) and S-3 and S-4 (checks that can fail).
> Decisions: **D-001** and **D-028** (one union, a pure reducer, derived state), **D-005** (recorded traces are labelled), **D-010** as amended by D-027 (choreography in CSS or WAAPI), **D-013** with **D-031** (launch is recorded runs, slash commands and contact), **D-014** (launch protection), **D-016** (the sample gate), **D-018** (contact is draft, then approve), **D-019** and **D-030** (evaluator and gate checks that can fail), **D-023** (CI is the gate), **D-025** as amended by **D-034** (batches, one review each), **D-027** (no graph), **D-032** (named states and 24 boards), **D-071** (the performance budgets and how they are measured) as amended by **D-073** (the byte budget per push in CI).
> Owned elsewhere, cited here and never redefined: the attributes tests may read and the derived statuses — spec 02. The scripts, the rules table and the hook stages — spec 00. The state route and the fixtures — spec 03. Tokens and choreography — spec 07. The four board checks and the manifest — spec 08. The pull request description's headings and the CI jobs — spec 10.

Quality here means two things: the app does what the specs say, and it moves the way the design says. Static comparison cannot see the second, so interactive behaviour is checked by reading state and animation timing out of the running page.

Cost is a constraint. The last project spent its free Actions minutes in three days by running browser tests and a review on every push, and a full design run took over twenty minutes. The owner wants the per-pull-request checks cheap — **about a minute each for CI's two required jobs** — so checks are grouped into levels, each with a budget, and the expensive work happens once per milestone.

## 1. The levels

The level names are fixed: **commit level**, **pull request level**, **milestone level**. Pushes and batches sit between them and are named where they apply.

| Level | When | Budget | What runs | Where |
|---|---|---|---|---|
| Commit | every `git commit` | 20 s | `format` and `lint` on staged files; `design:source --check` and `design:tokens --check` | lefthook `pre-commit` |
| Push | every `git push` | about 1 min | `typecheck` over the project and `check:secrets` | lefthook `pre-push` |
| Pull request | every push to a pull request | `static` and `test` about 1 min each of check time; the browser smoke at most 3 min; the touched boards at most 2 min a board; every active board at most 2 min in CI | CI's `static`, `test` and `browser` jobs (spec 10 §4), `browser` with `check:routes` and every active board; the touched design boards by the author | CI; the authoring session for the touched boards |
| Batch | once, on the batch's pull request into `main` | one review | the review by Claude and Copilot, and the re-run of every board a task flipped to `enforced` | spec 10 §5 |
| Milestone | the milestone's issues are closed and the owner says go | 90 min, with reserve | the deep pass (section 8) | a session of its own |

### Commit and push

lefthook (spec 00 §1) runs `format` and `lint` on staged files and the two design checks, which cost a few hashes and one regeneration into memory. `typecheck` is on `pre-push` because `tsc` has no staged-file mode, and `check:secrets` (gitleaks, pinned by checksum) runs there and in CI's `static` job over the full history. Nothing at these stages starts a browser or a build.

### Pull request

| Item | Where | Check time |
|---|---|---|
| `static`: workflow rules, lint, format check, type-check, secrets, `check:rules` | CI, every push, required | about 1 min |
| `test`: `pnpm test` — unit and contract tests, the rule fixtures, trace validation | CI, every push, required | about 1 min |
| `browser`: `pnpm build` and `pnpm check:routes` over it, then the browser smoke (`pnpm test:e2e`) | CI, every push | at most 3 min |
| the touched design boards, `pnpm test:design --board <id>` | local, the author | at most 2 min a board |
| every active board, `pnpm test:design --port 3100` on the smoke's flagged build | CI's `browser` job, every push (#207) | at most 2 min; 69 s on the runner (219 tests, run 47487865293, head `528b47e`, 2026-12-05) |
| job overhead: checkout, Node, `pnpm install --frozen-lockfile`, the build, the Chromium download | CI | not counted: paid per job, and no cap on it would be honest |

**"About a minute" is the owner's preference and an allocation, not a measurement.** No job has run against application code since the restart. B-2 records the first real figures in its session log and here; if `static` or `test` grows past about two minutes, the cut is named in spec 10, not made silently.

The browser smoke and the boards need `/?state=…` and `/e2e/states`, which exist only in a build made with `NEXT_PUBLIC_E2E=1` (rule 19, D-032). `pnpm test:e2e` makes that build itself (spec 00 §2). No check below the milestone level needs a deployment.

**Design boards at the pull request level**: the author runs the boards whose regions the pull request builds or touches, by `<state>@<width>`, and reports them under "How it was verified". The batch review re-runs every board a task in the batch moved to `enforced`, because the author's own report is not evidence (spec 08 §5.5).

### Milestone

The deep pass. It runs only with the owner's go-ahead once the milestone's issues are closed. Its steps are time-boxed to 82 minutes with 8 minutes of reserve inside the 90-minute cap, and **it fixes nothing**: every finding becomes an issue. Fixing inside the pass would mean the pass no longer reports the state it was measuring.

## 2. Test types

The folders are spec 00 §3's: `tests/unit/`, `tests/unit/contract/`, `tests/e2e/`, `tests/e2e/abuse/`, `tests/design/`, `tests/fixtures/`.

| Type | Tool | Covers | Files | Level |
|---|---|---|---|---|
| Unit | Vitest | the reducer (including malformed input); **the derived state**: loop phase, card statuses, counters, status line, `lanes()` (section 7.4); the gate's and the evaluator's checks, each able to fail; every schema; the live adapter; the read tools; the answer-card registry; `dispatchContact()` with the mail client stubbed; the pacer's costs | `tests/unit/` | PR (`test`) |
| Contract | Vitest | every file in `traces/` and `tests/fixtures/` validates against the event schema; every answer card validates; the MCP tool list matches the registry and the route answers `initialize` and `tools/list`; `/llms.txt` is generated from the registry; the adapter's `switch` over the AI SDK's stream parts is exhaustive at compile time | `tests/unit/contract/` | PR (`test`) |
| Browser smoke | Playwright, Chromium, against the build `test:e2e` makes | one chip played end to end by keyboard; the contact run's approve and deny paths; the keyboard pass; reduced motion; **the page complete without JavaScript**; the refused gate and the failed evaluator on screen; Markdown negotiation (`Accept: text/markdown`, `Vary: Accept`); axe on `idle` and `answer`; the quiet cards' words at 4.5:1 or better at 1440, 820 and 390 (`contrast.spec.ts`, D-060) | `tests/e2e/` | PR (`browser`) |
| Design | Playwright, spec 08 §5's four checks | every region of the 24 boards, and `/e2e/states` | `tests/design/` | PR: the touched boards by the author, every active board in CI; milestone for all |
| Performance | `node scripts/perf-budget.mjs` (the build output and Lighthouse 13.6.0); `agent-browser vitals` beside it | section 9's budgets: the JavaScript bytes of `/` on an unflagged local build, and lab mobile LCP, CLS and the scripts' bytes on the deployment (D-071) | `scripts/perf-budget.mjs`; its pure parts and the budgets' agreement with section 9 in `tests/unit/perf-budget.test.ts` | the byte form per push, in CI's `browser` job after its unflagged build (spec 10 §4, #239); the deep pass; the byte form by a pull request that adds client code |
| Abuse | Playwright and `curl` against the local build | `/api/contact`: a forged recipient, oversized input, a malformed body, repeats. `/api/agent`: a body with anything besides `{ prompt }`, an over-length prompt, and that it cannot send mail. Y-3's red-team pass before live prompts | `tests/e2e/abuse/`; Y-3 is a session | PR for the endpoints; milestone for Y-3 |

Notes:

- **"The page complete without JavaScript"** replaces the graph build's "graph without JavaScript". `tests/e2e/no-js.spec.ts` loads `/` at 1440, 820 and 390 with JavaScript disabled and asserts every region of ARCHITECTURE §5 is present with its idle text from the config and the content: the top bar with the version tag and the REPLAY badge, seven context cards, the ask box pointing to `/resume`, the gate with its four check names, the agent with its four steps, the empty timeline, six tool cards, and the drawer with four tabs and the welcome answer — and no boot overlay (rule 9).
- **The Markdown check is a browser test** because the negotiation is a `rewrites()` entry: a unit test exercises no routing, content type or `Vary` header.
- **BotID is not in the abuse suite.** `checkBotId()` reports "not a bot" in development and its behaviour on a local build is undocumented (spec 06). The check is a unit test with the module mocked, asserting it is the handler's first call.
- **The smoke is one suite** and may grow only while it stays inside 3 minutes; past that, the newest test moves to the design suite or the deep pass, named in the pull request that moves it.
- **The budgets only go down** (ARCHITECTURE §10, section 9). Raising one needs the owner.

## 3. Reaching a state deterministically

Spec 03 owns the state route and the fixtures; both exist only when `NEXT_PUBLIC_E2E=1` (rule 19).

- `/?state=<boot|idle|welcome|running|answer|trace|mcp|colophon>&pause=<index|last>` opens a design state: a fixture trace, a pause index and the drawer's tab (D-032). `pause` overrides the preset's index, so every event of a fixture is reachable.
- `/e2e/states` renders every component state on one page — the ones no single run shows at once: a tool `error`, a `denied` contact card, a `refuse`d gate, a failed verdict, the `later` card.

Every check names the state it needs as a route, so no test clicks its way somewhere. Fixtures are test data and never ship.

## 4. The interactive checks

Four checks. The first three are machine checks; the fourth is a person's. **This renumbers the graph build's list**: its check 4, the camera, is gone with D-027, and its check 5, feel, is now check 4. Spec 07, spec 08 and the skills use the new numbers.

The attributes these checks read are spec 02 §2's list and no others: `data-region`, `data-part`, `data-run` on the board, `data-s`, `data-context`, `data-tool`, `data-step`, `data-check` with `data-pass`, `data-drawer`, `data-tab`, `data-chip-id`, `data-command`, `data-lane` and `data-seg`. There is no `data-source`: only the REPLAY badge knows the source (rule 4).

**Where each check starts.** Check 1 steps a paused state (`/?state=…&pause=n`), which needs no motion. Checks 2 and 3 need the real choreography, and the state route zeroes the pacer and holds tickets (spec 03 §9.2), so they open `/?state=idle`, install the collector, and play the run as a visitor does — a chip by `[data-chip-id]`, a tool card by `[data-tool]` — or with `fixture=` for a rule-24 fixture (spec 08 §4.1).

### Check 1 — Wiring: state after each event

**A wiring check, not a semantic one.** It proves the run store reaches the DOM and that `text-delta` and `block` move no run region. It folds the trace with the production reducer and selectors and compares with the DOM they produced, so a wrong transition table is green here; the transitions themselves are hand-written expectations in `tests/unit/` (section 7.3).

For a fixture, step `pause` from 0 to the last event. After each step read every `data-s`, every check's `data-pass`, the board's `data-run`, the drawer's `data-drawer`, the timeline's `data-lane` and `data-seg` elements with their positions, and the text of the counters and labels (`round`, `meter`, `run-meta`, `run-state`, `drawer-status`, the limits card's line, the trace count); compare with spec 02's selectors and `lanes()` over the same prefix of the same trace. A difference names the event index, the element and the two values. Tolerance: none.

### Check 2 — Timing against the motion tokens

**Record, do not sample.** `document.getAnimations()` returns only animations in effect, so a single read after the step can find nothing and the "only allowed properties animate" assertion would pass on an empty array. A collector is installed before the action (R21): it listens for `transitionrun` and `animationstart` on `document` and walks `document.getAnimations()` on each frame, pushing into one page global:

```js
// installed by addInitScript before the interaction
{ region, s, part,                           // from the target's dataset
  property,                                 // transitionProperty, animationName, or the WAAPI id
  properties: anim.effect.getKeyframes().flatMap(Object.keys),
  timing: anim.effect.getComputedTiming(),   // duration, delay, easing, iterations, activeDuration
}
```

The tickets are Web Animations API objects and appear in the same record. The assertions, order-independent:

1. **The record is non-empty** for any event spec 07 §4 gives a row.
2. **Duration and delay are exact**: equal to the token in `src/lib/motion/tokens.ts`, the delay computed from the table's order, a stagger as the token times its index. No tolerance: they are declared, not measured. The test imports the token module directly.
3. **Easing matches after normalisation**: both sides through the same keyword-to-curve table, the four numbers to 3 decimal places.
4. **Only allowed properties animate**: the union of `property` and `properties`, minus the keyframe bookkeeping keys, is a subset of `transform`, `opacity`, `offset-distance`, `stroke-dashoffset` (the wires' draw-in and the lit-wire fill) and the colour properties. Spec 07 §1 rule 2 forbids the rest by name.
5. **No SMIL**: `document.querySelectorAll('animate, animateMotion, animateTransform, set')` is empty (D-010).

**There is no exemption.** The graph build exempted the stage spring and the camera; neither exists.

### Check 3 — Reduced motion

The same interaction with `prefers-reduced-motion: reduce` (Playwright's `reducedMotion: 'reduce'`; `pnpm exec agent-browser set media dark reduced-motion` by hand), the collector installed first. Assert:

1. **Nothing collected has a duration above zero** — not "the list is empty", because a zero-length CSS animation still creates an object; spec 07 §4 uses `animation: none` and `transition: none`.
2. **Nothing collected has infinite iterations** (`activeDuration` of `Infinity` fails whatever the iteration length): no blink, sweep, scan, pulse or approval pulse.
3. **No ticket and no heartbeat exists, and the wires are present and static** (no draw-in), except on a phone, which has no wires at all. The CSS rule does not reach WAAPI, so this proves the ticket code read the media query (spec 07 §4).
4. **The final state and the numbers match**: every region's `data-s`, the counters, and the timeline's segment positions and axis equal the normal run's, read from check 1's fold. A run under reduced motion ends with the same measured timings on screen (rule 3).

Same state, no motion. If the reduced run ends anywhere else, an animation is carrying state, which is the bug this check exists to find.

### Check 4 — Feel

Numbers cannot judge whether a run looks good. The deep pass records a short clip of each featured run at 1440 and 390, and the owner watches them. A clip is evidence, not a pass: the report says "recorded, awaiting the owner" until the owner answers.

The pacer is checked separately and is not motion: `tests/unit/pacer.test.ts` asserts each cost is the sum of its own rows' duration tokens (spec 07 §2.7), that the longer of the recorded gap and the cost wins, and that under reduced motion the cost is zero and the recorded gaps alone remain.

## 5. Keeping the budget

A budget is kept by cutting named work, never by hoping.

At the pull request level, when the smoke heads past 3 minutes, cut in this order:

1. Smoke cases for areas the diff does not touch, except the six that always run: a chip played end to end, the approve path, the deny path, the keyboard pass, the page without JavaScript, and the refused gate.
2. Nothing else. If it still does not fit, the pull request is too large and is split.

If `static` or `test` grows past about two minutes, the slowest step is named in an issue and spec 10 decides what moves; nothing is dropped from a required job without that.

The touched boards are a separate, selective run. They are cut by dropping boards whose regions the diff touches only through a shared token, lowest-risk first. A board whose region the pull request flips to `enforced` is never cut.

At the milestone level the last unfinished step is the one cut, after the 8 minutes of reserve are spent.

**Cut items are named, not silently skipped.** A check cut to stay inside a budget goes under **"Deferred at this level"** in the pull request description (spec 10 §3), one line each, naming what was skipped and why; a deep-pass report does the same. A check nobody can see was skipped is worse than one that failed (rule 11).

## 6. Rules

1. **A bug fix starts with a test that fails without it.** The pull request shows the failure, then the fix.
2. **A flaky test is quarantined the same day, with an issue.** Skip it, open an issue with the two runs that disagreed, leave it skipped until the issue closes. Never re-run a test until it passes.
3. **"Expected fail" keeps the batch green.** A region of a screen not yet built runs as a test expected to fail (spec 08 §4.2); the pull request that builds it flips it to `enforced`. A region that passes while still marked expected-fail is also a failure.
4. **Never say something works unless it ran, and say what it ran against.** "Unit tests pass" is not "it works in a browser". A measured number comes from a run, never from reading code (rule 11).
5. **Every finding in a deep pass becomes an issue.** Nothing is fixed during the pass.
6. **A test names the state it needs** as `/?state=…` or `/e2e/states`, not as a sequence of clicks.

## 7. Traceability

Every rule, event, board and derived value has a named check and a level. A row with no check is a gap, and a gap is an open question, not a silence. Source checks are rows of `pnpm check:rules` (spec 00 §4), not scripts of their own.

### 7.1 The rules

Rules 12 to 23 are traced in spec 00 §4.2, where each row names its own mechanism and fixture; they need no browser. Rules 1 to 11 and 24, which have browser or human parts:

| Rule | Named check | Type | Level |
|---|---|---|---|
| 1 Zero `any`; every boundary Zod-validated | `typecheck` and the lint rule; `schema-rejects-invalid`: one invalid case per schema — config, content item, tool input and output, `AgentEvent`, answer card, `/api/contact` body, `/api/agent` body | unit, static | PR |
| 2 Run state only through the reducer; streaming text never enters it; UI state separate and never telemetry | the `check:rules` row; `reducer-ignores-answer-channel` (`text-delta` and `block` return the same state by reference); `reducer-malformed-input` (parallel calls, a duplicate result, a result with an unknown call id, any event after `run-finish` except the approval tail, a `run-start` mid-run starting fresh); check 1 | unit, static, browser | PR |
| 3 Nothing invented; timings are measured run time | `selectors-read-events` and `lanes-from-atMs` (section 7.4); `status-line-from-eval` ("grounded" only when the grounding check passed); `think-line-only-model-text` (an empty step shows an empty line); check 3 item 4 (the same numbers under reduced motion); `replay-badge-matches` | unit, browser | PR |
| 4 One union; only the REPLAY badge knows; the badge at every width | `adapter-conformance` (recorded stream parts through the live adapter fold to the same states as the matching fixture); `adapter-awaited` (the last events are `eval-result` and `run-finish`); `adapter-part-exhaustive` (compile time); `replay-badge-visible` at 1440, 820 and 390; the `check:rules` row that only the badge reads the source; `mcp-run-call-only` (an MCP fixture activates Call and nothing else of the loop) | unit, static, browser | PR |
| 5 Writes only through `dispatchContact()` | the `check:rules` row; `dispatch-mock-path`; `dispatch-reply-to`; `dispatch-logs-nothing`; `contact-forged-recipient-refused`; `agent-cannot-send` (`draft_contact` returns a draft and never reaches the mail client) | unit, static, abuse | PR |
| 6 Third person, only from `content/` | `system-prompt-snapshot`; `check:content`. Whether answers stay in the third person is human (section 7.6) | unit, human | PR, milestone |
| 7 Colour from tokens; signal colours for live states only; no gradients, no glow | the `check:rules` row; `design:tokens --check`; check 5.1 per region (a signal colour on an `idle` element is a style difference against the corrected boards) | static, design | PR |
| 8 Motion from the tokens; CSS or WAAPI; reduced motion everywhere | checks 2 and 3 on every board that animates; the `check:rules` row (no literal durations, no SMIL, no `requestAnimationFrame` in components) | design, static | PR (touched), milestone |
| 9 `/` prerenders and is complete without JavaScript; no graph, canvas or chart library | `tests/e2e/no-js.spec.ts` (section 2); the build fails on a dynamic `/`; the `check:rules` row | browser, build, static | PR |
| 10 `process.env` only in `src/env.ts`; no secrets | the `check:rules` row; `check:secrets`; `check:routes` | static | push, PR |
| 11 Honesty about verification | the five headings of spec 10 §3; the `check:rules` row over `docs/log/`; the batch review reading the description | static, human | PR, batch |
| 24 Every gate and evaluator check can fail, and says only what it checks | section 7.5 | unit, browser, human | PR, batch |

### 7.2 The 24 boards

Every board gets spec 08 §5's checks: 5.1 layout and style, 5.2 pixels (milestone, CI), 5.3 interaction and motion, 5.4 axe. Each state is three boards — `<state>@1440`, `@820` and `@390` — reached by `/?state=<state>` at the board's viewport. At the pull request level a board runs when the diff builds or touches its region; all 24 run at the milestone level.

| State | What check 5.3 does for it | Widths that differ |
|---|---|---|
| `boot` | lines appear on the `boot-line` cadence and the bar steps by `scaleX`; any key skips; under reduced motion and with the boot seen this tab the overlay never shows; `/replay` and the brand replay it | — |
| `idle` | the page as the server sent it; the wires draw in by `stroke-dashoffset` over `wire-draw`; the heartbeat runs on a context wire at its interval and stops on `run-start`; under reduced motion the wires are static and nothing moves; the tool contract shows on hover and on focus | 820: no context wires, no heartbeat. 390: no wires or tooltips |
| `welcome` | the drawer opens by `transform` over `drawer` and the columns recede over `dim`, by their frames (D-062); tabs move by arrow keys; `Esc` closes the drawer and focus returns to what opened it | 390: the drawer is in the page flow, always expanded: nothing opens, closes, dims or traps focus, and the tabs still switch panels by arrow keys (spec 03 §5.1) |
| `running` | check 1 over `fit-run` up to the state's pause; checks 2 and 3 by playing the run from `idle`: tools quiet on `run-start`, the gate scan, the checks ticking in event order, tickets with their `ticket-*` tokens, cards going `active` after their ticket, the open segments | 390: no tickets; the page follows the working card (unchecked scroll) |
| `answer` | `fit-run` played from `idle`: the `run-finish` rows; the answer ticket landing on the closed drawer, the drawer opening at `run-finish` and not before (D-078), cards landing `stagger` apart; the status line names the verdict and says "grounded" only when grounding passed; the live region announces the answer once | as `running` |
| `trace` | raw events only; the count in the tab equals the events received; nothing summed in the browser; Events / Raw JSON by `aria-pressed`; JSON without signal colours | 390: the payload on its own line |
| `mcp` | the MCP run (`mcp-run`) activates Call only, with the gate `quiet` (`not used · mcp`) and the context quiet; the snippet copies; exposure comes from the config and `draft_contact` is not exposed | — |
| `colophon` | the version row equals the latest `v…` release tag (`git describe --tags --abbrev=0 --match 'v[0-9]*'`) or reads `untagged`; the stack rows follow the installed majors (D-052); `/stack` and `/rules` open this tab, `/rules` on `h3#rules` | — |

`/e2e/states` is checked with the same four checks for the states no board draws: a tool card `error`, `awaiting`, `denied` and `later`; the gate `listen` and `refuse`; the run state `error`; a failed verdict; each answer card kind with and without `SAMPLE`; the contact draft card's seven states (spec 03 §9.3).

Whether each board looks right beyond boxes and computed styles is human (section 7.6).

### 7.3 Every `AgentEvent`

For each event the **transition** is a hand-written expectation in `tests/unit/` — the semantic check — and check 1 proves it reaches the DOM.

| Event | Transition check (unit) | Rendering check | Level |
|---|---|---|---|
| `run-start` | `event-run-start`: state resets, `data-run` running, every tool card quiet, the gate active; an MCP run quiets the gate and context too | checks 1, 2, 3 on `running` | PR |
| `gate-result` | `event-gate-result`: each check takes the event's pass or fail in order; pass → gate `pass` and context `active`; refuse → gate `refuse`, no step, and the run waits only for `run-finish` | checks 1, 2; `/e2e/states` | PR |
| `context-ready` | `event-context-ready`: context cards `done`; the question's length from the event's fields. `cached` appears on the profile card only after a `step-finish` whose `usage.cachedInputTokens` is above 0 | check 1 | PR |
| `step-start` | `event-step-start`: the step counter and the limits card show the step; step 1 enters Plan | check 1 | PR |
| `tool-call` | `event-tool-call`: that tool's card leaves quiet and goes `active`; an open segment on the first free lane | checks 1, 2, 3 | PR |
| `tool-result` | `event-tool-result`: the card `done`; the segment closed at the event's `durationMs` and nothing else | checks 1, 2, 3 | PR |
| `tool-error` | `event-tool-error`: the card `error` with the event's message; the segment closed in the error kind | check 1 on `/e2e/states` | PR |
| `step-finish` | `event-step-finish`: reason tool calls enters Read; the usage kept for the totals | check 1 | PR |
| `approval-request` | `event-approval-request`: `draft_contact` `awaiting`, the draft carried, the live region announces it | check 1; the smoke | PR |
| `approval-response` | `event-approval-response`: approved → `sending` until the dispatch result; denied → `denied`, and the run ends `finished`, never awaiting approval (spec 02 §6) | the smoke, both paths | PR |
| `text-delta` | `event-text-delta-no-run-change`: run state identical by reference; the answer channel receives it | check 1 | PR |
| `block` | `event-block-no-run-change`: run state identical; the answer channel validates and keeps the card | check 1 | PR |
| `eval-result` | `event-eval-result`: the verdict and each check kept from the event; one passing and one failing case per check (section 7.5) | check 1 | PR |
| `run-finish` | `event-run-finish`: `data-run` `finished`, or `awaiting-approval` with an approval pending; quiet cards stay quiet (D-042); totals from the event, whose usage fields may be null | check 1; the smoke | PR |
| `run-error` | `event-run-error`: `data-run` `error`, the event's message, every open, awaiting or sending call `error`, open segments closed | check 1 | PR |

Three checks over the whole union:

- `event-union-exhaustive`: the test enumerates the discriminator values from the schema's options and cross-references a registry the transition tests write to, so a new member without a test fails.
- `traces-validate`: every file in `traces/` and `tests/fixtures/` validates against the schema.
- `answer-cards-validate`: every `block` in every trace and fixture validates against its card's schema and cites ids its run's tools returned.

### 7.4 Derived state

The loop phase, every card's status, the counters, the status line and the timeline's lanes are pure functions of the events (D-028). Spec 02 owns them; these tests pin them. Each runs on whole event sequences, never on hand-set state.

| Test | Asserts |
|---|---|
| `selectors-loop-phase` | after each event of each fixture, the phase equals a hand-written table: Plan from step 1's `step-start` to its first `tool-call`; Call from a `tool-call` until its result (until all results, for parallel calls); Read from a `step-finish` with reason tool calls to the next `step-start`; Answer from the last step to `run-finish`. A refused gate has no phase; an MCP run has Call only |
| `selectors-card-statuses` | every tool, context and gate status and every run-state label after each event (spec 02 §7.3 to §7.6), including `quiet`, the `draft_contact` tail (`awaiting`, `sending`, `denied`), and `get_lab` always `later` |
| `selectors-counters` | the step counter, the limits card's step, the call count and the trace count equal counts of events received — never a timer |
| `selectors-read-events` | a property test: shuffling the wall-clock delivery times of a fixture's events, or pacing them, changes no selector's output |
| `lanes-from-atMs` | `lanes()` of each fixture equals a committed snapshot (U-3): the gate lane `run-start` → `gate-result`, the context lane `gate-result` → `context-ready`, the agent's segments, concurrent calls on separate lanes matched by `callId`, an unanswered call open, the axis end the largest `atMs` with its floor — and every number a recorded `atMs` or `durationMs` |
| `pacer-costs` | section 4, check 4's note |

### 7.5 Rule 24: every check can fail

Rule 24 needs each check to fail on a real input, not only on a hand-made state. Spec 00 §4.2 names the unit tests; this section adds **one fixture per failing check**, eight in all, so each failure also reaches the screen. The names are spec 03 §9.1's (`gate-<check>-run`, `eval-<check>-run`).

| Check | Unit test (spec 00 §4.2) | Fixture |
|---|---|---|
| gate `length` | `gate.test.ts`: a 301-character prompt and an empty one refuse with `length` | `gate-length-run` |
| gate `injection` | a prompt with a listed phrase refuses with `injection` | `gate-injection-run` |
| gate `on-topic` | a prompt with no listed keyword refuses with `on-topic` | `gate-on-topic-run` |
| gate `personal-data` | prompts with an e-mail address, a phone number and a card-like number each refuse with `personal-data` | `gate-personal-data-run` |
| evaluator `schema` | `evaluator.test.ts`: a run with an invalid card fails `schema` | `eval-schema-run` |
| evaluator `grounding` | a run citing an id no tool returned fails `grounding` | `eval-grounding-run` |
| evaluator `tool-use` | a run answering with no tool result is `ungrounded` | `eval-tool-use-run` |
| evaluator `completion` | a run stopped by the step or token limit fails `completion` | `eval-completion-run` |

`tests/unit/rule-24.test.ts` ties each fixture to the real function, so a fixture cannot claim a failure the code would not produce: for a gate fixture, `gate(prompt)` returns exactly the fixture's `gate-result`; for an evaluator fixture, the evaluator run over the fixture's events returns exactly its `eval-result`. It then folds each fixture through the selectors and asserts the failing check is named on the gate or the status line by its own label. The smoke plays one gate fixture and one evaluator fixture in the browser, as spec 00 requires; `/e2e/states` shows every failed label. The evaluator's half is built (S-3): `rule-24.test.ts` rebuilds the ledger a trace does not carry by running the real tools over the fixture's call inputs, and `tests/e2e/answer.spec.ts` plays all four evaluator fixtures. The gate's half is built (S-4): `rule-24.test.ts` runs the real gate over each `gate-<check>-run`'s prompt and asserts its exact `gate-result`, and `tests/e2e/answer.spec.ts` plays all four gate fixtures. Whether each label says only what its check does is the batch review's (section 7.6).

### 7.6 What only a person can judge

| What | Who | When |
|---|---|---|
| Whether the motion feels right: pace, weight, whether a run reads as one gesture | the owner, from check 4's clips | each milestone pass |
| Whether a board's implementation looks like the design beyond boxes and computed styles | the owner, from the deep pass's screenshots | each milestone pass |
| Whether the agent's prose about Giorgi is accurate, third person and not embarrassing (rule 6) | the owner | each milestone pass, and before launch |
| Whether each gate and evaluator label says only what its check does (rule 24) | the batch review | every batch that changes a label |
| Whether sample content is replaceable text rather than a rewrite (D-016) | the owner | W-6 |
| Whether a pull request description honestly says what ran and against what (rule 11) | the batch review, then the owner at merge | every batch |
| Whether the touched boards really ran, when a region becomes `enforced` | the batch review, by re-running them | every such batch |
| A screen-reader pass of a replay (U-8) | a session, by hand, recorded in `docs/log/` | U-8, then each milestone pass |
| Whether BotID does anything in production | nobody, locally: it reports "not a bot" in development (spec 06) | — |
| Whether a finding blocks the milestone | the owner | each milestone pass |

## 8. The milestone deep pass

The playbook is `.claude/skills/qa-pass/SKILL.md`. In outline: preconditions and the local test build; all 24 boards and their interactions; accessibility and the keyboard; performance on the preview deployment (section 9, `node scripts/perf-budget.mjs`); an exploratory session; clips for check 4; `/code-review high` over the milestone's diff; a summary in `docs/log/` with one issue per finding. The runtime's batch (milestone S) also gets `/security-review` (D-034), outside this budget.

Entering it needs the owner's go-ahead, the milestone's issues closed, and a preview deployment URL.

The split is fixed: **state checks run against the local production build with `NEXT_PUBLIC_E2E=1`**, because the state route does not exist on a deployment. **The preview deployment is for performance, real response headers, the MCP endpoint and exploratory testing only.** U-14 follows the same split: its board checks run on the local test build, its performance and exploratory session on a preview deployment. (The preview was behind Vercel Authentication, so U-14 ran those on the production alias by a decision for that pass only; its log, `docs/log/2026-12-04-qa-u.md`, says why that was safe in milestone U.)

Artefacts go in the git-ignored `qa/` folder and are never committed; the `docs/log/` entry carries the summary, the measured numbers and the evidence paths.

## 9. Performance budgets

W-4 set them (D-071) from the first measurements: U-14's pass on 2026-12-04 and W-4's own on 2026-12-05 (`docs/log/2026-12-05-125-performance-budgets.md`). ARCHITECTURE §10 names them; the numbers live here and in `scripts/perf-budget-core.mjs`, and `tests/unit/perf-budget.test.ts` fails when the two differ.

| Budget | Value | Measured on | Measured 2026-12-05 | Headroom |
|---|---|---|---|---|
| LCP, lab mobile | ≤ 2.0 s | the deployment | 0.95 s (production alias, median of 3) | ARCHITECTURE §10's ceiling |
| CLS, lab mobile | ≤ 0.05 | the deployment | 0.004 (production alias, median of 3) | ARCHITECTURE §10's ceiling |
| JavaScript for `/`, uncompressed | ≤ 760,000 bytes | the local production build and the deployment | 721,244 (local build) and 721,756 (production alias) | 5.3 % over the larger |
| JavaScript for `/`, transferred | ≤ 240,000 bytes | the deployment | 227,074 (production alias, median of 3) | 5.7 % |

**What each number is.**

- **Lab mobile** is Lighthouse 13.6.0, pinned as a dev dependency, with its default mobile preset and simulated throttling, performance category only; **three runs and the median**, never the best run. `agent-browser vitals` is unthrottled and is reported beside it, never instead of it.
- **JavaScript for `/`** is the external scripts the document of `/` makes a module-capable browser load: every `<script src>` but the `noModule` polyfills. **Uncompressed** is the files' bytes: the same number whichever server sends them, so one budget holds for the local build (read from `.next/`) and for a deployment (Lighthouse's `resourceSize`). On 2026-12-05 the two differed by 512 bytes, the deployment's build environment. **Transferred** is Lighthouse's `transferSize` of those scripts, compression and headers included, which depends on the server: on the same code `next start` sent 222,737 bytes (gzip) and the production alias 227,074. It is budgeted on the deployment only. The script also prints the local files' gzip and brotli sizes, for the record.
- **The deployment** is the preview deployment of section 8, or the production alias when the preview is behind Vercel Authentication, as U-14 and W-4 ran; the log says which. A local production build measures the byte budgets; its LCP and CLS (0.90 s and 0 on 2026-12-05) are a local number, recorded as one and never as the budget's.

**How they are checked.** `node scripts/perf-budget.mjs`, not a package script (spec 00 §2's eighteen are the whole set):

| Run | Measures | Against |
|---|---|---|
| `node scripts/perf-budget.mjs --build` | the uncompressed bytes of `/` | a fresh unflagged local build |
| `node scripts/perf-budget.mjs --url <deployment> --out qa/<M>/reports` | the bytes from `.next/`, then Lighthouse three times: LCP, CLS, both byte figures, medians | the local build and the deployment |
| `node scripts/perf-budget.mjs --serve --port <n>` | the same Lighthouse runs over `next start` | the local build only, labelled local |

It refuses a build made with `NEXT_PUBLIC_E2E=1` (test-only code would count), exits 1 when a figure is over or could not be measured, and 2 on a malformed argument. Chromium is `CHROME_PATH`, or Playwright's.

**It measures the app or fails** (b-22 review, finding 1). `--serve` refuses a port that already answers, before it builds or measures anything, so it never measures a server it did not start. A Lighthouse run that loaded no script, whose main document or final page is on another origin than the one asked for (a sign-in redirect, a wrong `--url`), or whose main document is not 2xx fails, and its figures are not judged. And where both are measured, Lighthouse's median of uncompressed script bytes more than **2,048 bytes** from the `.next/` figure fails (`SCRIPT_BYTES_TOLERANCE`): on 2026-12-05 they were 512 bytes apart on the deployment and 0 over `next start`, so a larger gap means another page, another build, or a chunk loaded by a dynamic import, which is not in the document and which the `.next/` count misses.

**Where they are checked.** At the milestone level: the deep pass's step 3 runs the second form against the deployment it uses and records every run (`.claude/skills/qa-pass/SKILL.md`). A pull request that adds client code or a client dependency runs the first form and reports the number under "How it was verified". **Per push, in CI** (#239, D-073): `browser` runs `node scripts/perf-budget.mjs` over its unflagged `pnpm build`, after `check:routes` and before `test:e2e` replaces `.next/` with the flagged build (spec 10 §4). That is the byte form without `--build`: the uncompressed budget only, read from the runner's build, with no Lighthouse and no network. LCP, CLS and the transferred bytes need a deployment and stay at the milestone level.

**They only go down** (ARCHITECTURE §10). A session that measures a lower figure may lower a budget, keeping about 5 % of headroom; raising one needs the owner, and the pull request names the decision that does.

## How this is verified

- **The pull request budget** governs check time: `static` and `test` about a minute each, the smoke at most 3 minutes inside `browser`, the touched boards at most 2 minutes a board, every active board at most 2 minutes in CI. Setup is listed in section 1 and is outside the budget. All of these are allocations. One measurement: on `main` at `42ba0c1` (run 47435588366, 2026-12-04) `static` took 19 s and `test` 18 s, and the whole `browser` job 6 min 39 s, its two builds and the browser install included.
  With `check:routes` and every active board added (#207, run 47487865293, head `528b47e`, 2026-12-05): `static` 21 s, `test` 24 s, `browser` 6 min 55 s, of which the smoke 5 min 12 s, the design suite 69 s and `check:routes` under 1 s. The smoke is over its 3-minute allocation on the runner; that predates this change (5 min 41 s on `main` at `b8d8e35`, run 47441430574) and is not cut here.
- **No level below the milestone needs a deployment.** The pull request level runs against a build made with `NEXT_PUBLIC_E2E=1` and reads boards from `design/`. Only section 8 names a preview URL, and says which four things it is for.
- **Coverage is complete by construction.** Section 7.1 has a row for each of rules 1 to 11 and 24 and points to spec 00 for 12 to 23; section 7.2 covers the 8 states at 3 widths, 24 boards, and names `/e2e/states`'s extra states; section 7.3 has a row for each member of the event union and three checks over all of it; section 7.4 covers every derived value; section 7.5 has one fixture per failing check. Every check named is a script spec 00 defines, a row of `check:rules`, a file under `tests/`, or a person in section 7.6.
- **Renumbering.** The interactive checks are 1 wiring, 2 timing, 3 reduced motion, 4 feel. Spec 07, spec 08 and both skills use these numbers.
- **Run against the v18 application.** The unit and browser suites and the design suite over every active board in CI on every push (#207), and the milestone U deep pass (U-14, `docs/log/2026-12-04-qa-u.md`). The collector reads the WAAPI tickets on `offset-path` and their timing in Chromium (`tests/e2e/motion.spec.ts`, U-10); Safari and Firefox have run none of it.
