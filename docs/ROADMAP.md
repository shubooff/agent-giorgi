# Roadmap

Each task below is one GitHub issue in `shubooff/agent-giorgi`, titled `<ID> · <title>`, in the milestone of its section. The issue is the record of whether a task is done; this file has no checkboxes. After changing this file, run `python3 tools/sync_roadmap_issues.py` (it creates issues for new tasks and updates the body of changed ones; it never closes or reopens an issue).

Format, read by the sync script: a `## ` heading is a milestone; a `### <ID> · <title>` heading starts a task; the next line holds `Kind`, `Area`, `Spec` and `After` separated by ` · `; everything up to the next heading is the issue body.

Kinds: Task, Design, Owner (only the owner can do it), Chore, Bug. Areas: App, Agent, Design, Content, Docs, CI, Hosting.

**Task IDs use the letters B, U, S, W and Y only** (D-033). The sync script matches issues by ID in any state, open or closed, and the letters F, C, G, R, A, P and L belong to the superseded graph plan, whose issues are closed.

A port task copies a module from an archive tag (`archive/batch-m1`, `archive/a-agent-runtime`, `archive/r-2-artifact-stage`, `archive/r-3-content-blocks`, `archive/r-4-contact-card-and-approval`), adapts it to the current spec and brings its tests. Nothing is merged from those tags as a whole.

## B — Base

### B-1 · Restart: decisions, architecture and specs for v18
Kind: Task · Area: Docs · Spec: — · After: —

Decisions D-027 to D-035; `docs/ARCHITECTURE.md`, every spec, `AGENTS.md`, this roadmap and `docs/STATUS.md` rewritten for the agent-v18 layout; what the new plan does not use removed from the tree; the restart on GitHub (old issues and pull requests closed as superseded, archive tags, new milestones and issues).

Done when: no document in `docs/` describes the graph, the world or the camera, every task below names a spec section that says what to build and how it is verified, and the project holds only the new plan's open issues.

### B-2 · Port the scaffold, tooling and hooks to main
Kind: Task · Area: CI · Spec: 00, 10 · After: B-1

From `archive/batch-m1`: `package.json` and the lockfile, Next.js 16.4 with React Compiler, TypeScript, Tailwind CSS 4, oxlint and oxfmt with their configs, Vitest, Playwright, `agent-browser`, lefthook, `vercel.json` (only `main` and `batch/**` deploy), `next.config.ts`, `.env.example`, `src/env.ts` (with `CONTACT_TO` optional for routes that send no mail, validated as an address), `src/app/layout.tsx`, an empty page, and every script of spec 00 §2. `scripts/check-rules.mjs` gets the rule changes spec 00 §4 lists (rule 2's paths, rule 9, rule 15, rule 19's route, new rule 24) and its fixtures. No graph code comes over.

Done when: `pnpm check` and `pnpm build` pass locally and in CI, a commit runs the lefthook hooks from this clone without `LEFTHOOK=0`, and `AGENTS.md` lists the commands.

### B-3 · Contracts v2
Kind: Task · Area: App · Spec: 01 · After: B-2

Zod schemas for the config, the five content kinds, the event union v2, the answer cards and the request bodies, with unit tests for valid and invalid cases. Ported from `archive/batch-m1` `src/lib/schema/` and adapted: `tool` replaces `nodeSlug`, the gate, context and step events are added, the graph's config and URIs are removed.

Done when: every type used elsewhere is inferred from these schemas and nothing else defines them.

### B-4 · Content registry and sample content
Kind: Task · Area: Content · Spec: 01 · After: B-3

`agent.config.ts`, the loader for `content/`, the registry, and sample items in the five kinds (about, skills, projects, roles, lab), every one `sample: true`. The release gate `pnpm check:content` fails while any sample remains (D-016). A bad config or content file fails the build with the path and the field.

Done when: one import gives validated identity, tools, context cards, gate lists, chips and content by id.

