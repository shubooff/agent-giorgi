# Roadmap

Each task below is one GitHub issue in `shubooff/agent-giorgi`, titled `<ID> · <title>`, in the milestone of its section. The issue is the record of whether a task is done; this file has no checkboxes. After changing this file, run `python3 tools/sync_roadmap_issues.py` (it creates issues for new tasks and updates the body of changed ones; it never closes or reopens an issue).

Format, read by the sync script: a `## ` heading is a milestone; a `### <ID> · <title>` heading starts a task; the next line holds `Kind`, `Area`, `Spec` and `After` separated by ` · `; everything up to the next heading is the issue body.

Kinds: Task, Design, Owner (only the owner can do it), Chore, Bug. Areas: App, Agent, Design, Content, Docs, CI, Hosting.

## M0 — Foundations

### F-1 · Docs and specs for development
Kind: Task · Area: Docs · Spec: — · After: —

Write the documents sessions work from: `docs/STATUS.md`, `docs/DECISIONS.md` (D-001 to D-017 from `docs/ARCHITECTURE.md` section 14, in the fixed entry format), `docs/log/README.md`, and specs `00-conventions` (rules table with what enforces each rule), `01-contracts-and-content`, `02-graph-and-shell`, `03-replay-and-stage`, `04-agent-runtime`, `05-machine-protocols`, `06-hosting-and-protection`.

Done when: every task in M1 to M6 names a spec section that says what to build and how it is verified, and no spec contradicts `docs/ARCHITECTURE.md`.

### F-2 · Design brief, design specs and comparison tooling
Kind: Design · Area: Design · Spec: 07, 08 · After: —

Write `docs/design/BRIEF.md` (the prompt and constraints for Claude Design: design system with tokens and motion values as data, and the list of boards), `docs/specs/07-design-system.md` (tokens, type, node blueprints, every state, motion and choreography in detail), `docs/specs/08-design-to-code.md` (how the design is pinned into `design/`, the board manifest with expected-fail regions, and how a session compares implementation to board), and the `design-check` skill.

Done when: the owner can paste the brief into Claude Design and get boards that cover every state, and a session can follow spec 08 to compare one region of the running app with its board in under two minutes.

### F-3 · QA plan
Kind: Task · Area: Docs · Spec: 09 · After: —

Write `docs/specs/09-quality-and-testing.md`: the three check levels (commit, pull request, milestone) with a time budget for each, what each test type covers, how interactive behaviour is checked (state machine, animation timing against tokens, reduced motion, keyboard, approval flow), and the playbook for the deep QA session, as the `qa-pass` skill.

Done when: for every rule in `AGENTS.md` and every board state there is a named check and a level it runs at, and the pull request level fits in five minutes.

### F-4 · Development rules, CI and the review workflow
Kind: Task · Area: CI · Spec: 10 · After: —

Write `docs/specs/10-workflow.md` (branch and pull request rules, issue and project statuses, what a pull request description must say, when the Claude review runs, who merges), `.github/workflows/ci.yml` (fast level per push), `.github/workflows/claude-code-review.yml` (one review when a pull request is opened, reopened or marked ready), the pull request template, and the matching sections of `AGENTS.md`.

Done when: a pull request opened by a session gets CI and one Claude review without the owner doing anything, and the rules say what happens when Actions minutes run out.

### F-5 · Scaffold the application
Kind: Task · Area: App · Spec: 00 · After: F-1, F-4

Next.js 16.4 (App Router, React Compiler, strict TypeScript), Tailwind CSS 4, Geist fonts, lint and format, lefthook, Vitest, Playwright, `agent-browser` as a dev dependency, `src/env.ts`, every script spec 00 names, the secret scan (`pnpm check:secrets`, gitleaks pinned by checksum) with its pre-push hook, Lighthouse pinned as a dev dependency, and `qa/` in `.gitignore`. An empty page that builds.

Done when: every script passes locally, the `static`, `test` and `browser` jobs pass in CI on the pull request, and `AGENTS.md` lists the commands.

### F-6 · Owner: accounts and secrets
Kind: Owner · Area: Hosting · Spec: 06 · After: —

