# 09 — Quality and testing

> Roadmap tasks: F-3 (this spec), P-5 (performance budgets), P-8 (deep QA and review pass), L-3 (abuse pass). Also names the verification for G-6 (run choreography), R-6 (accessible run log) and A-4 (contact approval on the live path).
> Decisions: D-001 (one `AgentEvent` union, pure reducer), D-005 (recorded traces are labelled), D-010 (choreography in CSS or WAAPI, no SMIL), D-012 (our own graph view), D-013 (launch is recorded runs plus contact), D-014 (launch protection), D-016 (sample content gate), D-017 (the repository is private until launch), D-018 (contact on the live path is draft, then approve).
> Owned elsewhere, cited here and never redefined: the attributes tests may read — spec 02, "Attributes tests may read". The scripts — spec 00 §2. The rules table and the hook stages — spec 00. Node statuses and agent phases — spec 01, used by spec 02's reducer. Fixtures and test-only routes — spec 03 §7. Tokens — spec 07 §2. The four board checks and the board manifest — spec 08 §5. The pull request description's headings — spec 10 §3.

Quality here means two things: the app does what the specs say, and it moves the way the design says. Static comparison cannot see the second one, so interactive behaviour is checked by reading state and animation timing out of the running page.

Cost is a constraint, not an afterthought. The last project spent its free Actions minutes in three days by running browser tests and a review on every push, and a full design run took over twenty minutes. So checks are grouped into three levels, each with a budget, and the expensive work happens once per milestone instead of once per push.

## 1. The three levels

The level names are fixed (R3): **commit level**, **pull request level**, **milestone level**. What CI runs on each push is *the fast part of the pull request level*, not the whole level.

| Level | When | Budget | What runs | Where |
|---|---|---|---|---|
| Commit | every `git commit` | 20 s | `pnpm format` and `pnpm lint` on staged files | lefthook `pre-commit`, local |
| — | every `git push` | about 1 min | `pnpm typecheck` over the project and `pnpm check:secrets` (R22) | lefthook `pre-push`, local |
| Pull request | every push, then once on the final head | 5 min of check time | `pnpm check` on every push; `pnpm test:e2e` once on the final head; the touched design boards, budgeted separately | CI for `pnpm check`; the authoring session, locally, for the rest, while the repository is private |
| Milestone | the milestone's issues are closed and the owner says go | 90 min, with reserve | the deep pass (section 8, `.claude/skills/qa-pass/`) | a session of its own |

### Commit level

`lefthook.yml` (spec 00 owns it) runs `pnpm format` and `pnpm lint` — oxfmt and oxlint, not Prettier — on staged files, inside 20 s. Nothing here starts a browser or a build.

`pnpm typecheck` is on the `pre-push` stage, not `pre-commit`: `tsc` has no staged-file mode, so a whole-project `tsc --noEmit` is the only honest answer and it is too slow for every commit (spec 00 §1). It is the one part of that stage whose cost grows with the repository; if the pre-push stage outgrows its minute once F-5 exists, the work to cut is named there, in spec 00, not here.

`pnpm check:secrets` is gitleaks, pinned by checksum, and runs on `pre-push` beside the type-check and in CI's `static` job with full history (R22).

### Pull request level

The repository is private until launch (D-017), so Actions minutes are metered and shared with the owner's other work. The level is therefore split, and the budget governs **check time** — the time the suites themselves take. Setup is listed separately because it is paid per job or per machine and no cap on it would be honest.

| Item | Where | Check time | Counts against the 5 minutes |
|---|---|---|---|
| `pnpm check` — lint, format check, type-check, unit tests | CI, every push (the fast part) | ~2 min | yes |
| `pnpm test:e2e` — the browser smoke, Chromium | local, once on the final head | ≤ 3 min | yes |
| the JavaScript byte budget for `/`, read from the build `pnpm test:e2e` already made | local, same run | < 10 s | yes, inside the 3 min |
| checkout, `setup-node`, `corepack enable`, `pnpm install --frozen-lockfile` | CI job overhead | 30–60 s warm, over 2 min cold — `actions/cache` has no `restore-keys`, so every lockfile change is a cold install | no |
| `next build` with the React Compiler on, which the browser smoke needs | local setup | 30–90 s, estimated | no |
| `pnpm exec playwright install --with-deps chromium` | local setup, once per machine | 30–60 s cold | no |
| the touched design boards, `pnpm test:design --board <id>` (R19) | local, the author | ≤ 2 min per board, ≤ 4 min in total | no — budgeted separately, see below |

**2 + 3 = 5 minutes of check time.** Both figures are estimates until F-5 exists; the first measured run replaces them here, and the setup lines above are where those measurements land.

The browser smoke and the fixture-driven design boards need `/?fixture=…&pause=…`, which exists only when `NEXT_PUBLIC_E2E=1` (R6, spec 03 §7). A production or preview deployment never carries that variable, and spec 00 rule 19's test asserts it does not. So both run against a **local production build with the flag** — `next build && next start` with `NEXT_PUBLIC_E2E=1` — and never against a deployment.