### B-5 · Tools and the answer-card registry
Kind: Task · Area: Agent · Spec: 01, 04 · After: B-4

`get_about`, `get_skills`, `get_projects`, `get_roles` as pure functions with typed input and output over the registry, `draft_contact` as a validator that returns a draft and never sends, and the registry that maps each tool output to an answer card carrying its `sourceIds`. `get_lab` is declared in the config as "later" and has no implementation (D-029).

Done when: unit tests call each tool and get a card that validates.

### B-6 · Pin the v18 design system and the 24 boards
Kind: Design · Area: Design · Spec: 07, 08 · After: B-1

Correct the v18 design where spec 02's rulings and spec 07's rule-7 rulings say it breaks the rules (invented values, the REPLAY badge on phones, static signal colours, a Deny button, token mismatches); capture the missing boards so all eight states exist at 1440, 820 and 390 px; pin the design system and the boards into `design/` with their sha256 and fill the manifest with every region marked expected-fail. Rewrite the `design-check` skill's paths if the pinning changed them.

Done when: `design/` holds the pinned sources and a manifest entry for each of the 24 boards, and the owner has looked at the corrected boards.

### B-7 · Owner: project workflows, design merge, mail
Kind: Owner · Area: Hosting · Spec: 10 · After: —

Merge pull request #93 (the design concepts). In the project's Workflows page switch on "Item closed" and "Pull request merged" (both set Done; they cannot be set through the API). Confirm the Resend key sends a local test message once S-5 exists, and add `CONTACT_TO` to Vercel. Optionally switch on "Automatically delete head branches" in the repository settings.

Done when: closing an issue moves its project item to Done without anyone setting it.

## U — The board on replay

### U-1 · Tokens and global styles
Kind: Task · Area: Design · Spec: 07 · After: B-2, B-6

Colour, type, space, radius and motion tokens generated from the pinned v18 design system into `src/app/tokens.css` and `src/lib/motion/tokens.ts` (the generator is ported from `archive/batch-m1`); `globals.css`; reduced-motion handling.

Done when: no component holds a raw colour, duration or easing, and `pnpm design:tokens --check` proves the tokens match the design source.

### U-2 · The board, server-rendered at three breakpoints
Kind: Task · Area: App · Spec: 02 · After: U-1, B-4

`/` as a static Server Component: top bar, the seven context cards, the ask box, the gate card, the agent card with its loop, an empty run timeline, the six tool cards and the drawer with its four tabs and the welcome answer, all from the config and the registry. Layout by CSS grid at ≥ 1024, 768–1023 and < 768 px.

Done when: the page is complete in the HTML with JavaScript disabled at all three widths and matches the `idle` and `welcome` boards.

### U-3 · Run reducer, store, selectors and lanes
Kind: Task · Area: App · Spec: 02 · After: B-3

The pure run reducer over the event union v2 with its total transition table, the Zustand run store, the selectors (loop phase, card statuses, counters, status line) and `lanes(events)`. Ported from `archive/batch-m1` `src/lib/graph/` with the topology removed. Unit tests replay whole event sequences, including a refused gate, a tool error, approval and denial.

Done when: every event in the contract has a tested transition, `text-delta` and `block` change nothing, and the lanes of each fixture match a committed snapshot.

### U-4 · Replay player, pacer and named states
Kind: Task · Area: App · Spec: 02, 03 · After: U-3

The replay player and the pacer ported from `archive/batch-m1` with v18's costs, the fixtures rewritten for the event union v2, and the test-only `/?state=<name>&pause=<index|last>` route for the eight design states (D-032), present only with `NEXT_PUBLIC_E2E=1`.

Done when: each of the eight states opens from its URL in a test build, and `pnpm check:routes` proves the route is absent from a normal build.

### U-5 · Gate, loop and card states
Kind: Task · Area: App · Spec: 02, 07 · After: U-2, U-4