Link the repository to a Vercel project with preview deployments; save `CLAUDE_CODE_OAUTH_TOKEN` as a repository secret (`claude setup-token` in iTerm); create a Resend account and add its key to Vercel and `.env.local`.

Done when: a pull request gets a preview URL and a Claude review, and a local test message arrives in the owner's inbox.

### F-7 · Design system and boards in Claude Design
Kind: Design · Area: Design · Spec: 07, 08 · After: F-2

Run the brief in Claude Design, review with the owner, then pin the approved design system and boards into `design/` and fill the board manifest.

Done when: `design/` holds the pinned sources and a manifest entry for every board, with every region marked expected-fail.

## M1 — Contracts and content

### C-1 · Schemas
Kind: Task · Area: App · Spec: 01 · After: F-5

Zod schemas for the config, content items, `AgentEvent`, and UI blocks, with unit tests for valid and invalid cases.

Done when: the types used everywhere else are inferred from these schemas and nothing else defines them.

### C-2 · Config and content registry
Kind: Task · Area: App · Spec: 01 · After: C-1

`agent.config.ts`, the loader for `content/`, and the registry with the slug ↔ URI map. A bad config or content file fails the build with the path and the field.

Done when: one import gives validated identity, graph nodes, featured queries and content by id.

### C-3 · Sample content
Kind: Task · Area: Content · Spec: 01 · After: C-2

Three ADRs (each with a naive and an enterprise variant), two case studies and the stack matrix, every item flagged `sample: true` and shown with a `SAMPLE` tag.

Done when: the registry returns them and the tag is visible wherever an item is shown.

### C-4 · Tools and block registry
Kind: Task · Area: Agent · Spec: 01, 04 · After: C-2

The read tools as pure functions with typed input and output (`read_memory`, `get_stack`, `search_adrs`), and the registry that maps each tool output to a UI block.

Done when: unit tests call each tool and get a block that validates.

### C-5 · Launch gate for sample content
Kind: Task · Area: CI · Spec: 01 · After: C-3

A check that fails when any `sample: true` item exists, run only for a release.

Done when: the check fails today and is wired into the launch checklist, not into per-push CI.

## M2 — Graph and shell

### G-1 · Tokens and global styles
Kind: Task · Area: Design · Spec: 07 · After: F-5, F-7

Colour, type, spacing and motion tokens generated from the pinned design system; `globals.css`; reduced-motion handling.

Done when: no component holds a raw colour, duration or easing, and a check proves the tokens match the design source.

### G-2 · Layout
Kind: Task · Area: App · Spec: 02, 11 · After: C-2

`layout.ts`: the world of spec 11 section 2 — twenty-eight nodes at absolute positions in design units, twenty-nine edge paths anchored on the facing borders of their two boxes, seven zone boxes each computed from the nodes in it, and the content bounding box — from the config and the content registry, with no browser APIs, and unit tests. **The coordinates are this task's to choose and to hold**, from the final prototype, under the six constraints of spec 11 section 2.2; no document fixes them. The ten memory item chips are derived from the registry's items and the four check nodes from the evaluator's check list (spec 11 section 3): neither is typed into the config. Every size comes from the generated token module. Reserved space — the agent's rail, every tool's IN/OUT strip, the contact node's approval panel — is part of a node's height in every status (D-020, D-026).

Done when: the same input always gives the same output, a committed snapshot covers every node, edge and zone, no two node boxes overlap, and adding a content item or a config node needs no layout edit.

### G-3 · Graph reducer and store
Kind: Task · Area: App · Spec: 02 · After: C-1

The pure reducer over `AgentEvent` and the Zustand store with per-node selectors. Unit tests replay whole event sequences, including approval, denial and errors.

Done when: every event in the contract has a tested transition and `text-delta` and `block` change nothing.

### G-4 · Graph view
Kind: Task · Area: App · Spec: 02, 11 · After: G-1, G-2

`GraphView`: the whole world rendered on the server into one layer — the edge SVG, the zone brackets and labels, the packet layer and the nodes — with the dot grid and crosshairs on the canvas behind it, so the grid does not scale with the camera. The layer carries the idle framing's transform as an inline style written by the server, so the world is framed before any JavaScript runs; the camera (G-11) takes it over on hydration. First task to run a design board for real, so it also records how long the design checks take.