**Design boards at the pull request level** (R19): the author runs the boards whose regions the pull request builds or touches, by board id from the manifest, and reports them under "How it was verified". Because the author's own report is not evidence, the reviewing session re-runs those boards whenever the pull request changes a region's status to `enforced`. The whole suite runs at the milestone level. The design suite is not in CI while the repository is private and its duration is unmeasured (spec 08 §5.6 says where the measurement is recorded); once the repository is public, CI runs the touched boards on each push.

These boards are budgeted separately from the 5 minutes, because how many run depends on the diff, and the settled 5-minute budget names only `pnpm check` and `pnpm test:e2e`. Whether the orchestrator wants them inside that number is an open point, recorded in the pull request.

Once the repository is public (P-9), the build and the browser smoke move into CI as a `browser` job on **every pull request push, with a 20-minute timeout** (R26), and the authoring session stops running them by hand. The check time does not change; the work moves.

The Claude review runs once per pull request — opened, reopened, ready for review — never per push. Spec 10 owns that workflow and the fallback for when Actions has no minutes.

Nothing at this level needs a deployed preview: the suites run against the local build, and the design checks read the pinned boards in `design/`.

### Milestone level

The deep pass. It runs only when the owner has given the go-ahead and the milestone's issues are closed. Its steps are time-boxed to 82 minutes with 8 minutes of reserve, inside the 90-minute cap, and it fixes nothing: every finding becomes a GitHub issue. Fixing inside the pass would mean the pass no longer reports the state of the milestone it was measuring.

## 2. Test types

Spec 00 §3 owns the folder layout: `tests/unit/`, `tests/e2e/`, `tests/design/`, `tests/fixtures/`. No other test folder is assumed.

| Type | Tool | Covers | Files | Level |
|---|---|---|---|---|
| Unit | Vitest | the reducer (including malformed input), the evaluator's four checks, every schema, the live adapter, `layout.ts`, the block registry, the read tools, `dispatchContact()` with the Resend client stubbed | `tests/unit/` | commit (through `pnpm check`), pull request, milestone |
| Browser smoke | Playwright, Chromium, against the local production build with `NEXT_PUBLIC_E2E=1` | one fixture replay end to end; the contact run's approve path and deny path; keyboard (`Cmd+K`, tab order, `Esc` closing the stage when no approval is pending); reduced motion; the graph and the mobile timeline present with JavaScript disabled; the Markdown negotiation (`Accept: text/markdown` gets Markdown with `Vary: Accept`); axe on the idle and the finished state | `tests/e2e/` | pull request (local, final head), milestone |
| Design | Playwright, spec 08 §5's four checks: 5.1 layout and style, 5.2 pixel comparison (milestone and CI only), 5.3 interaction and motion, 5.4 accessibility | every board region in the manifest | `tests/design/` | pull request for the touched boards, run by the author (R19); milestone for all |
| Contract | Vitest; one case in the browser smoke | every file in `traces/` and `tests/fixtures/` validates against the `AgentEvent` schema; the MCP tool list matches the registry **and** the route handler answers an `initialize` and a `tools/list` JSON-RPC body, including `serverInfo.version` (R18); `/llms.txt` is generated from the registry; the live adapter's `switch` over `ai`'s `TextStreamPart` union is exhaustive at compile time, so a renamed part in a minor `ai` release fails `pnpm typecheck` rather than production | `tests/unit/`; the negotiation in `tests/e2e/` | pull request, milestone |
| Performance | the build output; `pnpm exec agent-browser vitals`; Lighthouse | a JavaScript byte budget for `/`, read from the browser smoke's own build at the pull request level; lab LCP and CLS at the milestone level only | `tests/unit/` for the byte budget; the deep pass for the lab run | byte budget: pull request. LCP, CLS: milestone |
| Abuse | Playwright and `curl` against the local build; a session for L-3 | `/api/contact`: a forged recipient, oversized input, a missing or malformed body, repeated requests. `/api/agent`: a body with anything besides `{ prompt }`, an over-length prompt, and that it cannot send mail (R9: the `contact_dispatch` tool returns a draft and never sends). In M6, the red-team pass against the system prompt and the shared limits | `tests/e2e/` for the endpoints; L-3 is a session, not a file | pull request for the endpoints; milestone for L-3 |

Five notes.

- **Why the byte budget sits where it does.** A byte budget needs build output, and while the repository is private no CI job runs `pnpm build`. So it is read locally from the build the browser smoke already makes, and named in the pull request description beside the smoke result. At P-9 it moves into the `browser` job with the build.
- **Why the Markdown check is a browser test.** The negotiation is a `rewrites()` entry in `next.config.ts` (spec 05 §2.2). A unit test can read the config object but exercises no routing, no content type and no `Vary` header. It costs one request against the build that is already running.
- **BotID is not in the abuse suite.** `checkBotId()` returns "not a bot" in development and its behaviour against a local production build is undocumented (R25, spec 06 §9). The check is a unit test with the module mocked, asserting `checkBotId()` is the handler's first call. Claiming more than that would be a claim about something that never ran.
- **The browser smoke is one suite, not a per-feature suite.** It may grow only while it stays inside 3 minutes. When it does not, the newest test moves to the design suite or to the deep pass, and the move is named in the pull request that makes it.
- **The byte budget only ever goes down** (architecture §10). A pull request that raises it needs the owner.