The client islands that set `data-s` on the gate card, the agent loop and step counter, the seven context cards and the six tool cards from the run store's selectors, with every status styled.

Done when: each card's states on `/e2e/states` match their board regions, and the `running` and `answer` states match their boards at all three widths.

### U-6 · Run timeline
Kind: Task · Area: App · Spec: 02 · After: U-5

The timeline drawn from `lanes()`: gate, context and agent lanes, one lane per concurrent tool call, event ticks, and the axis in measured run time, live while a run plays and final after it.

Done when: the drawn bars equal the recorded `atMs` and `durationMs` of the fixture, under reduced motion too.

### U-7 · Drawer and the Answer tab
Kind: Task · Area: App · Spec: 03 · After: U-5, B-5

The drawer (open, close and heights on desktop and tablet; in the page flow and always open on phones) and its tablist with panels and arrow keys; the Answer tab: welcome pane, composing skeleton, cards from `block` events, sources, follow-up chips, and the status line from `eval-result`.

Done when: the `welcome` and `answer` boards match, and the tabs pass the keyboard and axe checks.

### U-8 · Trace tab and the accessible run log
Kind: Task · Area: App · Spec: 03 · After: U-7

The Trace tab's event list and raw JSON, the event count, and the single `aria-live="polite"` region that announces phases, the answer and an approval request.

Done when: the `trace` board matches, and a screen-reader pass of a replay hears each phase once.

### U-9 · Ask box, chips and slash commands
Kind: Task · Area: App · Spec: 03 · After: U-7

The ask box (300 characters, the character count as UI state), the suggestion and follow-up chips that play recorded runs, the slash commands `/whoami`, `/stack`, `/rules`, `/replay`, `/help` with unique-prefix matching, and with live mode off the message that live questions are off (D-031). `/` focuses the box without swallowing the character.

Done when: a chip plays a fixture end to end by keyboard, every slash command does what spec 03 says, and a free question with live mode off starts no run.

### U-10 · Wires and tickets
Kind: Task · Area: App · Spec: 02, 07 · After: U-6

The SVG wires measured from the rendered cards after hydration, and the tickets that travel them with the Web Animations API when an event names that edge. `aria-hidden`; no wires on phones; static wires and no tickets under reduced motion.

Done when: the interaction tests read every ticket's duration and easing from the page and they equal the tokens, and under reduced motion the wires are static with no tickets.

### U-11 · Boot sequence and version tag
Kind: Task · Area: App · Spec: 02 · After: U-2

The signed boot overlay (once per tab, skippable by any key or click, off under reduced motion, every line a true statement) and the version tag from the latest git tag written at build time (D-035).

Done when: the `boot` board matches, the tag equals `git describe --tags --abbrev=0` or reads `untagged`, and `/replay` and the mark replay the boot.

### U-12 · MCP and Colophon tabs
Kind: Task · Area: App · Spec: 03, 05 · After: U-7

The MCP tab (install snippet with copy, which tools are exposed, from the config; "Replay an MCP call" plays a recorded MCP trace labelled `REPLAY`) and the Colophon tab (stack rows from the config and build constants, the house rules).

Done when: the `mcp` and `colophon` boards match.

### U-13 · Contact draft, approve and deny
Kind: Task · Area: App · Spec: 03 · After: U-7

The contact run's draft card with the visitor's form, `APPROVE` and `DENY`, the focus rules, and the browser's `approval-response` and `tool-result` or `tool-error` after the request, against a mock endpoint until S-5. Salvaged from `archive/r-4-contact-card-and-approval` (`lib/contact/approval.ts`, `endpoint.ts`).

Done when: approve and deny both end in the states spec 03 gives, by keyboard, and `Esc` does nothing while an approval is pending.

### U-15 · Stage time and the boot's colours
Kind: Task · Area: App · Spec: 02, 07 · After: U-6, U-11

