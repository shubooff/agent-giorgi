# 09 — Quality and testing

> Roadmap tasks: F-3 (this spec), P-5 (performance budgets), P-8 (deep QA and review pass), L-3 (abuse pass). Also names the verification for G-6 (run choreography), R-6 (accessible run log) and A-4 (tool approval).
> Decisions: D-001 (one `AgentEvent` union, pure reducer), D-005 (recorded traces are labelled), D-010 (choreography in CSS or WAAPI, no SMIL), D-012 (our own graph view), D-013 (launch is replay plus contact), D-014 (launch protection), D-016 (sample content gate), D-017 (the repository is private until launch).
> Assumes spec 00 (conventions and the rules table), 01 (schemas and content), 02 (graph and shell), 03 (replay and stage), 04 (agent runtime), 05 (machine protocols), 06 (hosting and protection), 07 (design system and the choreography table), 08 (design to code, the board manifest and the four comparison checks), 10 (workflow and CI).

Quality here means two things: the app does what the specs say, and it moves the way the design says. Static comparison cannot see the second one, so interactive behaviour is checked by reading state and animation timing out of the running page.

Cost is a constraint, not an afterthought. The last project spent its free Actions minutes in three days by running browser tests and a review on every push, and a full design run took over twenty minutes. So checks are grouped into three levels, each with a time budget, and the expensive work happens once per milestone instead of once per push.

## 1. The three levels

| Level | When | Budget | What runs | Where |
|---|---|---|---|---|
| Commit | every `git commit` | 20 s | format, lint, type-check, on staged files only | lefthook, local |
| Pull request | every push, then once on the final head | 5 min total | `pnpm check` (lint, format check, type-check, unit tests) on every push; `pnpm test:e2e` once on the final head | CI for `pnpm check`; the authoring session, locally, for the browser smoke |
| Milestone | the milestone's issues are closed and the owner says go | 60–90 min | the deep pass (section 8, `.claude/skills/qa-pass/`) | a session of its own |

### Commit level

`lefthook.yml` runs on staged files: Prettier, the linter, and `tsc` over the project. Nothing that starts a browser or a build. If the hook exceeds 20 s on a normal change, move work up a level rather than letting the hook grow.

### Pull request level

The repository is private until launch (D-017), so Actions minutes are metered and shared with the owner's other work. The level is therefore split:

- **In CI, on every push:** `pnpm check` — lint, format check, type-check, unit tests. About 2 minutes, measured once the scaffold exists (F-5) and recorded here.
- **Locally, once on the final head:** `pnpm test:e2e` — the browser smoke, Chromium only, at most 3 minutes. The authoring session runs it and writes the result into the pull request description: the command, the commit it ran against, pass or fail, and anything it skipped. A description that claims a browser pass without this is wrong (rule 11).

Total: 2 + 3 = **5 minutes**, which is the budget. Nothing at this level needs a deployed preview: the browser smoke runs against the local production build, and the design checks read the pinned boards in `design/`, not a deployment.

Once the repository is public (P-9), the build and the browser smoke move into CI and the authoring session stops running them by hand. The budget does not change; the work moves.

The Claude review runs once per pull request, on opened, reopened and ready-for-review, never per push. Spec 10 owns that workflow.

### Milestone level

The deep pass. It runs only when the owner has given the go-ahead and the milestone's issues are closed. It is 60 to 90 minutes and it fixes nothing: every finding becomes a GitHub issue. Fixing inside the pass would mean the pass no longer reports the state of the milestone it was measuring.

## 2. Test types