## 3. Reaching a state deterministically

Spec 03 §7 owns the fixtures and the test-only routes. They exist only when `NEXT_PUBLIC_E2E=1`, and never on a production or preview deployment (R6).

- `/?fixture=<name>&pause=<index|last>` replays a fixture trace from `tests/fixtures/` and stops at that event. The names are spec 03's: `adr-run`, `stack-run`, `harness-run`, `contact-run`, `eval-fail-run`, `tool-error-run`.
- `/e2e/states` renders every node, block, top strip and dock state on one page. The component sheets N1–N3 are checked there, because no single run can show `error` and `denied` at once.

Every check below names the state it needs as a route, so no test drives the app through clicks to arrive somewhere. Fixture traces are test data and never ship.

## 4. The five interactive checks

Interactive design is checked in five ways. The first four are machine checks; the fifth is not, and says so. (It was four until D-026 added the camera, which the collector of check 2 cannot see.)

The attributes these checks read are defined once, in spec 02's section "Attributes tests may read" (R1), and are cited here, never redefined: `data-node-id`, `data-kind` (agent, memory, tool, evaluator, and D-026's chip, check, output, registry, protocol), `data-status`, `data-phase` (on the **agent node**), `data-lit` (an item chip), `data-telemetry`, `data-edge-id`, `data-mode` (app root: human, trace, mcp), `data-source` (app root: replay, live), `data-run` (app root: idle, running, awaiting-approval, finished), `data-follow` (app root: frame, track, off), `data-stage` (stage root: closed, open), `data-chip-id`, `data-region`, `data-part`.

**There is a fifth check, and it is a machine check: check 5, the camera** (D-026). It is separate because the camera is not an `Animation` and the collector of check 2 cannot see it.

Statuses and phases come from spec 01 (R4) and differ by node kind: memory `idle | active | done | error`; tool the same plus `awaiting-approval | denied`; evaluator `idle | verified | failed | ungrounded`. Agent phases: `IDLE, PLANNING, ROUTING, SYNTHESIZING, AWAITING_APPROVAL, VERIFIED, FAILED, ERROR`.

### Check 1 — Wiring: state after each event

**This is a wiring check, not a semantic one.** It proves that the store reaches the DOM and that `text-delta` and `block` move neither. It cannot prove a transition is *right*: it folds the trace with the production reducer and compares against the DOM that same reducer produced, so a reducer with the wrong transition table is green. The transitions themselves are hand-written expectations in `tests/unit/`, and section 7.3 names those as the check for semantics.

For a fixture trace, step the pause index from 0 to the last event. After each step read

- every `[data-node-id]`'s `data-status`,
- the agent node's `data-phase`,
- the app root's `data-run` and `data-source`,
- the stage root's `data-stage`,

and compare with the reducer (`src/lib/graph/reducer.ts`) folded over the same prefix of the same trace. A difference is a failure naming the event index, the element and the two values. Tolerance: none, these are strings.

The run's source is read from `data-source` on the app root. Which component may read the source value in code is a `check:rules` row (spec 00 rule 4), not a browser assertion.

### Check 2 — Timing against the motion tokens

**Record, do not sample.** `document.getAnimations()` returns only animations currently in effect, so a single read after the step lands outside the window for a short token: the "only allowed properties animate" assertion would then pass on an empty array, which is a false pass on the check that exists to catch a layout animation.

So a collector is installed in the page **before** the action (R21). It listens for `transitionrun` and `animationstart` on `document` — both bubble — and also walks `document.getAnimations()` on each frame, pushing into one page global:

```js
// installed by addInitScript before the interaction
{ nodeId, edgeId, part,                    // from the target's dataset
  property,                                // transitionProperty or animationName
  properties: anim.effect.getKeyframes().flatMap(Object.keys),
  timing: anim.effect.getComputedTiming(),  // duration, delay, easing, iterations, activeDuration
}
```

The assertions then run over everything collected, order-independently:

1. **The record is non-empty** for any event the choreography table in spec 07 gives a row. "Nothing animated" can never read as a pass.
2. **Duration and delay are exact.** `getComputedTiming().duration` and `.delay` must equal the token in `src/lib/motion/tokens.ts`, no tolerance: they are declared, not measured. Specs 07 §4 and 08 §5.3 read the same property. The test imports the token module directly — the Playwright test file runs in Node — so the tokens are not exposed on the page.
3. **Easing matches after normalisation.** The browser returns the computed form, so `ease-out` comes back as `cubic-bezier(0, 0, 0.58, 1)`. Normalise both sides through the same keyword-to-curve table and compare the four numbers to 3 decimal places.
4. **Only allowed properties animate.** The union of `property` and `properties`, minus the keyframe bookkeeping keys (`offset`, `composite`, `computedOffset`, `easing`), must be a subset of `transform`, `opacity`, `offset-distance` and the colour properties (`color`, `background-color`, `border-color`, `fill`, `stroke`). Anything else fails: it means something is animating layout. Spec 07 §1 forbids the same list by name.
5. **No SMIL.** `document.querySelectorAll('animate, animateMotion, animateTransform, set')` is empty (D-010). SMIL cannot be read this way and `prefers-reduced-motion` cannot switch it off.