D-053 and D-054 in the app, as `docs/design/concepts/agent-v19.html` shows them. The pacer gains a hold per event and `gapCapMs` 1600; the run timeline runs on a stage clock between released events, toward the next event's `atMs` and never past it; the think line and the Answer tab's line type out the model's own text; the boot's values take the signal of the board part they name, and the mark is amber. Every number shown stays the recorded one; reduced motion and the fixture states show no clock and no typing.

Done when: the timeline's meta line and now line move between two events of a paced replay and never pass the next event's `atMs`; a test reads the pacer's waits and they equal the rule with the hold; typing reveals only the recorded text; the boot boards match, re-pinned or waived; and under reduced motion every timing and text is shown at once.

### U-14 · Milestone QA pass: the board on replay
Kind: Task · Area: Docs · Spec: 09 · After: U-1, U-2, U-3, U-4, U-5, U-6, U-7, U-8, U-9, U-10, U-11, U-12, U-13, U-15

The deep pass of spec 09 over the milestone: every board, keyboard, reduced motion and accessibility on the local test build, and performance and an exploratory session on a preview deployment. Every finding is an issue.

Done when: the pass is logged and every finding is fixed or filed.

## S — Agent runtime and contact

These tasks touch `/api/agent` and `/api/contact` and form their own batch, reviewed with `/code-review high` and `/security-review` (D-034).

### S-1 · Live endpoint and adapter
Kind: Task · Area: Agent · Spec: 04 · After: B-5, U-3

`POST /api/agent` behind `LIVE_AGENT`, `streamText` with the config's model and limits, and the adapter from AI SDK 7 stream parts to the event union v2, ported from `archive/a-agent-runtime` with `tool` in place of graph nodes and the step events added.

Done when: a local live run streams events that validate and that the board plays like a replay.

### S-2 · Security fixes from the runtime review
Kind: Task · Area: Agent · Spec: 04, 06 · After: S-1

The required and lesser findings of the old runtime's security review that spec 04 lists: the module-graph test that proves `/api/agent` cannot reach the mail function, a missing `CONTACT_TO` not failing the agent route, size caps on streamed text and echoed input, no events after `run-finish`, a dropped call not desynchronising durations, and `eval-result` and `run-finish` always last. Until Y-1, `LIVE_AGENT=on` is refused on any Vercel deployment, so the switch alone can never open the endpoint to visitors.

Done when: each finding has a test that fails without its fix.

### S-3 · Evaluator
Kind: Task · Area: Agent · Spec: 04 · After: S-1

The four checks of D-019, each able to fail, ported from `archive/a-agent-runtime` with the completion check fixed to judge each step against the per-step token limit.

Done when: a fixture for each failing check produces its verdict on the board.

### S-4 · Input gate
Kind: Task · Area: Agent · Spec: 04 · After: S-1

The deterministic gate of D-030 with its four checks and the owner-reviewed lists, emitting `gate-result` before any model call; a refused gate ends the run without calling the model.

Done when: a fixture for each failing check refuses its run, and the owner has approved the lists.

### S-5 · Contact dispatch and the contact endpoint
Kind: Task · Area: Agent · Spec: 04, 06 · After: S-1

`dispatchContact()`, `POST /api/contact` with BotID, Zod caps and the fixed recipient, Resend's test sender or a labelled mock, ported from `archive/a-agent-runtime`; the board's contact card switches from the mock to the endpoint by passing `contactTarget={CONTACT_PATH}` in `Board` (D-057, D-059 item 2).

Done when: a local approve delivers to the owner's inbox, and nothing but `/api/contact` can reach the send function.

### S-6 · Recorded traces
Kind: Task · Area: Agent · Spec: 01, 04 · After: S-3, S-4, S-5

`pnpm trace:record` for each featured query against the local live endpoint, saved to `traces/` with real durations and token counts; the chips play them instead of the fixtures.

Done when: every chip plays a recorded trace labelled `REPLAY · recorded <date>`, and CI validates every trace.