| Type | Tool | Covers | Files | Level |
|---|---|---|---|---|
| Unit | Vitest | reducer, evaluator, schemas, live adapter, `layout.ts`, the block registry, the tool functions | `tests/unit/` | commit (staged), pull request, milestone |
| Browser smoke | Playwright, Chromium | one fixture replay end to end; approval with approve and with deny; keyboard (`Cmd+K`, `Esc`, tab order); reduced motion; the graph present with JavaScript disabled; axe on the idle and the finished state | `tests/e2e/` | pull request (local, final head), milestone |
| Design | Playwright, the four checks of spec 08 | every board region: layout boxes, computed styles, the interaction, axe | `tests/design/` | pull request, for the boards the diff touches; milestone, all boards |
| Contract | Vitest and a small script | every trace in `traces/` validates against the `AgentEvent` schema; the MCP tool list matches the registry; `/llms.txt` is generated from the registry; the Markdown negotiation sends `Vary: Accept` and the right content type | `tests/unit/contract/` | pull request, milestone |
| Performance | the build output; `agent-browser vitals`; Lighthouse | a JavaScript byte budget for `/` per pull request; lab LCP and CLS at the milestone level only | `tests/unit/budget/` for the byte budget; the deep pass for the lab run | byte budget: pull request. LCP, CLS: milestone |
| Abuse | Playwright and `curl` against a local build; a session for L-3 | the contact endpoint: forged recipient, oversized input, repeated requests, missing BotID. In M6, the red-team pass against the system prompt and the limits | `tests/e2e/abuse/`; L-3 is a session, not a file | pull request for the endpoint tests; milestone for L-3 |

Three notes.

- The browser smoke is one suite, not a per-feature suite. It is allowed to grow only while it stays inside 3 minutes. When it does not, the newest test moves to the design suite or to the deep pass, and the move is recorded in the pull request that makes it.
- The design suite is selective at the pull request level: a pull request runs the boards whose regions its diff touches, named in the description. The whole set runs at the milestone.
- The byte budget is a number in a file, set from the first measured build and only ever lowered (architecture section 10). A pull request that raises it needs the owner.

## 3. Reaching a state deterministically

Settled, and specified in spec 03: in test builds only (`NEXT_PUBLIC_E2E=1`), `/?fixture=<name>&pause=<event index>` replays a fixture trace from `tests/fixtures/` and stops after the event at that index. Every check below names the state it needs as a fixture and an index, so no test drives the app through clicks to arrive somewhere.

Two consequences:

- A fixture trace is test data and never ships. The query parameter is read only when `NEXT_PUBLIC_E2E=1`, so a production build ignores it.
- Each board in the manifest (spec 08) names the fixture and index that produces it. That mapping is what lets the design suite and the browser smoke reach the same states.

## 4. The four interactive checks

Interactive design is checked in four ways. The first three are machine checks; the fourth is not, and says so.

These checks read attributes that spec 02 and spec 07 must provide. Assumed here, to be confirmed there: `[data-node-id]` carrying `data-status` on every node (architecture section 5 already says a node sets `data-status`); `data-agent-phase` on the graph root; `data-mode` with the value `replay` or `live` on the mode badge, and nowhere else (rule 4); `data-edge-id` on each edge path and on the packet element that travels it; `data-stage-state` on the stage; `data-telemetry-for="<node id>"` on each telemetry line. If spec 02 names them differently, this section follows spec 02 and the names here are wrong.

### Check 1 — State after each event

For a fixture trace, step the pause index from 0 to the last event. After each step, read

- every `[data-node-id]`'s `data-status`, and
- the graph root's `data-agent-phase`,

and compare with the reducer's transition table applied to the same prefix of the same trace. The reducer is a pure function, so the test imports it (`src/lib/graph/reducer.ts`) and folds the trace itself; the expected value is computed, not written out by hand. A difference is a failure naming the event index, the node and the two values.

This is what makes the graph honest: the DOM and the reducer cannot drift, and `text-delta` and `block` must leave both unchanged.

Tolerance: none. These are strings.

### Check 2 — Timing against the motion tokens

After the event that starts an animation, read the animations off the page:

```js
document.getAnimations().map((a) => ({
  id: a.effect.target.dataset.nodeId ?? a.effect.target.dataset.edgeId ?? null,
  // CSSTransition → transitionProperty; CSSAnimation → animationName; WAAPI → keyframe properties
  property: a.transitionProperty ?? a.animationName ?? null,
  properties: a.effect.getKeyframes().flatMap((k) => Object.keys(k)),
  timing: a.effect.getTiming(),            // duration, delay, easing, iterations, fill
  computed: a.effect.getComputedTiming(),  // activeDuration, endTime
}))
```