Two notes the first run needs.

- If the phase pill animates its own `width`, assertion 4 fails, and it is right to: `width` is a layout property. The fix belongs in spec 02's choreography, not here.
- **The stage spring is the one exception.** It is a spring with no declared duration, so assertion 2 exempts it **by target**, not by "has no duration" — Motion normally compiles a spring to a `linear()` easing with a computed duration that matches no token, and when it falls back to the main thread no animation appears at all. It is asserted by end state and by settle time (R21): poll the stage root's computed `transform` until it stops changing, and require that time to be at or under the token's cap, with 120 ms for scheduling. Polling the computed transform works whichever engine Motion picks; waiting for an empty animation list does not, because an empty list on the first poll would satisfy the cap having measured nothing. The measured value is printed so a regression is visible before it crosses the cap.

### Check 3 — Reduced motion

Run the same interaction again with `prefers-reduced-motion: reduce` (Playwright's `reducedMotion: 'reduce'`; `pnpm exec agent-browser set media reduced-motion` by hand), with the same collector installed first. Assert:

1. **Nothing collected has a duration above zero** (R21). Not "the animations list is empty": a CSS animation with `animation-duration: 0s` would still create an object that runs and finishes, so whether it appears depends on which frame you read — which is why spec 02 §7 and spec 07 §4.3 use `animation: none` and `transition: none` rather than a zeroed duration. The criterion is the one specs 07 and 08 use.
2. **Nothing collected has infinite iterations.** `getComputedTiming().duration` reports one iteration, so an infinite animation can report a zero or tiny duration while never ending. `activeDuration` of `Infinity` is a failure under reduced motion whatever the iteration duration.
3. **No packet animation is collected.** Not "no packet element exists": `EdgePacket` is in the server HTML either way, because D-012 wants the graph complete in the first HTML. The element may be there; it may not animate.
4. **The final state matches.** The final `data-status` of every node, the agent node's `data-phase`, and the app root's `data-run` equal the normal run's final values, read from check 1's own fold of the same trace.

Same state, no motion. If the reduced-motion run ends anywhere else, the animation is carrying state, which is the bug this check exists to find.

### Check 4 — The camera (D-026)

The camera is one soft critically damped spring over `x`, `y` and log `z`, advanced in a
`requestAnimationFrame` loop and retargeted mid-flight with its velocity kept (spec 11 §4.5). It has
no declared duration and no easing, so **it never appears in check 2's collector, and its absence
there is expected** — the opposite of the stage spring's rule, which is why it is its own check and
not an exemption in check 2.

What this check is really for: the owner rejected three cameras, with "camera jumps right and left",
then "the camera moves left and right and also crazy fast and it's kinda hard to follow". The answer
was to make the camera almost still, and these are the assertions that keep it that way.

Install a sampler before the interaction: one `requestAnimationFrame` loop reading the world layer's
computed `transform` into a page global, each sample with its timestamp, `x`, `y` and the scale.
Play the fixture. Then assert, over the samples:

1. **The agent does not move.** Its screen position — computed from each sample's transform and the
   layout's own `cx`, `cy` — is the same at every sample, within 1 px, **except across the one
   stage shift**, which is identified by `data-stage` changing and is the only translation the
   project has. This is the assertion the whole design rests on.
2. **Zoom is outward only.** The scale is monotonically non-increasing from `run-start` to the last
   `tool-result`, and returns to the idle framing only at `run-finish`.
3. **At most `value.camera-zoom-steps-max` steps.** A step is a run of consecutive samples in which
   the scale changes; four of them is a failure, and the count is printed either way.
4. **Each step settles, and does not overshoot.** A step stops changing within
   `motion.duration.camera-settle-cap`, with 120 ms for scheduling, measured the way the stage
   spring's is; and within one step there is no sign change in the per-sample delta on any axis,
   because a critically damped spring cannot overshoot.
5. **No step overlaps a packet's arrival or the stage opening.** A step's sample window does not
   intersect a packet animation's last 100 ms, nor the stage spring's window. The pacer is what
   makes this true, and this is where it is checked from the outside.
6. **A featured run needs no step at all.** Over `adr-run` at 1440 × 900 the scale never changes,
   because the world's layout satisfies spec 11 §2.2's first constraint. A step here is a layout
   regression and is reported as one, naming the box that did not fit.
7. **Reduced motion.** With `prefers-reduced-motion: reduce`, the layer's `transform` is byte-equal
   before and after the whole run. Not a faster zoom: no zoom.
8. **Manual input pauses FOLLOW.** A drag, then an event that would otherwise step: the transform
   does not change. RECENTER, then the next event: it may. In STILL, no event ever changes it.

The pacer is checked separately and is not motion: `tests/unit/pacer.test.ts` asserts each cost is
the sum of its own duration tokens and that the longer of the recorded gap and the cost wins, and
`tests/e2e/pacing.spec.ts` reads a featured run's wall-clock length against spec 11 §5.1's designed
10.7 s.

### Check 5 — Feel

Numbers cannot judge whether a run looks good. The milestone pass records a short clip of each featured run, desktop and mobile, and the owner watches them. This is the only check whose verdict is a person's, and it is listed as such in section 7.4. A clip is evidence, not a pass: the pass report says "recorded, awaiting the owner" until the owner answers.

## 5. Keeping the budget

Every level has a budget, and a budget is kept by cutting named work, never by hoping.

At the pull request level, when the browser smoke heads past 3 minutes, cut in this order:

1. Browser smoke cases for areas the diff does not touch, except the five that always run: the fixture replay, the contact run's approve path, its deny path, the keyboard pass, and the JavaScript-disabled graph.
2. Nothing else. If it still does not fit, the pull request is too large and should be split.

The touched design boards are a separate, selective run (R19) and are not inside that 3 minutes; they are cut by dropping boards whose regions the diff touches only through a shared token, lowest-risk first. A board whose region the pull request changes to `enforced` is never cut: the reviewing session re-runs it.

At the milestone level, the order of cuts is the reverse of the step order in the skill: the last step still unfinished is the one that is cut, and the 8 minutes of reserve are spent before anything is cut at all.

**Cut items are named, not silently skipped.** Spec 10 §3 settles the pull request description as exactly five headings — `What changed`, `How it was verified`, `Not verified`, `Deferred at this level`, `Open questions` — and no others, so a check cut to stay inside a budget goes under **"Deferred at this level"**, one line each, naming what was skipped and why. A deep pass report does the same in its own "How it was verified" section. A check nobody can see was skipped is worse than one that failed, because the description then claims something that did not happen (rule 11).

## 6. Rules

1. **A bug fix starts with a test that fails without it.** The pull request shows the failure, then the fix.
2. **A flaky test is quarantined the same day, with an issue.** Mark it skipped, open an issue with the two runs that disagreed, leave it skipped until the issue closes. Never re-run a test until it passes.
3. **"Expected fail" keeps `main` green.** A board region for a screen that does not exist yet runs as a test expected to fail (spec 08). The pull request that builds the screen flips it to `enforced`. A region that passes while still marked expected-fail is also a failure: the marker is stale.
4. **Never say something works unless it ran, and say what it ran against.** "Unit tests pass" is not "it works in a browser". A measured number comes from a run, never from reading code (`AGENTS.md` rule 11).
5. **Every finding in a deep pass becomes an issue.** Nothing is fixed during the pass.
6. **A test names the state it needs** as a fixture route or `/e2e/states`, not as a sequence of clicks.

## 7. Traceability

Every rule, board and event has a named check and a level. A row with no check is a gap, and a gap is an open question, not a silence.

Source checks are rows of `pnpm check:rules`, not scripts of their own (R2); spec 00 owns the rules table they live in.

### 7.1 The eleven rules of `AGENTS.md`

| Rule | Named check | Type | Level |
|---|---|---|---|
| 1 Zero `any`; every boundary Zod-validated | `pnpm typecheck` plus the oxlint rule against `any`; `schema-rejects-invalid` — one invalid case per schema: config, content item, tool input, tool output, `AgentEvent`, UI block, `/api/contact` body, `/api/agent` body | unit, static | commit, pull request |
| 2 The store changes only through the reducer, from `AgentEvent`s | `check:rules` row *reducer is the only writer* (the store's setters are called from `src/lib/graph/` only); `reducer-ignores-stage-events` (`text-delta` and `block` leave state identical); `reducer-malformed-input` (parallel tool calls, a tool called twice, a duplicate `tool-result`, any event after `run-finish` ignored per R9, and a `run-start` mid-run starting a fresh run) | unit, static | pull request |
| 3 Nothing on screen is invented | `telemetry-from-event-fields` (every value in `data-telemetry` and in the trace view is a field of an event in that run; nothing is summed in the browser, R16); `source-badge-matches` (the badge text `REPLAY · recorded <date>` or `LIVE` agrees with `data-source`) | unit, browser smoke | pull request |
| 4 Replay and live emit the same union; only the badge knows which | `adapter-conformance` (recorded stream parts through the live adapter produce events that validate and fold to the same states as the equivalent fixture); `adapter-awaited` (the last two events of every stream are `eval-result` and `run-finish`, R11); `adapter-part-type-exhaustive` (a compile-time exhaustive `switch` over `ai`'s `TextStreamPart` union); `check:rules` row *the run source is read once* (`useRunSource()` / `run.source` outside `src/components/telemetry/` fails) | unit, static | pull request |
| 5 Write actions go through `dispatchContact()` only | `check:rules` row *one dispatch path* (no other module imports the mail client); `dispatch-mock-path` (no key → the result says `mocked`, never `sent`); `dispatch-reply-to` (the visitor's address is `Reply-To`, the recipient is server configuration, D-015); `dispatch-logs-nothing` (no log line carries the body or either address, architecture §13); `contact-forged-recipient-refused`; `agent-cannot-send` (the `contact_dispatch` tool returns a draft and never calls the mail client, R9) | unit, static, abuse | pull request |
| 6 The agent speaks about Giorgi in the third person, only from `content/` | `system-prompt-snapshot` (the prompt is pinned; a change is a visible diff); `check:content` (every content item validates and carries its id). Whether an answer actually stays in the third person is human — §7.4 — and L-3 probes it | unit, static, human | pull request (snapshot), milestone (judgement) |
| 7 Colour comes from tokens; signal colours mark live states only; no gradients, no glow | `check:rules` row *no raw colour* (no colour literal and no named colour outside the token files; no `linear-gradient`; no `filter: blur`); `design:tokens --check` (the token values equal the pinned design source); spec 08 §5.1 layout and style, per region | static, design | pull request |
| 8 Durations and easings come from the motion tokens; choreography in CSS or WAAPI; reduced motion honoured | interactive checks 2 and 3 (§4), which are spec 08 §5.3 applied to every board that animates. **Two animations are outside the collector by name** (D-026): the stage spring, which must be present in it, and the camera, which must be absent from it and is checked frame by frame instead (spec 07 §4.5 and §4.6) | design | pull request for touched boards, milestone for all |
| 9 The graph and the mobile timeline render on the server; client code only animates; no graph library | `graph-without-javascript` (JavaScript disabled: every one of the world's twenty-eight nodes, twenty-nine edges and seven zones is in the HTML, the mobile timeline lists every step, and the world layer carries the server's overview transform so the world is framed before hydration — R12 as amended by D-026); `check:rules` row *no graph library* (`@xyflow/react` and friends absent from the manifest, which D-026 does not change: pan and zoom are ours) | browser smoke, static | pull request |
| 10 `process.env` is read only in `src/env.ts`; no secrets committed | `check:rules` row *env read once*; `pnpm check:secrets` (gitleaks, pinned by checksum) on `pre-push` and in CI's `static` job with full history (R22); `no-fixture-in-prod` (a build without `NEXT_PUBLIC_E2E=1` serves no fixture route, spec 00 rule 19) | static, browser smoke | commit, pull request |
| 11 Honesty about verification | The pull request description's five headings (spec 10 §3) carry what ran, against which commit, what was deferred, and what did not run. Checked by the reviewing session reading the description, and by the `check:rules` row that fails any file under `docs/log/` without the words "How it was verified" (R23, R28) | static, human | pull request |

Rules 1 to 5, 7, 9 and 10 need no browser and no deployment. Rule 8 needs a browser, not a deployment. Rules 6 and 11 have a human part, in §7.4.

### 7.2 The sixteen boards

Every board gets spec 08 §5's four checks: 5.1 layout and style, 5.2 pixel comparison (milestone and CI only), 5.3 interaction and motion, 5.4 accessibility. The column below names what 5.3 does for that board and the route that reaches it. Fixture names are spec 03 §7's (R5); `pause` takes an index or `last`.

At the pull request level a board runs when the diff builds or touches its region, run by the author, and re-run by the reviewer when the region becomes `enforced` (R19). All sixteen run at the milestone level.

| Board | State | Interaction check (5.3) | Reached by | Level |
|---|---|---|---|---|
| D1 | desktop idle | the idle heartbeat starts, and stops on `run-start` (G-10); nothing collected under reduced motion; the approve/deny space below the contact node is reserved and empty (R13) | `/` | touched, milestone |
| D2 | desktop run in progress | dimming on `run-start`, a packet out on `tool-call` and back on `tool-result` with one fixed duration token whatever the edge length (R7), the phase pill; checks 1, 2, 3 and 4 | `/?fixture=adr-run&pause=4` | touched, milestone |
| D3 | desktop finished, stage open | the stage opens on `run-finish`, **the camera settles to the overview shifted for the stage** (D-026; there is no separate graph shift), `Esc` closes it and focus returns to the trigger; the stage is not a modal and never traps focus (R14) | `/?fixture=adr-run&pause=last` | touched, milestone |
| D4 | desktop approval pending | on `run-finish` with a pending approval the phase is `AWAITING_APPROVAL`, `data-run` is `awaiting-approval` and the stage opens on the contact card; focus moves to `APPROVE`; `Esc` neither closes nor denies (R14); the node body does not change size (R13); `APPROVE` posts to `/api/contact` and then `tool-result` or `tool-error` arrives with a measured duration; `DENY` emits `approval-response` and the node becomes `denied` (R9) | `/?fixture=contact-run&pause=last` | touched, milestone |
| D5 | desktop evaluator failed | `eval-result` with a failing verdict puts the evaluator node in `failed` (`ungrounded` for the tool-use check) and the agent in `FAILED`, and the failing check is named on screen | `/?fixture=eval-fail-run&pause=last` | touched, milestone |
| D6 | desktop trace mode | `data-mode` is `trace`; raw events only, and every count or total on screen is a field of an event — `run-finish` carries the totals, nothing is summed in the browser (R16) | `/?fixture=adr-run&pause=last`, trace mode | touched, milestone |
| D7 | desktop MCP mode | `data-mode` is `mcp`; the endpoint and the connection snippets are present and copyable | `/` in MCP mode | touched, milestone |
| D8 | desktop dock focused | `Cmd+K` focuses the input; every `[data-chip-id]` is in tab order and starts its run by Enter; the input is disabled with an explanation while live prompts are off | `/` | touched, milestone |
| M1 | mobile idle | the timeline is in the HTML with JavaScript disabled | `/` at 390×844 | touched, milestone |
| M2 | mobile run in progress | every step appears in order; checks 1, 2 and 3 (there is no camera on a phone) | `/?fixture=adr-run&pause=4` at 390×844 | touched, milestone |
| M3 | mobile bottom sheet | the sheet opens on `run-finish`, traps focus while open because it covers the page (R14), and closes by `Esc` and by the handle | `/?fixture=adr-run&pause=last` at 390×844 | touched, milestone |
| M4 | mobile approval pending | as D4, on the sheet, with its focus trap | `/?fixture=contact-run&pause=last` at 390×844 | touched, milestone |
| N1 | sheet: node states | one region per kind and status (R4): memory `idle active done error`; tool those plus `awaiting-approval denied`; evaluator `idle verified failed ungrounded`; the agent's eight phases. **D-026 adds**: an item chip `idle lit`, a check node `idle pass fail`, the output node `idle active done`, the registry and a protocol node, the agent's rail and a tool's IN/OUT strip. Compared by `data-kind`, `data-status`, `data-phase` and `data-lit` | `/e2e/states` (R6) | touched, milestone |
| N2 | sheet: blocks | all **seven** blocks: ADR card with its naive and enterprise toggle, topology card, stack matrix, contact card, `repo-card` (R8), and the sequence diagram and code comparison of D-026, plus the run waterfall, which is drawn like a block and is not one; the `SAMPLE` tag present while any item is `sample: true` (D-016) and absent from the waterfall | `/e2e/states` | touched, milestone |
| N3 | sheet: top strip and dock | the mode switcher moves `data-mode` between `human`, `trace` and `mcp`; the runtime label is read from the environment, never a literal; the dock's `⌘K` hint reads as the palette's (D-026) | `/e2e/states` | touched, milestone |

**D-026's seven new surfaces have no board.** The camera and the minimap, the view control, the
inspector, the opening sequence, the palette and the reading view are not among the sixteen: F-7
draws them, and their regions are `expected-fail` with the issue that builds them until it does
(spec 08 §4.2). What holds in the meantime is spec 11 §11's named tests — `camera.spec.ts`,
`pacing.spec.ts`, `inspect.spec.ts`, `intro.spec.ts`, `palette.spec.ts`, `reading.spec.ts` and the
unit tests beside them — none of which needs a board. §7.4's "whether a board's implementation
looks like the design" therefore has nothing to judge for these seven yet, and the owner's verdict
on whether the camera now reads as smooth is in the milestone pass.
| R1 | the `/resume` page | reads correctly with JavaScript disabled; axe clean | `/resume` | touched, milestone |

Whether each board looks and feels right is human — §7.4. Text is compared by computed font properties and colour, not by glyph-dependent width (R20).

### 7.3 Every `AgentEvent`

Architecture §4 lists the union. For each event the **transition** is a hand-written expectation in `tests/unit/` — that is the semantic check — and interactive check 1 proves the transition reaches the DOM. Both are named below because check 1 alone cannot establish semantics (§4, check 1).

| Event | Transition check (unit) | Rendering check | Level |
|---|---|---|---|
| `run-start` | `event-run-start` — agent `PLANNING`, other nodes dim, `data-run` becomes `running`; a `run-start` mid-run starts a fresh run and resets nothing else (R9) | check 1, and 2 and 3 on D2 and M2 | pull request |
| `tool-call` | `event-tool-call` — agent `ROUTING`, the node `active`, a packet on that `data-edge-id` | checks 1, 2, 3 | pull request |
| `tool-result` | `event-tool-result` — the node `done`, the telemetry line shows the event's measured `durationMs` and nothing else, the `OUT` line is filled from the event, and **every chip whose id is in `sourceIds` lights and no other does** (D-026) | checks 1, 2, 3 | pull request |
| `tool-error` | `event-tool-error` — the node `error`, the message shown is the event's | check 1 | pull request (`tool-error-run`) |
| `approval-request` | `event-approval-request` — the tool node `awaiting-approval`, the draft carried, `aria-live` announces it | check 1, browser smoke | pull request |
| `approval-response` | `event-approval-response` — approved true leaves the node awaiting the dispatch result; approved false makes it `denied` (R9) | browser smoke, both paths | pull request |
| `synthesis-start` | `event-synthesis-start` — agent `SYNTHESIZING` | checks 1, 2 | pull request |
| `text-delta` | `event-text-delta-no-graph-change` — graph state identical before and after; the stage channel receives it | check 1 | pull request |
| `block` | `event-block-output-node` — **D-026 changed this**: the world has an output node, so a `block` moves it to `active` and increments its block count, and a `block` after `run-finish` is accepted (the contact card's later states). It still changes no other node's status, and the stage renders the validated block | check 1 | pull request |
| `eval-result` | `event-eval-result` — the evaluator node `verified`, `failed` or `ungrounded`, **and each of the four check nodes set from the event's own `checks`** (D-026); one passing and one failing case for each of R10's four checks: `schema`, `grounding`, `tool-use` (verdict `ungrounded`), `completion` | check 1 on D5 | pull request |
| `run-finish` | `event-run-finish` — agent `VERIFIED` or `FAILED`, or `AWAITING_APPROVAL` when an approval is pending (R9); `data-run` becomes `finished`; the stage opens; totals come from the event, including a `totalUsage` whose fields may be undefined (R10) | check 1, browser smoke | pull request |
| `run-error` | `event-run-error` — agent `ERROR`, the message shown is the event's | check 1 | pull request |

One check over every row, added by D-026: **`event-focus`** — after each event, `state.focus.slugs`
equals spec 11 §4.5's row for that event, because the camera reads `focus` and nothing else, so what
the camera does has to be a function of events and testable without a browser.

Three checks over the whole union:

- `event-union-exhaustive`: the test file enumerates the discriminator values from `AgentEventSchema.options` (a Zod 4 discriminated union) and cross-references a registry the transition tests write to as they run, so adding a member without a test fails rather than drifting as a hand-kept list.
- `traces-validate`: every file in `traces/` and `tests/fixtures/` validates against the schema. A contract change that breaks a recorded trace fails here (architecture §8).
- `eval-fail-run-really-fails`: the `eval-fail-run` fixture cites a content id no tool returned (R10), so one end-to-end case proves the evaluator can fail rather than only that a hand-made block can be failed.

### 7.4 What only a person can judge

| What | Who | When |
|---|---|---|
| Whether the motion feels right: pace, weight, whether the run reads as one gesture | the owner, from interactive check 5's clips | each milestone pass |
| Whether a board's implementation looks like the design beyond boxes and computed styles | the owner, from the deep pass screenshots | each milestone pass |
| Whether the agent's prose about Giorgi is accurate, in the third person, and not embarrassing (rule 6) | the owner | each milestone pass, and before launch |
| Whether sample content is replaceable text rather than a rewrite (D-016) | the owner | P-7 |
| Whether a pull request description honestly says what ran and against what (rule 11) | the reviewing session, then the owner at merge | every pull request |
| Whether the touched design boards really ran, when a region becomes `enforced` | the reviewing session, by re-running them (R19) | every such pull request |
| A screen-reader pass of a run (R-6) | a session, by hand, recorded in `docs/log/` | the milestone where R-6 lands, then each milestone pass |
| Whether BotID is doing anything in production | nobody, locally: it reports "not a bot" in development and is not verifiable against a local build (R25, spec 06 §9) | — |
| Whether a finding is blocking | the owner | each milestone pass |

## 8. The milestone deep pass

The playbook is `.claude/skills/qa-pass/SKILL.md`. In outline: preconditions and the local test build, then boards and interactions, accessibility, performance on the preview deployment, the exploratory `dogfood` session, the clips, `/code-review high` over `m<N-1>-done..HEAD` (R24), and a summary in `docs/log/` with one issue per finding. `/security-review` runs once more before launch (P-9), outside the budget.

Entering it needs three things: the owner's go-ahead, the milestone's issues closed, and a preview deployment URL.

The split is fixed by R6. **Fixture and state checks run against the local production build with `NEXT_PUBLIC_E2E=1`**, because the fixture routes do not exist on a deployment. **The preview deployment is used for performance, real response headers, the MCP endpoint and exploratory testing only.**

Artefacts go in a git-ignored `qa/` folder and are never committed; the `docs/log/` entry carries the summary, the measured numbers and the evidence paths (R23).

## How this is verified

- **The pull request budget.** It governs check time: `pnpm check` about 2 minutes in CI, `pnpm test:e2e` capped at 3 minutes locally, 2 + 3 = 5. The byte budget is read from the build that run already makes, inside the 3 minutes. Job overhead and the two setup steps are listed in §1 as their own lines and are explicitly outside the 5, so the first measured run has somewhere to land. The touched design boards (R19) are budgeted separately at 2 minutes a board and 4 in total; whether the orchestrator wants them inside the 5 is an open point.
- **No level below the milestone needs a deployment.** The commit level runs on staged files. The pull request level runs against a local production build with `NEXT_PUBLIC_E2E=1` and reads boards from `design/`. Only §8 names a preview URL, and §8 says which four things it is for.
- **Coverage is complete by construction.** §7.1 has a row for each of the eleven rules in `AGENTS.md`; §7.2 has a row for each of the sixteen boards (D1–D8, M1–M4, N1–N3, R1), and names the seven surfaces D-026 added that have no board yet, with the tests that hold instead; §7.3 has a row for each member of `AgentEvent`, plus `event-focus` and three checks over the whole union. Every check named in those tables is either a script spec 00 defines (R2), a row of `pnpm check:rules`, a test file under `tests/unit/`, `tests/e2e/` or `tests/design/`, or a person in §7.4.
- **Names were taken from their owners, not invented.** Attributes from spec 02's "Attributes tests may read" (R1), scripts from spec 00 §2 (R2), level names from R3, statuses and phases from spec 01 (R4), fixtures and test-only routes from spec 03 §7 (R5, R6), tokens from spec 07 §2 (R7), the four board checks from spec 08 §5 by its own numbering, the description headings from spec 10 §3.
- **Not yet verified.** No check in this spec has been run: there is no application code, no `node_modules` and no CI run on this account. Every duration here is an estimate or a cap. The animation collector of check 2 is designed against MDN's description of `getAnimations()` and Motion's documented use of the Web Animations API; it has not been run against a page. Whether a whole-project `pnpm typecheck` fits the pre-push stage's minute is unmeasured; §1 says why it cannot run on staged files.