### S-7 · Milestone QA and security review
Kind: Task · Area: Docs · Spec: 09 · After: S-1, S-2, S-3, S-4, S-5, S-6

The deep pass over the milestone plus `/security-review` of the live endpoint and the contact path, including the areas the old review did not cover (live prompt injection, the production switch, secrets in the client bundle, killing the stream mid-run, the recorder refusing a non-local host).

Done when: the pass is logged and every finding is fixed or filed.

## W — Machine protocols and launch

### W-1 · MCP server
Kind: Task · Area: Agent · Spec: 05 · After: B-5

`/api/mcp` with `mcp-handler` 2, read-only tools generated from the registry, `draft_contact` never exposed.

Done when: `claude mcp add` against a local build lists the exposed tools and a call returns content that validates.

### W-2 · llms.txt and Markdown
Kind: Task · Area: App · Spec: 05 · After: B-4

`/llms.txt` from the registry, and Markdown negotiation by a `rewrites()` entry to `/api/markdown` with `Vary: Accept` (D-009).

Done when: `curl -H 'Accept: text/markdown' /` returns Markdown and the HTML page stays static.

### W-3 · Résumé page, JSON-LD and the OG image
Kind: Task · Area: App · Spec: 05 · After: B-4

The plain, static `/resume` page from the registry, linked from the top bar; JSON-LD; the OG image of spec 05.

Done when: `/resume` is complete without JavaScript and validates as HTML, and the OG image renders.

### W-4 · Performance budgets
Kind: Task · Area: App · Spec: 09 · After: U-14

Lab mobile LCP ≤ 2.0 s and CLS ≤ 0.05 on a preview deployment, and a JavaScript byte budget for `/` set from the first measurement.

Done when: the budgets are measured, written into spec 09, and checked at the milestone level.

### W-5 · README
Kind: Task · Area: Docs · Spec: — · After: W-1

A README that says what the site is, how to run it, and where the specs and decisions are.

Done when: a reader can clone and run the site from the README alone.

### W-6 · Owner: real content
Kind: Owner · Area: Content · Spec: 01 · After: B-4

Replace every sample item with the owner's own content, in the five kinds.

Done when: `pnpm check:content` passes without `--allow-samples`.

### W-7 · Deep QA pass and the qa-pass skill
Kind: Task · Area: Docs · Spec: 09 · After: W-1, W-2, W-3, W-4, W-5, W-6

Bring the `qa-pass` skill in line with the final board, then run the launch pass: every board, accessibility, performance on a preview deployment, an exploratory session, and a full code review.

Done when: the pass is logged and every finding is fixed or filed.

### W-8 · Owner: launch
Kind: Owner · Area: Hosting · Spec: 06 · After: W-7

Point the domain or keep `agent-giorgi.vercel.app`, set the production environment, confirm `LIVE_AGENT=off`, and tag the first release so the version tag reads it.

Done when: the site is public with recorded runs and contact.

## Y — Public live prompts

### Y-1 · Shared limits
Kind: Task · Area: Agent · Spec: 06 · After: W-8

A per-IP limit and a global daily token budget on `/api/agent` in a shared store, BotID on the route, and a spend cap on the Anthropic key.

Done when: a spent budget puts the ask box into the resting state and the chips still play.

### Y-2 · Live mode in the ask box
Kind: Task · Area: App · Spec: 03 · After: Y-1

With live mode on, the ask box accepts a free question and runs it live through the gate; the REPLAY badge is absent on a live run.

Done when: a live question plays on the board with the same events as a replay.

### Y-3 · Abuse pass
Kind: Task · Area: Agent · Spec: 06, 09 · After: Y-2

An adversarial session against the live endpoint: prompt injection, cost, the gate's lists, the limits.

Done when: every finding is fixed or filed.

### Y-4 · Owner: switch live prompts on
Kind: Owner · Area: Hosting · Spec: 06 · After: Y-3

Set `LIVE_AGENT=on` in production.

Done when: visitors can ask their own question.