Done when: the world is complete in the HTML with JavaScript disabled — twenty-eight nodes, twenty-nine edges, seven zones, framed by the server's transform — it matches the idle board, and the measured duration of one board and of the layout check is written into spec 08.

### G-5 · Node components
Kind: Task · Area: App · Spec: 02, 07, 11 · After: G-3, G-4

All nine node kinds with every status styled from `data-status`, and the telemetry line: agent (with its three-step rail), memory, item chip (`data-lit`), tool (with its IN/OUT strip), evaluator, check, output, registry and protocol. Extends the test-only page `/e2e/states` with each new state.

Done when: each node state on `/e2e/states` matches its board region, every chip and check is a keyboard-reachable control, and the page does not exist in a normal build.

### G-6 · Run choreography and the pacer
Kind: Task · Area: App · Spec: 02, 07, 11 · After: G-5

Dimming and focus on run start, signal packets out on `tool-call` and back on `tool-result`, the agent's phase pill and rail, the item chips lighting from a result's `sourceIds` in the result's own order, the check nodes taking their verdicts, the output node lighting on `block`, and the reduced-motion variant. Plus the choreography the **pacer** of spec 11 section 5 already paces — R-1 built it and its costs are in — so that every row of spec 07 section 4 finishes inside the window the pacer gives it; nothing calls `store.apply` directly after this task.

Done when: the interaction tests read every animation's duration and easing from the page and they equal the tokens, reduced motion ends in the same state with no animation, and the `adr-run` fixture reads from `run-start` to `run-finish` in about 10.7 seconds at 1× (spec 11 §5.1).

### G-7 · Top strip
Kind: Task · Area: App · Spec: 02 · After: G-1

Identity and status, the mode switcher (`HUMAN UI`, `AGENT TRACE`, `MCP`), links, and the runtime label read from the environment.

Done when: it matches its board and the label is never a hard-coded string.

### G-8 · Command dock
Kind: Task · Area: App · Spec: 02 · After: G-1

Prompt input (disabled with an explanation while live prompts are off), featured query chips, the cancel control while a run plays, and the `⌘K` hint — which points at the command palette (G-14), not at the input (D-026).

Done when: every chip is reachable by keyboard and starts its run.

### G-9 · Mobile timeline
Kind: Task · Area: App · Spec: 02 · After: G-3, G-1

The vertical execution timeline below 768px, rendered on the server, driven by the same store.

Done when: a run on a phone viewport shows every step in order and matches the mobile boards.

### G-10 · Idle heartbeat
Kind: Task · Area: App · Spec: 02, 07 · After: G-6

The faint pulse from the agent to a random node while idle; off under reduced motion and during a run.

Done when: a test sees it start when idle and stop on run start.

### G-11 · Camera and minimap
Kind: Task · Area: App · Spec: 11 · After: G-4, G-3

The camera of spec 11 section 4, which barely moves: `camera.ts` as pure functions (the idle framing, a box of ids, "does it fit", one outward step, the agent anchor, one spring step) and one `requestAnimationFrame` loop that writes the world layer's `transform` and nothing else. **The agent keeps one screen position for a whole run; the camera never translates on its own** except the single shift when the stage opens or closes. It zooms outward only, at most `camera-zoom-steps-max` times a run, only when something the run touched is not comfortably in view, on a soft critically damped spring settling inside `duration-camera-settle-cap`. FOLLOW and STILL and RECENTER in a small view control, and the minimap beside it. Manual pan that releases into the spring, and cursor-anchored zoom, either of which pauses FOLLOW until the next run or RECENTER. No camera movement at all under reduced motion, and no camera, view control or minimap below 768px. This task also **pins the values the final prototype owes** (spec 07 section 2.6) — the camera spring's three parameters and the zoom floor `camera-zoom-min` — into `design/source/design-system/tokens.json`, runs `pnpm design:tokens`, and adds every v2 token name to the required list in `scripts/design-tokens.mjs`.

