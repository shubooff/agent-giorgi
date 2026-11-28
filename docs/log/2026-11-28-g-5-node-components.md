# G-5 · Node components (#17)

Every node in the world now reacts to the store by status, and `/?fixture=…&pause=…` and the query
chips work for real.

## What it builds

**The client parts**, in `src/components/graph/state/`, one per slice: `NodeStatus` (a node's
`data-status` and its telemetry line), `AgentState` and `AgentRail` (the phase, the pill, the
footer, the rail), `ItemChipState` (`data-lit`), `CheckState` (a check's mark and its own detail),
`ToolIoState` (`IN` and `OUT`), `OutputState`. Each renders the text it owns and reaches the node
above it with `closest()` from its own ref, never a document query, so a node rendered twice on the
component sheet never has one part writing another node's attribute. Every number comes from
`src/lib/telemetry/`, which grew `agentFooterTelemetry` for the agent's eight phases.

**The fixture hook works.** R-1 left `FIXTURE_MODULES` empty because importing `tests/fixtures/`
ships it (rule 19), with the open question of how to reach a fixture from a URL at all. The answer
is a route: `src/app/e2e/fixtures/[name]/route.ts` reads the file from disk on the server at request
time and `fixtureSource` fetches it. Nothing is imported, so nothing is bundled; the name is
validated and the resolved path checked to be inside the folder; the trace is parsed with
`TraceSchema` there too; the body is behind the flag. `check-no-test-routes.mjs` now walks route
handlers as well as pages and proves the 404.

**The chips play recordings.** `RunPlayer` registers the starter with `setRunStarter`; `traces/`
holds one file per featured query, written by hand from the fixtures and carrying a new
`sample: true` in the trace envelope, which makes the mode badge say `Replay · sample run` instead
of claiming a recording date. The badge moved to `src/components/telemetry/ModeBadge.tsx` (rule 4's
one reader of `run.source`) and takes the envelope through a small client context, not the graph
store: a recording date is a property of the file, not of anything that happened in the run.

**Version 5 of the prototype** landed mid-task with the design audit's fixes, and they are in:
node heights 80 / 80 / 72 / 72, three moved offsets, the camera's padding and zoom bounds as
`motion.value.camera-*` tokens that `fit.ts` now reads, the margin reset, the ellipsis spans, the
`text-muted` corrections of ruling P11, and the IN/OUT and check type raised from 10px to 11px.
Both the pinned `bundle.css` and the app's copy carry them.

**The re-audit's two graph rulings** are in as well, and both are places where the app does *not*
copy the prototype:

- **P15.** A check node is one line — its name and its mark — that fits its box. The prototype
  clamps the check's `detail` to two lines inside a box that holds one and cuts it mid-line: 16 of
  padding leaves 40 of `size.node-check-h` 56, and the name, a gap and two clamped lines come to
  44. Nothing is lost: the detail is the evaluator's own words and is already on the verdict node's
  line beside it. The text check now also asserts `scrollWidth <= clientWidth` on every line, with
  one exemption it reads from the computed style — a line that ellipsises carries its own mark that
  something was cut.
- **P16.** A coral state is coral **and** its icon **and** its words, and removing the colour is
  not a fix for "coral alone". `StatusIcon` puts the triangle on an errored tool, a failed or
  ungrounded verdict, a failed check and a `FAILED` or `ERROR` agent, and the hand on anything
  awaiting a human. Asserted on three fixtures.

## How it was verified

- **Browser test** `tests/e2e/node-states.spec.ts`, 15 cases against a local production build.
  Five fixtures through the hook: `adr-run` ends `VERIFIED` with its two called nodes `done`, the
  evaluator `verified`, four checks `pass` with their own details, **exactly the four chips the
  results named lit and the other six idle**, the untouched tools still idle, and the output node
  `done` with its block count; `eval-fail-run` ends `FAILED` with grounding failed and the other
  three passed; `contact-run` ends `AWAITING_APPROVAL`; `tool-error-run` puts its tool in `error`
  with the 403 it carried and the run goes on; `pause=1` is `ROUTING` with the memory node
  `active`. A memory node's line is `12 items · 71ms`, a tool's `IN`/`OUT` the call's own
  `limit: 2` and summary, the agent's footer `2182ms` and `3 STEPS` — every one a field of the
  fixture. **A chip click reaches a finished run** and the badge then says `sample run`.
- **Browser test**, ruling P12: every `h1`–`h4`, `p` and `span` inside every node on three pages —
  the idle world, a finished run and the component sheet — measured for its font size, whether its
  own box is shorter than one line of it, whether the node's content overflows the box its size
  token gives it, and its size after the world's zoom. Two defects were found this way and fixed:
  the registry and protocol nodes carried three lines in a two-line box, and a check's detail was
  clamped to two lines in a box that holds one. Every reading line now renders at 9px or more.
- **Unit test** `tests/unit/traces.test.ts`, 6 cases, and `tests/unit/world-fit.test.ts`, 9: the
  frame matches the **version 5** prototype exactly — `0.817258883248731` with the layer at
  `translate(147.92px, -86.97px)` at 1440 × 900, read out of the published prototype by calling
  its own `idleZoom()` in the page — and the 11px telemetry line clears the 9px floor at it.
- `corepack pnpm check` green (383 unit tests), `check:rules` green, `design:tokens --check` and
  `design:source --check` green, `pnpm build` green with `/` prerendered, `pnpm test:e2e` green
  (50 tests), `check-no-test-routes.mjs --build` green for both test-only routes.
- **By hand in the browser** at 1440 × 900 against the local production build, at idle, at
  `?fixture=adr-run&pause=last` and at `?fixture=contact-run&pause=last`: the lit chips, the
  verified evaluator and its four green checks, the coral contact node with its reserved panel
  space, the `IN {}` the contact fixture actually carries, and the badge naming the fixture.

## Not verified

- No design board ran; there is none for this world yet (F-7, #7).
- **The approval panel is inert.** It is in the HTML with both buttons disabled and out of the tab
  order, so its space and markup are reserved; it is never revealed, because R-4 (#26) owns the
  action. Nothing here claims an approval can be given.
- **The agent's role badge and phase pill render at 8.2px**, under ruling P12's floor. They are
  `type.mono-badge`, 10px, the style every badge in the strip and the dock uses; raising it is
  F-7's. The test names the exclusion and asserts nothing else is under the floor.
- Item chips and check nodes are `<article role="group">`, not the `<button>` spec 11 section 6
  asks for. Built as buttons they fail WCAG 2.5.3 — axe reports `label-content-name-mismatch` as
  serious on six chips — because a control's accessible name must contain its visible text and the
  name is the URI exactly. Spec 02 section 6 now carries the reasoning and what has to move
  together when the inspector lands.