Then assert:

1. **Duration and delay are exact.** They are declared, not measured, so `getTiming().duration` and `.delay` must equal the token in `src/lib/motion/tokens.ts` with no tolerance. The test imports the token module directly — Playwright's test file runs in Node — so the tokens are not exposed on the page.
2. **Easing matches after normalisation.** The browser returns the computed form, so `ease-out` comes back as `cubic-bezier(0, 0, 0.58, 1)`. Normalise both sides through the same table of keyword to curve, then compare the four numbers to 3 decimal places.
3. **Only allowed properties animate.** The union of `property` and `properties`, minus the keyframe bookkeeping keys (`offset`, `composite`, `computedOffset`, `easing`), must be a subset of `transform`, `opacity`, `offset-distance`, and the colour properties (`color`, `background-color`, `border-color`, `fill`, `stroke`). Anything else fails: it means something is animating layout.
4. **No SMIL.** `document.querySelectorAll('animate, animateMotion, animateTransform, set')` is empty (D-010). SMIL cannot be read by `getAnimations()` and `prefers-reduced-motion` cannot switch it off.

The drawer is the one exception, because it is a spring and has no declared duration. For it, assert the end state exactly and the time to settle: poll until the drawer's animations list is empty, and require that time to be at or under the token's stated maximum, with a tolerance of 120 ms for scheduling. Record the measured value in the test output so a regression is visible before it crosses the limit.

### Check 3 — Reduced motion