Done when: spec 09's check 4 passes — the agent's screen position is identical at every sample of a run except across the stage shift, the zoom is monotonically non-increasing, there are at most three steps, each settles inside its cap with no reversal, and no step overlaps a packet's arrival or the stage opening — a featured run at 1440×900 takes no step at all, and the transform is byte-equal before and after a whole run under reduced motion.

### G-12 · Explorable graph and inspector
Kind: Task · Area: App · Spec: 11 · After: G-5, R-2

Every node of the world a control: click, Enter or Space inspects it on the stage in inspect mode, with the badge reading `Inspect · <uri>`, an empty verdict line and a footer that says nothing ran. One body per node kind (spec 11 section 6), the hover peek, and the keyboard order. Inspecting pauses the camera's following and frames the inspected node.

Done when: Tab reaches every `[data-node-id]` in layout order and Enter opens its inspector by keyboard alone, every run-derived field says so in words before a run rather than showing a zero, and axe reports no serious issue in any inspector body.

### G-13 · Opening sequence
Kind: Task · Area: App · Spec: 11 · After: G-11

The opening sequence of spec 11 section 8: the title overlay, the nodes fading in by distance from the agent with the edges behind them, and the end — **with the camera still throughout**, at the idle framing from the first frame. Once per tab through `sessionStorage`, skippable by any key or pointer down, and not run at all under reduced motion or below 768px.

Done when: a first load shows the title and moves the camera, a key press ends it leaving no node below full opacity, a reload in the same context shows no title, and with reduced motion there is no title and the world layer's transform never changes.

### G-14 · Command palette
Kind: Task · Area: App · Spec: 11 · After: G-8, G-12

The palette of spec 11 section 9 on `⌘K` / `Ctrl K`, replacing "`⌘K` focuses the dock": runs, nodes, decisions, case studies, modes, camera follow modes and `/resume`, all from the config and the registry, filtered by a case-insensitive substring over label, hint and kind. A modal dialog holding a combobox and a listbox, trapping focus, with `↑` `↓` `Enter` `Esc`.

Done when: `⌘K` opens it with focus in the field, typing filters, `↓` then `Enter` starts a run, `Esc` closes it and returns focus, Tab cycles inside it, every item kind is present for the shipped config, and no match says so rather than listing everything.

## M3 — Replay and stage

### R-1 · Replay player
Kind: Task · Area: App · Spec: 03 · After: G-3

Plays an `AgentEvent[]` with recorded pacing, capped gaps, cancel and restart, and the `REPLAY` badge. Fixture traces in `tests/fixtures/` for development.

Done when: a chip plays a fixture trace through the store and a second click restarts cleanly.

### R-2 · Artifact stage
Kind: Task · Area: App · Spec: 03, 07 · After: R-1

The drawer on desktop and the bottom sheet on mobile, the graph's shift when it opens, `Esc` to close, focus handling.

Done when: it opens on `run-finish`, the agent node stays centred in the remaining space, and focus returns to the trigger on close.

### R-3 · Content blocks
Kind: Task · Area: App · Spec: 01, 03 · After: C-4, R-2

`AdrCard` with the naive and enterprise toggle, `TopologyCard`, `StackMatrix`, `RepoCard` — the five of spec 03 section 4 less the contact card, which is R-4's. The three blocks D-026 adds are R-7's.

Done when: each renders its sample content, shows a `SAMPLE` tag while its item is sample content, and matches its board.

### R-4 · Contact card and approval
Kind: Task · Area: App · Spec: 03 · After: R-2, G-5

The contact form in the stage, the approval state on the contact node with `APPROVE` and `DENY`, focus moving to the buttons, and both outcomes.

Done when: the flow works by keyboard alone, with dispatch mocked.

### R-5 · Agent trace view
Kind: Task · Area: App · Spec: 03 · After: R-1

`AGENT TRACE` mode: the raw events of the current run with durations and token counts.

Done when: every value shown is a field of an event in the run.

### R-6 · Accessible run log
Kind: Task · Area: App · Spec: 03 · After: G-9

The ordered run log for screen readers on desktop and the `aria-live` announcements for phase changes and approval requests.

Done when: axe reports no serious issue in any run state and a screen-reader pass is recorded in the session log.

### R-7 · Sequence, code-compare and waterfall blocks
Kind: Task · Area: App · Spec: 11 · After: R-3

The three of spec 11 section 7. `SequenceCard` for `sequence-diagram`: hairline lanes and labelled arrows from the block's own `lanes` and `steps`, one `<svg role="img">` in a scrollable wrapper, no colour. `CodeCompare` for `code-compare`: the ADR's `naive.code` and `enterprise.code` side by side, one column in the stage and two in the reading view. `RunWaterfall`, which is not a block: one bar per tool call placed and sized by the events' own `atMs` offsets over `run-finish.totalMs`, with the measured `durationMs` beside it, at the foot of the stage once the run has finished. Adds both block types to `UiBlockSchema` and the block registry, and the `sequence` and `code` fields to the ADR schema.

Done when: each renders its sample content and matches its board region on `/e2e/states`; a unit test compares every waterfall bar's left and width with `tests/fixtures/adr-run.json`'s own offsets, marks an errored call, and asserts no waterfall at all for a run with no tool call.

### R-8 · Reading view
Kind: Task · Area: App · Spec: 11 · After: R-3, G-12

The reading view of spec 11 section 10: `size-reading-w` on desktop and an 88 % bottom sheet on mobile, opened from a **Read** button on an ADR, a case study or an item chip's inspector, and from the palette. The item's own `reading` content — lede, sketch, sections, figures with their `SAMPLE` tags — a scroll-driven progress rail, and the focus rules: focus to the title on open, back to the stage's heading on close, `Esc` closing the reading view before the stage.

Done when: a **Read** button opens it with focus on the title, `Esc` closes it and leaves the stage open with focus on the stage's heading, a second `Esc` closes the stage, the progress rail grows with a scroll, and at 390×844 it is a sheet that traps focus.

## M4 — Agent runtime and contact

### A-1 · Live endpoint
Kind: Task · Area: Agent · Spec: 04 · After: C-4

`POST /api/agent` with AI SDK 7 `streamText`, the tools, the input, step and token limits, the third-person system prompt, and the `LIVE_AGENT` switch (off in production).

Done when: a local run with the owner's key answers a featured prompt using tools, and production returns "live mode is off".

### A-2 · Live adapter
Kind: Task · Area: Agent · Spec: 04 · After: A-1, G-3

Stream parts to `AgentEvent`, with tool durations measured on the server. Unit tests feed recorded stream parts through it.

Done when: a live run drives the graph with no component changed since replay.

### A-3 · Evaluator
Kind: Task · Area: Agent · Spec: 04 · After: C-4

The deterministic checks (schema, grounding by cited ids, tool use, completion) and the `eval-result` event, with unit tests for a pass and for each failure (D-019).

Done when: a run whose text cites an id no tool returned shows a failed evaluator in the interface.

### A-4 · Contact draft on the live path
Kind: Task · Area: Agent · Spec: 04 · After: A-2, R-4

The live `contact_dispatch` tool validates the model's draft and returns it; the adapter emits `approval-request`; the run ends awaiting approval with the contact card filled with the draft. Sending stays with `/api/contact` (D-018).

Done when: a browser test with the model mocked shows approve and deny both ending in the right state, and a unit test shows the agent endpoint has no code path to `dispatchContact()`.

### A-5 · Contact dispatch
Kind: Task · Area: Agent · Spec: 04, 06 · After: R-4

`dispatchContact()` and `POST /api/contact`, the only caller: Zod validation, length caps, fixed recipient, Resend through the test sender with the visitor in `Reply-To`, BotID Basic, and the labelled mock when no key is set.

Done when: a message sent from a preview deployment arrives in the owner's inbox, and a request with a different recipient is refused.

### A-6 · Recorded traces
Kind: Task · Area: Agent · Spec: 03, 04 · After: A-2, A-3

`pnpm trace:record`, the three recorded featured traces in `traces/`, and their schema validation in CI. The fixtures stop being used by the site.

Done when: the chips play runs recorded from the model, with real durations and token counts, labelled with the recording date.

### A-7 · GitHub inspector tool
Kind: Task · Area: Agent · Spec: 04 · After: C-4