Run the same interaction again with `prefers-reduced-motion: reduce` (`agent-browser set media reduced-motion`, or Playwright's `reducedMotion: 'reduce'` context option). Assert:

1. `document.getAnimations()` is empty at every step, including during the step that animates in the normal run.
2. The final `data-status` of every node, the final `data-agent-phase` and the final `data-stage-state` equal the normal run's final values, read from check 1's own fold of the same trace.
3. No packet element exists, and the idle heartbeat (G-10) is absent.

Same state, no motion. If the reduced-motion run ends anywhere else, the animation is carrying state, which is the bug this check exists to find.

### Check 4 — Feel

Numbers cannot judge whether a run looks good. The milestone pass records a short clip of each featured run, on a desktop and a mobile viewport:

```
agent-browser record start qa/<milestone>/<query-id>-desktop.mp4 "http://localhost:3000/?fixture=<name>" --fps 60 --cursor
```

The owner watches the clips. This is the only check whose verdict is a person's, and it is listed as such in section 7.4. A clip is evidence, not a pass: the pass report says "recorded, awaiting the owner" until the owner answers.

## 5. Keeping the time budget

Every level has a budget, and a budget is kept by cutting named work, never by hoping.

At the pull request level, when the browser smoke is heading past 3 minutes, cut in this order:

1. Design boards whose regions the diff does not touch. (First because they are the most expensive and the least related.)
2. Design boards whose regions the diff touches only through a shared token.
3. Browser smoke cases for areas the diff does not touch, except the four that always run: the fixture replay, approval with approve and with deny, the keyboard pass, and the JavaScript-disabled graph.
4. Nothing else. If the budget still does not fit, the pull request is too large and should be split.

At the milestone level, the order of cuts is the reverse of the step order in the skill: the last step still unfinished is the one that is cut.

**Cut items are named, not silently skipped.** A pull request description lists what was deferred and why, under the heading "Deferred at this level", with one line each. A deep pass report does the same. A check that nobody can see was skipped is worse than a check that failed, because the description then claims something that did not happen (rule 11).

If CI runs out of Actions minutes while the repository is private, the fallback is the same work locally — `pnpm check` plus the browser smoke — reported in the pull request description with the commit it ran against, plus `/code-review` in a session of its own. Spec 10 owns the fallback rule; this spec only says that the content of the level does not change.

## 6. Rules

1. **A bug fix starts with a test that fails without it.** The pull request shows the failure, then the fix. A fix with no failing test first is not a fix, it is a guess.
2. **A flaky test is quarantined the same day, with an issue.** Mark it skipped, open an issue with the two runs that disagreed, and leave it skipped until the issue closes. Never re-run a test until it passes.
3. **"Expected fail" keeps `main` green.** A board region for a screen that does not exist yet runs as a test expected to fail (spec 08). The pull request that builds the screen flips it. A region that passes while marked expected-fail is also a failure: the marker is stale.
4. **Never say something works unless it ran, and say what it ran against.** "Unit tests pass" is not "it works in a browser". "The design check passes" is not "the owner likes it". A measured number comes from a run, never from reading code (rule 11 in `AGENTS.md`).
5. **Every finding in a deep pass becomes an issue.** Nothing is fixed during the pass.
6. **A test names the state it needs** as a fixture and a pause index, not as a sequence of clicks.

## 7. Traceability

Every rule, board and event has a named check and a level. A row with no check is a gap, and a gap is an open question, not a silence.

### 7.1 The eleven rules of `AGENTS.md`

| Rule | Named check | Type | Level |
|---|---|---|---|
| 1 Zero `any`; every boundary Zod-validated | `rule-1-no-any` (lint rule plus `tsc`), and `schema-rejects-invalid` — one invalid case per schema: config, tool input, tool output, `AgentEvent`, UI block, request body | unit, static | commit, pull request |
| 2 The store changes only through the reducer, from `AgentEvent`s | `reducer-is-only-writer` (a source check: the store's setters are called from `lib/graph/` only) and `reducer-ignores-stage-events` (`text-delta` and `block` leave state identical) | unit, static | pull request |
| 3 Nothing on screen is invented | `telemetry-from-event-fields` (every value the trace view and telemetry lines show is traced to a field of an event in the run) and `replay-badge-present` | unit, browser smoke | pull request |
| 4 Replay and live emit the same union; only the mode badge knows which | `adapter-conformance` (recorded stream parts through the live adapter produce events that validate and fold to the same states as the equivalent fixture) and `mode-read-once` (a source check: `data-mode` and the mode value are read in the badge component only) | unit, static | pull request |
| 5 Write actions go through `dispatchContact()` only | `dispatch-is-single-path` (a source check: no other module sends mail) and `contact-forged-recipient-refused` | static, abuse | pull request |
| 6 The agent speaks about Giorgi in the third person, only from `content/` | `system-prompt-snapshot` (the prompt is pinned; a change is a visible diff) and the L-3 red-team pass. Judging whether an answer actually stays in the third person is human — section 7.4 | unit, human | pull request (snapshot), milestone (judgement) |
| 7 Colour comes from tokens; signal colours mark live states only; no gradients, no glow | `check-tokens` (a source check over CSS and components: no raw colour literal, no `linear-gradient`, no `filter: blur` or large `box-shadow` spread) and design check 2 (computed styles per region) | static, design | pull request |
| 8 Durations and easings come from the motion tokens; choreography in CSS or WAAPI; reduced motion honoured | interactive check 2 and interactive check 3 (section 4) | design | pull request for touched boards, milestone for all |
| 9 The graph and the mobile timeline render on the server; client code only animates; no graph library | `graph-without-javascript` (JavaScript disabled: every node and edge is in the HTML and the mobile timeline lists every step) and `no-graph-library` (a dependency check: `@xyflow/react` and friends are absent) | browser smoke, static | pull request |
| 10 `process.env` is read only in `src/env.ts`; no secrets committed | `env-read-once` (a source check) and the secret scan in CI | static | commit (source check), pull request |
| 11 Honesty about verification | The pull request description must carry "How this was verified" naming the command and the commit, and "Deferred at this level". Checked by a person reading the description; the template makes the fields hard to omit | human | pull request |

Rules 1 to 5, 7, 9 and 10 are enforced at the commit or pull request level and need no browser or deployment. Rule 8 needs a browser but not a deployment. Rules 6 and 11 have a human part, listed in 7.4.

### 7.2 The sixteen boards

Every board gets the four checks of spec 08 (layout boxes, computed styles, the interaction, axe). The interaction column below names what the interaction check does for that board, and the fixture that reaches it. "Touched" means the pull request level runs the board when the diff touches its region; all boards run at the milestone.

| Board | State | Interaction check | Reached by | Level |
|---|---|---|---|---|
| D1 | desktop idle | idle heartbeat starts, and stops on run start (G-10); none under reduced motion | no fixture; the loaded page | touched, milestone |
| D2 | desktop run in progress | dimming on `run-start`, packet out on `tool-call` and back on `tool-result`, the phase pill; checks 1, 2 and 3 | `fixture=featured-adr&pause=3` | touched, milestone |
| D3 | desktop finished, stage open | the stage opens on `run-finish`, the graph shifts, the agent node stays centred, `Esc` closes and focus returns to the trigger | `fixture=featured-adr&pause=last` | touched, milestone |
| D4 | desktop approval pending | the node reaches `awaiting-approval`, focus moves to `APPROVE`, both answers end in the right state | `fixture=contact-approval&pause=<request>` | touched, milestone |
| D5 | desktop evaluator failed | `eval-result` with a failure puts the evaluator node in `error` and the agent in `FAILED`, and the failure is shown | `fixture=eval-failure&pause=last` | touched, milestone |
| D6 | desktop agent trace mode | every value shown is a field of an event in the run (rule 3) | `fixture=featured-adr&pause=last`, trace mode | touched, milestone |
| D7 | desktop MCP mode | the connection snippets are present and copyable | no fixture | touched, milestone |
| D8 | desktop dock focused | `Cmd+K` focuses the input, chips are in tab order, each chip starts its run by keyboard | no fixture | touched, milestone |
| M1 | mobile idle | the timeline is in the HTML with JavaScript disabled | no fixture, 390×844 | touched, milestone |
| M2 | mobile run in progress | every step appears in order; checks 1, 2 and 3 | `fixture=featured-adr&pause=3`, 390×844 | touched, milestone |
| M3 | mobile bottom sheet | the sheet opens on `run-finish` and closes by `Esc` and by the handle | `fixture=featured-adr&pause=last`, 390×844 | touched, milestone |
| M4 | mobile approval pending | as D4, on the sheet | `fixture=contact-approval&pause=<request>`, 390×844 | touched, milestone |
| N1 | sheet: node states | one region per status — `idle`, `active`, `done`, `error`, `awaiting-approval`, `denied` — each reached by its own fixture index and compared by `data-status` | one fixture per status | touched, milestone |
| N2 | sheet: blocks | `ADRCard` (both the naive and the enterprise variant), `TopologyCard`, `StackMatrix`, `ContactCard`; the `SAMPLE` tag present while any item is `sample: true` (D-016) | `fixture=blocks-all&pause=last` | touched, milestone |
| N3 | sheet: top strip and dock | the mode switcher moves between `HUMAN UI`, `AGENT TRACE` and `MCP`; the runtime label is read from the environment, never a literal | no fixture | touched, milestone |
| R1 | the `/resume` page | reads correctly with JavaScript disabled; axe clean | `/resume` | touched, milestone |

Whether each board looks and feels right is human — section 7.4.

### 7.3 Every `AgentEvent`

From architecture section 4. "State" is interactive check 1 for that event; "timing" is check 2.

| Event | Named check | Type | Level |
|---|---|---|---|
| `run-start` | `event-run-start` — agent to `PLANNING`, other nodes dim; state and timing on D2 and M2 | unit, design | pull request |
| `tool-call` | `event-tool-call` — agent to `ROUTING`, node active, a packet element exists on the edge; state and timing | unit, design | pull request |
| `tool-result` | `event-tool-result` — node to done, packet returns, the telemetry line shows the event's measured `durationMs` and nothing else | unit, design | pull request |
| `tool-error` | `event-tool-error` — node to `error`, the message shown is the event's | unit, design | pull request |
| `approval-request` | `event-approval-request` — node to `awaiting-approval`, the run pauses, focus moves to the buttons, `aria-live` announces it | unit, browser smoke | pull request |
| `approval-response` | `event-approval-response` — approved goes to active, denied goes to `denied`; both paths asserted | unit, browser smoke | pull request |
| `synthesis-start` | `event-synthesis-start` — agent to `SYNTHESIZING` | unit, design | pull request |
| `text-delta` | `event-text-delta-no-graph-change` — graph state identical before and after; the stage channel receives it | unit | pull request |
| `block` | `event-block-no-graph-change` — graph state identical; the block validates and renders in the stage | unit | pull request |
| `eval-result` | `event-eval-result` — evaluator to verified or failed; each of the evaluator's four checks has a passing and a failing case | unit, design | pull request |
| `run-finish` | `event-run-finish` — agent to `VERIFIED` or `FAILED`, the stage opens, token usage and total ms come from the event | unit, browser smoke, design | pull request |
| `run-error` | `event-run-error` — agent to `ERROR`, the message shown is the event's | unit, design | pull request |

Two cross-cutting checks over the whole union:

- `event-union-exhaustive`: the reducer has a tested transition for every member of the union. Adding a member without a test fails this check.
- `traces-validate`: every file in `traces/` and `tests/fixtures/` validates against the schema. A contract change that breaks a recorded trace fails here (architecture section 8).

### 7.4 What only a person can judge

| What | Who | When |
|---|---|---|
| Whether the motion feels right: pace, weight, whether the run reads as one gesture | the owner, from the clips of interactive check 4 | each milestone pass |
| Whether a board's implementation looks like the design beyond boxes and computed styles | the owner, from the deep pass screenshots | each milestone pass |
| Whether the agent's prose about Giorgi is accurate, in the third person, and not embarrassing (rule 6) | the owner | each milestone pass, and before launch |
| Whether sample content is replaceable text rather than a rewrite (D-016) | the owner | P-7 |
| Whether a pull request description honestly says what it ran against (rule 11) | the reviewing session, then the owner at merge | every pull request |
| A screen-reader pass of a run (R-6) | a session, by hand, recorded in the session log | the milestone where R-6 lands, then each milestone pass |
| Whether a finding is blocking | the owner | each milestone pass |

## 8. The milestone deep pass

The playbook is `.claude/skills/qa-pass/SKILL.md`. In outline: preconditions, then boards and interactions, accessibility, performance on a preview deployment, the exploratory `dogfood` session, the clips, `/code-review high` over the milestone's whole diff, and a report in `docs/log/` with one issue per finding. `/security-review` runs once more before launch (P-9), outside the 90 minutes.

Entering it needs three things: the owner's go-ahead, the milestone's issues closed, and a preview deployment URL. It is the only level that needs a deployment.

## How this is verified

- **The pull request budget fits 5 minutes.** `pnpm check` in CI is about 2 minutes and `pnpm test:e2e` is capped at 3; 2 + 3 = 5. Both numbers are estimates until F-5 exists, and the first measured run replaces them here. The cap is enforced by Playwright's global timeout, not by hope: when the suite does not fit, section 5 says what is cut and the cut is named in the description.
- **No level below the milestone needs a deployment.** Commit level runs on staged files. Pull request level runs `pnpm check` and a browser smoke against the local production build, and reads boards from `design/`. Only section 8 names a preview URL.
- **Coverage is complete by construction.** Section 7.1 has a row for each of the eleven rules in `AGENTS.md`; 7.2 has a row for each of the sixteen boards (D1–D8, M1–M4, N1–N3, R1); 7.3 has a row for each of the twelve members of `AgentEvent` in architecture section 4, plus the two cross-cutting checks. Anything a machine cannot judge is in 7.4 with a person and a time against it.
- **Not yet verified.** No check in this spec has been run: there is no application code, no `node_modules` and no CI. Every duration here is an estimate or a cap. The attribute names in section 4 are assumptions on spec 02 and spec 07 and will be wrong if those specs choose other names. The `qa-pass` skill is untested for the same reason.