`inspect_github`: a cached, server-side read of the owner's public repositories, with a block for it.

Done when: it works without a token in a fork (lower limits) and never runs more than once an hour per repository.

## M5 — Machine protocols and launch

### P-1 · MCP server
Kind: Task · Area: Agent · Spec: 05 · After: C-4

`/api/mcp` with `mcp-handler` 2, exposing the read tools from the registry. No contact tool.

Done when: Claude Code connects to a preview deployment and calls each tool.

### P-2 · llms.txt and Markdown
Kind: Task · Area: App · Spec: 05 · After: C-2

`/llms.txt` as a static route and Markdown for `/` by an `Accept` rewrite in `next.config.ts`, with `Vary: Accept`.

Done when: `curl -H "Accept: text/markdown"` gets Markdown, a browser gets the static HTML, and both are cacheable.

### P-3 · Résumé page and metadata
Kind: Task · Area: App · Spec: 05 · After: C-3

`/resume` as plain static HTML from the registry, JSON-LD on `/`, and the Open Graph image.

Done when: the page reads well with JavaScript disabled and a link preview shows the image.

### P-4 · MCP mode panel
Kind: Task · Area: App · Spec: 05 · After: P-1, G-7

The `MCP` mode: the endpoint, and copyable connection snippets for Claude Code and Cursor.

Done when: the snippets work as pasted.

### P-5 · Performance budgets
Kind: Task · Area: CI · Spec: 09 · After: R-3

The JavaScript byte budget for `/`, and lab LCP and CLS checks at the milestone level.

Done when: the budgets are set from a measured build and a check fails when one is exceeded.

### P-6 · README and open-source polish
Kind: Task · Area: Docs · Spec: — · After: P-1, P-2

README with what the project is, how to run it, how to connect over MCP, and how to deploy a fork; the licence; the final `ARCHITECTURE.md`; and the decision on the vendored skills that state no licence (`.claude/skills/SOURCES.md`).

Done when: someone can fork, edit `agent.config.ts` and deploy by following the README alone.

### P-7 · Owner: real content
Kind: Owner · Area: Content · Spec: 01 · After: C-3

Replace every sample ADR, case study and stack entry with real, publishable ones.

Done when: the launch gate (C-5) passes.

### P-8 · Deep QA and review pass
Kind: Task · Area: CI · Spec: 09 · After: P-1, P-2, P-3, P-4, P-5

The milestone-level pass from spec 09: every board and interaction, accessibility, performance on a preview deployment, an exploratory session, and a full code review. Each finding becomes an issue.

Done when: the pass report is in the session log, no finding marked blocking is open, and the owner has created the tag `m5-done`.

### P-9 · Owner: launch
Kind: Owner · Area: Hosting · Spec: 06 · After: P-7, P-8

Add the WAF rate-limit rule on `/api/contact`, point the production domain or alias, and re-record the traces against the final content. The repository is already public (D-023).

Done when: the site is live and a real message sent from it arrives.

## M6 — Public live prompts

### L-1 · Shared limits
Kind: Task · Area: Agent · Spec: 04, 06 · After: A-1

A shared store for the per-IP limit on `/api/agent` and the global daily token budget.

Done when: a test exhausts the budget and the endpoint answers "resting" until the next day.

### L-2 · Live mode in the interface
Kind: Task · Area: App · Spec: 02, 06 · After: L-1

The prompt input enabled, the `LIVE` badge, and the "live mode is resting" state.

Done when: a visitor's prompt runs live and the resting state shows when the budget is spent.

### L-3 · Abuse pass
Kind: Task · Area: Agent · Spec: 04, 06 · After: L-2

A red-team session against the system prompt and the limits: off-topic prompts, attempts to speak as the owner, attempts to reach the contact tool with forged approval, cost amplification.

Done when: each attempt is recorded with its result and every failure has a fix or an accepted-risk decision.

### L-4 · Owner: switch live prompts on
Kind: Owner · Area: Hosting · Spec: 06 · After: L-3

Create the store, set a spend cap on the Anthropic key, add the key to production, and set `LIVE_AGENT=on`.

Done when: a prompt from a phone on mobile data gets a live answer.
