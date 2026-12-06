# Decisions

Every decision that shapes the build, oldest first. A decision is changed by adding a new entry that supersedes it, never by editing the old one. Old entries keep their text and are not marked, so check the index before relying on one.

Each heading is `D-NNN · date · status · who decided`.

- **Owner** — the project owner said so in a session. Only the owner overturns it.
- **Claude** — the orchestrating session decided it and the owner has not objected. Status `Accepted (draft)` means exactly that: it is in force, and the owner can still overturn it at no cost until the code that depends on it exists.
- **Orchestrator** — the orchestrating session ruled on it while reconciling parallel pull requests, after two review sessions. In force; the owner can still overturn it.

## Index

`Supersedes` names what an entry replaces, usually a section of `docs/research/00-original-spec.md` (written `spec §N`). **Wholly superseded:** D-017 by D-023; D-002, D-012, D-020 and D-026 by D-027. **Amended in part:** D-004 by D-019 (which four checks), D-006 and D-007 by D-018 (how contact runs on the live path), D-010 by D-026 (the camera is a second exception to CSS and WAAPI), D-012 by D-026 (pan and zoom now exist), D-020 by D-026 (the single scaled layer is the camera's layer), D-001 by D-027 and D-028 (run state, not graph state; new events), D-003 by D-027 and D-029 (answer cards), D-006 and D-018 by D-029 (`draft_contact`), D-010 by D-027 (no camera exception), D-013 by D-031 (the ask box with live mode off), D-021 and D-022 by D-032 (named states, new boards), D-025 by D-034 (batch mechanics), D-024 and D-034 by D-036 (Copilot on task pull requests), D-057 and D-058 by D-059 (the review fixes of batch b-12), D-042 by D-060 (a quiet card's look), D-045 by D-062 (how the board recedes behind the open drawer), D-059 by D-063 (a contrast waiver's use), D-057 and D-059 by D-066 (the contact send target), D-071 by D-073 (the byte budget in CI), D-047 by D-074 (item 1: where a featured query's run comes from), D-047 and D-031 by D-077 (item 8 and the known limit: the ask box reads `livePrompts`), D-055 by D-079 (the answer ticket no longer opens the drawer) and D-056 by D-079 (item 7: the answer line reserves its room).

`docs/research/00-original-spec.md`, which the early entries cite as `spec §N`, was removed from the tree by D-033; it is in the history at commit `e371530`.

| Entry | Subject | Supersedes | Superseded by |
|---|---|---|---|
| D-001 | One `AgentEvent` union, pure reducer | spec §2 pitfall 1, §6 phase 4 | — |
| D-002 | Memory reads are tool calls | spec §6 phase 1 | — |
| D-003 | Blocks come from tool results, not the model | spec §1, §6 phase 3 | — |
| D-004 | The evaluator is deterministic and can fail | spec §4 (evaluator node) | — |
| D-005 | Traces are recorded from real runs and labelled | spec §2 pitfall 3, §6 phase 3 | — |
| D-006 | One dispatch function; approval is not a control | spec §1, §2 pitfall 7 | — |
| D-007 | Single-turn runs, no chat history | — | — |
| D-008 | The agent speaks in the third person | — | — |
| D-009 | Markdown by `rewrites()`, no proxy file | spec §2 pitfall 5 | — |
| D-010 | Choreography in CSS or WAAPI, no SMIL | spec §4 (signal packet edges) | — |
| D-011 | A plain `/resume` page exists | — | — |
| D-012 | Our own HTML and SVG graph, no React Flow | spec §3, §4, §5, §6 phase 2 | — |
| D-013 | Launch is recorded runs plus contact | spec §6 phase 4 | — |
| D-014 | Launch protection: BotID Basic and one WAF rule | spec §2 pitfall 3 | — |
| D-015 | Resend's test sender until a domain exists | — | — |
| D-016 | Content starts as flagged samples | spec §6 phase 1 (the profile) | — |
| D-017 | The repository is private until launch | — | D-023 |
| D-018 | Contact on the live path is draft, then approve | the SDK pause-and-resume design in F-1's first draft; amends D-006, D-007 | — |
| D-019 | The evaluator's four checks must be able to fail | amends D-004 | — |
| D-020 | One scaled layer, and approval reserves its space | — | — |
| D-021 | Two test-only routes, and nothing relies on them remotely | — | — |
| D-022 | The author runs the touched boards; the reviewer re-runs them | — | — |
| D-023 | The repository is public and CI is the gate | D-017 | — |
| D-024 | A ruleset protects `main`; Copilot reviews alongside Claude | — | — |
| D-025 | Tasks merge into a batch branch on CI alone; one review per batch | amends D-022 (when the reviewer re-runs boards) | — |
| D-026 | A larger world with a camera that follows the request | amends D-010, D-012 and D-020 | D-027 |
| D-027 | Restart on the agent-v18 layout: no graph, no world, no camera | D-002, D-012, D-020, D-026; amends D-001, D-003, D-010 | — |
| D-028 | Event union v2: gate, context and step events; the loop and the timeline are derived | amends D-001 | — |
| D-029 | Six tools and five content kinds; no GitHub tool; `get_lab` after launch | amends D-003, D-006, D-018 | — |
| D-030 | The input gate is a deterministic server check that can fail | — | — |
| D-031 | With live mode off, the ask box takes only slash commands | amends D-013 | — |
| D-032 | Named fixture states; the boards are states at three widths | amends D-021, D-022 | — |
| D-033 | Restart in place, keeping only what the new plan uses | — | — |
| D-034 | Short batches, no stacked pull requests, the exception only for `.github/` | amends D-025 | — |
| D-035 | The version tag comes from the latest git tag at build time | — | — |
| D-036 | Copilot also reviews each task pull request into a batch, once | amends D-024, D-034 | — |
| D-037 | B-6's four design questions: the v19 boards stand as pinned | — | — |
| D-038 | The orchestrating session may merge a batch into `main` under five conditions | amends D-024, D-034 | — |
| D-039 | The loop's Answer and an errored tool's retry follow the live state | amends spec 02 §7.1, §7.4 | — |
| D-040 | U-2's board stands where it and the idle and welcome boards disagree | — | — |
| D-041 | The closed drawer's panels are hidden; a short tablet scrolls the page; the server's ask form submits nowhere; the board's heads are headings | amends spec 02 §1 and §3, spec 03 §3 and §5.1, spec 07 §5, spec 08 §4.3 | — |
| D-042 | U-5's card states: islands render their own element; where the running, answer, trace and MCP boards and the specs disagree | amends spec 02 §4.2, §7.2, §7.4, §7.5; spec 07 §3.4, §3.5, §4.1; spec 09 §7.3 | — |
| D-043 | Review fixes of batch b-7: each play stamps its own run id; `src/env.ts` is server only; the think line shows a run-error's message; `/e2e/states` takes its lines from a run; a design comparison reads effective opacity | amends spec 03 §2, §9.3, §9.4 and §10; spec 00 §6 and rule 19's row; spec 06 §1; spec 02 §4.2 and §7.2; spec 07 §3.5; spec 08 §4 and §5.1; D-042 items 1 and 2 | — |
| D-044 | U-6's run timeline: the events row ticks the answer channel; a bar is as wide as its duration; where the boards and the specs disagree | amends spec 02 §2 and §8, spec 07 §3.6, spec 03 §9.3 | — |
| D-045 | U-7's drawer and Answer tab: the accumulator resets by run id; the skeleton stays until a card; the drawer is measured always; the timeline ticks the answer channel (#157); where the boards and the specs disagree | amends spec 02 §4.2, §7.2, §8, §9.1, §9.3; spec 03 §5.1, §6, §9.2; D-042 item 2; D-043 item 3; D-044 item 1 | — |
| D-046 | Review fixes of batch b-8: an answer card lands once, by the Web Animations API, at most one stagger after it mounts; the answer and think lines drop the run's citation markers | amends spec 03 §6, spec 07 §2.7 and §4.1, spec 02 §7.2; D-045 | — |
| D-047 | U-9's ask box, chips and commands: a query plays its fixture until S-6, only in a flagged build; a tool card's query is config; the gate shows the box whenever no run is in progress; an unknown command keeps its text; `/` with Shift; the drawer takes `/stack` and `/rules` as requests; focus on a run-start | amends spec 01 §1.3, spec 02 §7.3 and §9.2, spec 03 §1, §3.2–§3.4, §4 and §10, spec 07 §3.3; D-045's known limits (the chips, focus on run-start) | — |
| D-048 | U-11's boot and version tag: the version is the latest `v…` release tag, `untagged` is not a link, the module is git-ignored and written before `dev`, `build`, `typecheck` and `test`; the boot's first key both skips and acts; the held frame is still; the welcome follows an assembly only; `bootRequest` is the seam with `/replay` | amends D-035; D-047 item 5 and its `/replay` limit; spec 00 §2 and §3; spec 01 §2's `UiSchema`; spec 02 §1, §4.2, §9.2, §12 and §14; spec 03 §3.3, §3.4 and §9.2; spec 07 §3.1 and §3.12 | — |
| D-049 | A query that cannot be loaded is a run of its own: its `run-error` carries a `runId` from the play count, which the reducer takes after a run has ended (#161) | amends spec 01 §1.5 and §1.6 (`run-error`, `TraceSchema`), spec 02 §6 and §14, spec 03 §2, §5.1 and §10 | — |
| D-050 | Review fixes of batch b-9 to the version script: one release-tag rule (pattern and 64 characters) for the script and the schema; the latest *valid* `v…` tag past malformed nearer ones; a shallow build asks the remote before it unshallows | amends D-048 items 1 and 3; spec 00 §2 | — |
| D-051 | The Trace tab and the live region: rows and JSON from `src/lib/run/trace.ts`, a passing check as its name and a tick; announcements folded from the accepted events by `src/lib/run/announce.ts`, one keyed paragraph each, a phase announced on every change; the live-off hint through a UI-store request; the totals as a description list; the trace boards' run text waived | amends spec 01 §2 (`UiSchema`), spec 02 §1, §4.2, §9.1 and §9.2, spec 03 §7 and §10, spec 07 §3.11 and §6 | — |
| D-052 | U-12's MCP and Colophon tabs: the version module records the installed majors and whether the MCP route exists; a package not installed drops its row; the install command needs the build's origin and says when the server is not deployed; `exposed` comes from the served list; the recorded call prints the call's fields only; the house rules carry spec 00's numbers under `h3#rules`; Copy confirms in its own label | amends D-035 and D-048 (the version module), spec 00 §2, spec 01 §1.3, spec 02 §4.2 and §9.1, spec 03 §4, §5.4, §5.5 and §10, spec 05 §6 and §7, spec 06 §1 | — |
| D-053 | Stage time: a run plays at presentation speed, every number stays measured | rule 3's wording, spec 02 §8 and §10.1, §13 items 4 and 10 | — |
| D-054 | The boot's values take the signal of the board part they name; the mark is amber | rule 7 for the boot only, spec 02 §12 and §13 item 13, spec 07 §7.1 | — |
| D-055 | The wires and tickets in the app: pure geometry and ticket table in `src/lib/run/wires.ts`; the ticket hook is a synchronous subscription to the accepted events; a labelled ticket's dot is its own element under every label; an approved draft sends a call ticket; the state route holds open calls part-way and shows arrived tickets as trails | spec 01 §2 (`ui.tickets`), spec 02 §2, §4.2, §9.1, §11 and §14, spec 03 §9.2, spec 07 §3.8 and §4.1 | — |
| D-056 | Where stage time lives: the pacer reports each wait through `onSchedule`; a stage store outside the run and UI stores (`src/lib/replay/stage-store.ts`) runs the clock and the typing in frame loops under `src/lib/`; the timeline is drawn at `atStage()`; typing uses `type-char` | spec 02 §4.2, §8 and §10.1, spec 03 §6, spec 07 §3.5, §3.6, §4.1 and §7.2 | — |
| D-057 | The contact draft card and its approval (U-13): `approval-response` costs its call ticket; the form is validated with `/api/contact`'s schema; the mock sends nothing until S-5; the outcome line sits below the buttons | spec 01 §2, spec 02 §4.2, §9.2, §10.2, §11.2, spec 03 §1, §4, §8, §9 | — |
| D-058 | The design suite and its extractor (#151): it collects what a region draws, `aria-hidden` decoration included; `hidden` and `textFromRun` are selectors per region; roles, not tags, are compared; a waiver carries a `match` the suite applies, and a stale one fails; animations are held before reading; the first run's findings | amends spec 08 §4.2, §4.3, §5.1, §5.4, §5.6 and §8; D-040, D-045, D-048 and D-051 to D-052's waivers (their `match`, three removed as stale) | — |
| D-059 | Review fixes of batch b-12: a region whose axe run waits for an issue keeps check 5.1 enforced; the draft card posts to any path it is given, and the `?contact=endpoint` switch is the flagged build's target; the suite prints its unmatched counts; the roles the page adds are scoped by region and selector; a waiver that absorbs nothing fails; the extractor checks the face in use, alpha exactly, and `clip` and `clip-path` | amends D-058 items 3, 4 and 9, D-057 item 5, the waivers of D-048 and D-051; spec 08 §4.2, §4.3, §5.1 and §5.4, spec 03 §8.4 | — |
| D-060 | A quiet card dims its frame, never its words (#176): its background and border take `opacity-quiet` as alpha, its text goes to `color-text-faint`; faint measured at 4.62:1 or better on every ground; the axe waits for #176 removed | amends spec 07 §1 rules 3 and 9, §2.7, §3.2, §3.4, §3.7, §4.1; D-042 item 7; spec 08 §5.4; the v19 prototype and the pinned boards and design system | — |
| D-061 | The run timeline's lanes take focus only while they scroll (#177): the island measures the figure's box after every change of its rows and on every resize, the server renders no tab stop, the figure keeps its one role and name; the prototype does the same | amends spec 02 §4.2, §8 and §14, spec 07 §3.6, §5 and §8, spec 08 §5.4, ARCHITECTURE §12; D-058 item 9 and D-059 item 1 for the timeline (no longer waits) | — |
| D-062 | The board behind the open drawer recedes by its frames, never its words (#180): the columns stay opaque; a registered `--behind` runs 0 to 1 over `dim` on them, their grounds, borders and signal fills take `opacity-behind-drawer` as alpha and their words turn `text-faint`; live signal words and the timeline's segments keep their colour; the colours inside follow `--behind` without transitions of their own; the axe waits for #180 removed | amends D-045 item 6; spec 03 §5.1; spec 07 §1 rules 2, 3 and 9, §2.6 and §2.7 (two new shadow tokens, `opacity-behind-drawer`), §3.9 (`open`) and §4.3 (drawer 1b); spec 08 §5.1, §5.3 and §5.4; the v19 prototype and the pinned v19 boards and design system | — |
| D-063 | The design suite's axe run measures contrast in the columns (#181): it takes the decoration drawn over the regions' text out of axe's view, and an `incomplete` colour-contrast result fails like a violation unless another region's opaque element covers the text or a contrast waiver names it; the board behind the open drawer waits for #180 | amends spec 08 §4.3, §5.4 and §5.6; extends D-059 item 5 (an unused waiver fails) to contrast waivers | — |
| D-065 | The live endpoint answers only a local development server, and only a same-origin request from a loopback host (security review of batch b-19): an allow-list guard that fails closed (`next dev`, no `VERCEL`, no `VERCEL_ENV`); `Host`, `Origin`, `Sec-Fetch-Site` and `Content-Type` checked before the body; the body capped at the largest valid one; the provider's URL fixed; `pnpm dev` binds 127.0.0.1 | amends D-064 item 1; spec 04 §1, §2 and §11 (R1); spec 06 §1 | — |
| D-066 | `POST /api/contact` and `dispatchContact()` (S-5): BotID first, its development bypass only where D-065's guard says local, a check that cannot run fails closed, `OVERRIDE_BOTID_SERVER_URL` refused; a same-origin JSON request with a capped body; every answer a `ContactResponse` with `no-store` and `nosniff`; the sender re-checks the recipient, pins Resend's URL and logs no provider text; no rate limit in code; `Board` posts to `/api/contact` in every build and the `?contact=endpoint` target is gone | amends D-057 item 5 and D-059 item 2; spec 03 §8.4 and §10, spec 04 §8, §11 (L5) and §12, spec 06 §1, §4 and §9 | — |
| D-067 | `/api/contact` sends real mail only while `CONTACT_SEND` is `on`, default `off`; the owner sets it on a deployment only after adding the WAF rate-limit rule on that route; rollback is the same variable | amends D-014, D-066 item 6; spec 04 §8, spec 06 §1, §3, §4 and §7 | — |
| D-068 | `/`'s HTML keeps the `headers()` entry for `Vary: Accept`, but under `next start` 16.4.6 the page handler overwrites `Vary`; the Markdown half carries the guarantee, and the one direction left open off Vercel (HTML to a Markdown request) is harmless | amends D-009's known limits; spec 05 §2.2 and §7 | — |
| D-069 | The MCP server at `/api/mcp` (W-1): `mcp-handler` 2.5.0 with its one required peer `@modelcontextprotocol/server` 2.4.0, pinned; the four read tools with read-only annotations, from the config and `toolSchemas`; a 16 KiB body cap before the handler reads; `no-store` and `nosniff` on every answer; a fixed error text and a name-only log; no subscriptions, no telemetry, `GET` refused; `serverInfo` from the config and the release tag; `check:routes` reads the built route for a sender; three design waivers removed | amends spec 05 §1, §6 and §7 (the peer's name, the verified `inputSchema` and snippet); spec 00 §2 (`check:routes`); spec 03 §5.4 and §5.5; D-052's waivers for the MCP note and the Colophon's `mcp` row, and the S-1 `agent` row waiver | — |
| D-070 | W-3's off-board choices: the top bar links `/resume` though no board draws it (a `presence` waiver on every top-bar board; after the spacer, on a phone the second row right after the run state); the Open Graph image reads the tokens from the generated `tokens.css` and draws them at 2x; `metadataBase` only from `NEXT_PUBLIC_SITE_ORIGIN`; `https://schema.org` joins rule 5's URL list; the page's words are `ui.top.resume` and `ui.resume` | amends spec 00 rule 5's list; spec 01 §1 (UiSchema); spec 05 §3, §4, §5 and §7; spec 07 §3.1 | — |
| D-071 | The performance budgets (W-4): lab mobile LCP ≤ 2.0 s and CLS ≤ 0.05, the JavaScript of `/` ≤ 760,000 bytes uncompressed and ≤ 240,000 transferred, checked by `node scripts/perf-budget.mjs` at the milestone level | amends ARCHITECTURE §10 and spec 09 §2; adds spec 09 §9 | — |
| D-072 | The gate's check row fits its chips by narrowing its gaps down to `space-2`, never by squeezing a chip (#213); where even that does not fit (a refusal at 820, some off-board widths) it clips, and #242 asks the owner for a layout | amends spec 07 §3.4 and spec 08 §5.1's hinting note | — |
| D-073 | CI's `browser` job checks D-071's byte budget per push: `node scripts/perf-budget.mjs`, the byte form with no arguments, over its unflagged build, after `check:routes` and before `test:e2e` replaces `.next/` (#239); LCP, CLS and the transferred bytes stay at the milestone level | amends D-071 item 4; spec 09 §2 and §9; spec 10 §4 | — |
| D-074 | S-6's recorded traces: `traces/<queryId>.json` is served by a prerendered route handler, `/traces/<queryId>`, fetched when a query is played; the flagged build's fixtures still win for the queries they cover; the contact query is never recorded (`--all` leaves it out, its id is refused); the recorder rewrites `mode` and `queryId`, refuses an MCP error, reads the env files `next dev` reads for presence only, and formats what it writes; `traceProblems` also checks the prompt and the source | supersedes D-047 item 1; amends spec 01 §1.6 and §5, spec 03 §1, §9.1 and §10, spec 04 §9, spec 06 §7 | — |
| D-075 | A run grounds on the about item and its contact block like on any item (#248): `get_about` shows the ids `resultFacts` reports (`id: "about"` beside the story, principles or now line, `id: "contact"` on the contact block), the citation grammar reads `[about]` and `[contact]` exactly, and the system prompt tells the model to call `get_about` for the contact section and `draft_contact` together for a contact question | amends D-019 (what a citation is), spec 01 §1.9 and §4, spec 04 §6, §9 and §10, spec 05 §1; corrects D-074 item 3's reason | — |
| D-076 | `/api/agent` gets BotID, a per-IP limit and a daily output-token budget in a shared Upstash store (Y-1, #130); the deployed guard lifts on production only with the store and the budget; the budget is reserved at a run's worst case before it and settled from `after()` after it (as amended by the review of batch b-24) | amends D-065 and D-014; spec 04 §1, §2, §9, §11 and §12, spec 06 §1, §4, §5, §8 and §9, spec 00 rule 18 | — |
| D-077 | Y-2's live mode in the ask box: with `livePrompts` a free question posts to `/api/agent` and plays live; each refusal is a config notice chosen by the refusal's `error` and HTTP status, never the server's message; a second question while one is in flight is refused, not aborted; dropped stream lines are counted under the box; a recorded start or leaving aborts the request and the read; the flagged build's `?live=on` tests the `true` path without shipping it | amends D-047 item 8 and D-031's known limit; spec 01 §2, spec 03 §3, §9.2, §9.4 and §10, spec 04 §3.6 | — |
| D-078 | `draft_contact` carries a message only as the visitor's own words from the run's question, which the runtime passes; otherwise the message is empty, and a dropped message fails `grounding` (#261) | amends D-018, D-019 | — |
| D-079 | A live run plays like a replay (#260): the drawer opens at the run's end and at nothing before it, so the board plays the whole run first wherever the model's cards fall; the answer line keeps its whole text's room while it types | amends D-055 (review of batch b-11, finding 1: the answer's arrival opened the drawer) and D-056 item 7; spec 02 §9.2 and §11.2, spec 03 §5.1, spec 07 §4.1, spec 09 §7.2 | — |

---

## D-001 · 2026-11-28 · Accepted (draft) · Claude

**One Zod discriminated union, `AgentEvent`, is the only thing the interface reacts to during a run. A recorded run and a live run emit the same union, and the graph state changes only through a pure reducer `(state, event) => state`. This supersedes the original spec's split between "deterministic cached replay traces" and live stream events (spec §2 pitfall 1, §6 phase 4), which would have been two code paths into one store.**

- The union and every variant's fields are in spec 01; the transition table is in spec 02.
- `text-delta` and `block` are in the union but the reducer ignores them. They go to the stage channel only.
- The reducer is pure: no timers, no `Date.now()`, no browser APIs. It is unit-tested by feeding whole event sequences.
- Only the adapter that produces events knows whether the run is live or recorded. Below it, the mode badge is the one component that reads the mode.

Why: the original design had the graph driven by React Flow node state updated from stream events, with replay as a separate simulation. Two producers of the same visual state means two sets of bugs and no way to test one against the other. With one union, the whole interface can be driven from a fixture file, and a trace recorded from the model is a regression test for the graph.

Known limits: the union is a contract, so adding a field is a change to the schema, the fixtures and every recorded trace at once. CI validates `traces/` against the schema so this fails loudly rather than silently. Events carry no causality beyond `callId`, so a tool call and its result are matched by id, not by order.

## D-002 · 2026-11-28 · Accepted (draft) · Claude

**A memory node lights up only because a `read_memory` tool call named its cluster. There is no separate "memory read" event and no way for the interface to animate a memory node without a real retrieval. This supersedes the original spec's memory nodes (spec §6 phase 1), which were decorative node definitions with "live retrieval micro-telemetry" and no stated source.**

- One tool, `read_memory`, with a `cluster` argument. One graph node per cluster.
- The registry maps the `cluster` value to the node id (spec 01, the slug ↔ URI map).
- The telemetry line on the node is built from fields of the `tool-result` event: how many items came back, and the measured duration.

Why: principle 1, nothing on screen is invented. If memory activity were its own event type, it could be emitted by anything, and `3 ADRs retrieved · 14ms` would be a label rather than a measurement.

Known limits: three memory clusters are three nodes, so the graph's shape depends on the config. A cluster with no content still gets a node and will light up with a count of zero.

## D-003 · 2026-11-28 · Accepted (draft) · Claude

**Every UI block on the stage is produced from a tool's typed output by a registry. The model writes only the short narrative around the blocks; it never emits a block. This supersedes the original spec's "Generative UI" framing (spec §1, §6 phase 3), in which the model produced the structured output.**

- The registry is one map from tool name to a block builder, in `src/lib/agent/blocks.ts`. Spec 01 gives the input and output types.
- A block that does not validate is dropped and the evaluator's schema check fails (D-004).
- Blocks carry the content `id`s they came from, which is what makes the grounding check possible.

Why: the stage shows ADRs, a stack matrix and a topology. Those are data we already have, validated at build time. Asking the model to re-emit them adds tokens, adds a parsing failure mode, and makes "is this grounded?" unanswerable. Typed blocks from tool output make the answer a set equality.

Known limits: the agent cannot invent a new kind of answer. Anything it wants to say outside a block is prose, and prose is not checked for truth by the evaluator.

## D-004 · 2026-11-28 · Accepted (draft) · Claude

**`eval://engineering-standards` is a deterministic server-side function with four checks — schema, grounding, tool use, budget — and no model call. It can fail, and the interface shows the failure. This supersedes the original spec's evaluator node (spec §4), which "flashes `GROUNDED ✓ · VERIFIED ✓`" with nothing behind it.**

- Schema: every block validates against its schema.
- Grounding: every content id a block references was returned by a tool in this run.
- Tool use: the answer followed at least one tool result. No tool call means `UNGROUNDED`, not verified.
- Budget: steps and output tokens stayed inside the limits.
- Result travels as one `eval-result` event with a list of named checks, each pass or fail. Spec 04 has the shapes.

Why: a guardrail that cannot fail is decoration. These four checks are cheap, deterministic, and each one can actually be violated by a real run. The node's label says what it checks, so it does not claim to judge the writing.

Known limits: it says nothing about whether the prose is accurate or well written, only that the structured parts came from the corpus. A model that summarises a real ADR wrongly still passes.

## D-005 · 2026-11-28 · Accepted (draft) · Claude

**The featured runs are recorded from real model runs by `pnpm trace:record`, stored in `traces/` with their measured durations and token counts, and shown labelled `REPLAY · recorded <date>`. Hand-written fixtures live in `tests/fixtures/` and never ship. This supersedes the original spec's "4 rich, realistic execution traces" written by hand (spec §2 pitfall 3, §6 phase 3).**

- One file per featured query. The envelope carries `recordedAt`, the model id and the event list (spec 01).
- CI validates every file in `traces/` against the schema, so a contract change that breaks a trace fails the build.
- The replay player plays the recorded gaps, capped at about 1.2 s so a slow run does not become a slow page (spec 03).
- During M2 and M3 the fixtures drive the graph and the stage. A-6 is the task that replaces them.

Why: a hand-written trace is a claim about latency and token use that nobody measured. Recording turns the featured runs into evidence and keeps the numbers on screen honest. It also costs the owner three model calls — one per recorded featured query — rather than a public endpoint. The contact chip is the fourth chip and records nothing, because the message is the visitor's.

Known limits: a recorded run is a snapshot. When the content changes the traces are stale until re-recorded, which is why P-9 includes re-recording. Recording needs the owner's own key locally.

## D-006 · 2026-11-28 · Accepted (draft) · Claude

**Every write action goes through one function, `dispatchContact()`. It is called by `POST /api/contact` and by the live `contact_dispatch` tool, validates with Zod, and sends to a recipient fixed in server configuration. On-graph `APPROVE` / `DENY` is user experience: it is sent by the browser, it can be forged, and it is not a security control. This supersedes the original spec's framing of HITL approval as safety (spec §1, §2 pitfall 7).**

- The caps and the fixed recipient are the protection. The visitor cannot choose a recipient, and nothing else writes anywhere.
- Both callers share the same schema and the same limits, so there is one place where a message can be refused.
- Without a provider key the function returns a clearly labelled mock. It never silently drops a message.

Why: anything the browser sends is attacker-controlled. Treating an approval click as a gate would put the only protection in the place with the least authority. Making it explicit keeps the interface honest about what the pause means — it is there so a human sees what is about to be sent.

Known limits: a determined visitor can send a contact message without seeing the approval UI. That is accepted: the result is one e-mail to the owner, rate-limited, from a fixed sender to a fixed recipient.

## D-007 · 2026-11-28 · Accepted (draft) · Claude

**One prompt is one run. There is no chat history, no session and no conversation state. The only second request to the model in a run is the approval resume.**

- Prompt at most 300 characters, `stopWhen: isStepCount(4)`, `maxOutputTokens: 1200` (spec 04).
- The endpoint takes a prompt, not a message list. Nothing about an earlier run is carried into the next.
- The approval resume posts the run's own messages back, because the model needs them to continue; it is not history across runs.

Why: cost per run is bounded and knowable, which is what makes a public endpoint possible at all. It also removes prompt-injection carried over turns, and it matches the product: a visitor asks one question of a portfolio.

Known limits: a visitor cannot ask a follow-up. "Tell me more about that" has nothing to refer to. If that becomes wanted it is a new decision, not a configuration change.

## D-008 · 2026-11-28 · Accepted (draft) · Claude

**The agent speaks about Giorgi in the third person, answers only from tool results, and declines everything else in one sentence. It never speaks as Giorgi.**

- The system prompt's requirements are listed in spec 04 and are a tested string, not prose a session may reword freely.
- Declining is one sentence with no apology and no offer to guess.
- The red-team pass (L-3) attacks exactly this.

Why: a portfolio that impersonates its owner can be made to say anything in the owner's voice, and a screenshot of that is the damage. Third person makes the agent a narrator with a corpus, which is also what it actually is.

Known limits: a visitor can still make the model produce odd text. The limit is on whose voice it is, not on whether it can be led off topic.

## D-009 · 2026-11-28 · Accepted (draft) · Claude

**Markdown content negotiation is a `rewrites()` entry in `next.config.ts` matching the `Accept` header, serving `/api/markdown`, which sets `Vary: Accept`. There is no `proxy.ts`. This supersedes the original spec's middleware interception (spec §2 pitfall 5), and names the Next.js 16 file rename: `middleware.ts` is now `proxy.ts`, and this project needs neither.**

- `/` for a browser stays a static Server Component, cacheable at the edge.
- `/llms.txt` is its own static route, not negotiated.
- Spec 05 has the exact rewrite and the response headers.

Why: a proxy file runs on every request to the site, including the ones that should be served from cache without touching our code. A header-matched rewrite is resolved before the filesystem and costs the static path nothing.

Known limits: the rewrite matches on a regular expression over the `Accept` header, so a client that sends `text/markdown` with a low `q` value still gets Markdown. Acceptable: the clients that send it at all are asking for it on purpose.

On Vercel the negotiation is safe because Vercel's CDN already includes `Accept` in its cache key by default, not because of the `Vary: Accept` header — and `Vary` has an effect only alongside a `Cache-Control` that enables caching. Off Vercel, a shared proxy that cached the HTML variant of `/` first could serve it to a Markdown request, so both halves carry the header: `/api/markdown` sets it itself and `/` gets it from `headers()` in `next.config.ts` (spec 05, section 2.2).

## D-010 · 2026-11-28 · Accepted (draft) · Claude

**All choreography is CSS transitions or the Web Animations API, with durations and easings from the motion tokens. SMIL (`<animateMotion>`) is not used. The signal packet is an element animated along the edge path with `offset-path`. This supersedes the original spec's comet orbs on SVG edges (spec §4).**

- A test reads `document.getAnimations()` and compares each animation's duration and easing with the tokens.
- `prefers-reduced-motion` switches packets, the heartbeat and the spring off in CSS; the run ends in the same final state.
- The drawer is the one spring, from `motion`. It is tested by its end state and by time to settle.

Why: SMIL animations do not appear in `document.getAnimations()`, so a test cannot read their timing, and CSS cannot switch them off for reduced motion. The whole value of the motion rule is that the tests can check it, so the mechanism has to be inspectable.

Known limits: `offset-path` on an SVG path string is a CSS property set from the layout's `d` value, so the packet's path is duplicated between the SVG edge and the packet's style. `layout.ts` is the single source for both.

## D-011 · 2026-11-28 · Accepted (draft) · Claude

**`/resume` is a plain, static, crawlable HTML page built from the same content registry, linked from the top strip.**

- No JavaScript needed, no graph, no stage.
- Same ids and same `SAMPLE` tags as everywhere else (D-016).

Why: a recruiter with thirty seconds and a crawler with no JavaScript are both real audiences, and neither wants an agent runtime. It is also the fallback if the graph ever fails to hydrate.

Known limits: two presentations of the same content can drift. They share the registry, so drift is a rendering bug, not a content bug.

## D-012 · 2026-11-28 · Accepted (draft) · Claude

**The graph is our own view: nodes are absolutely positioned HTML elements, edges are paths in one SVG layer behind them, and both are rendered by Server Components from `layout.ts`. React Flow (`@xyflow/react`) is not a dependency. This supersedes the original spec's React Flow canvas throughout (spec §3, §4, §5, §6 phase 2).**

- Each node has a small client part that subscribes to its own slice (`useNodeStatus(id)`) and sets `data-status`. The look of each status is CSS.
- The graph fits its container by a CSS unit derived from the layout's bounding box. There is no pan and no zoom: with nine fixed nodes there is nothing to navigate.
- The camera move when the stage opens is a transform on the graph wrapper.
- The view sits behind one component, `GraphView`, fed by `layout.ts` and the store, so a library can replace it if the graph ever becomes editable or large.

Why: the graph is fixed and not editable, so React Flow's pan, zoom, drag, connect and selection machinery would all be unused while costing a client bundle and a hydration step before the graph exists. Rendering it on the server instead puts the whole graph in the first HTML, which is the LCP the original spec wanted and did not get from an asynchronously hydrating canvas. Version 13 of React Flow was released on 2026-11-16 with a rewritten store API and no indexed documentation yet.

Known limits: we own the layout maths, the fit-to-container behaviour and the edge paths. Anything beyond a small fixed radial graph would be cheaper with a library.

## D-013 · 2026-11-28 · Accepted · Owner

**Launch is recorded runs plus contact. The live endpoint is built before launch but switched off in production (`LIVE_AGENT=off`); it exists so the owner can record the featured traces locally with their own key. Public live prompts are milestone M6, with their own protections. This supersedes the original spec's phase 4, which opened a live endpoint to visitors at launch (spec §6 phase 4).**

- The prompt input ships disabled, with an explanation, until M6 (spec 02).
- The chips play recorded traces, which cost nothing per visit.
- While the graph and the stage are being built, hand-written fixtures in `tests/fixtures/` drive them (D-005).

Why: the owner's words were that the site should launch without a public model endpoint. It is also the cheapest order: everything a visitor sees at launch is static, so there is no spend to cap and no abuse surface except one contact form.

Known limits: the most interesting claim the site makes — that it is a live agent — is demonstrated by recorded runs at launch. The label says so (`REPLAY · recorded <date>`), which is the honest version, but it is a weaker demo than a live prompt.

## D-014 · 2026-11-28 · Accepted (draft) · Claude

**Launch protection is BotID Basic in the `/api/contact` handler plus one Vercel WAF rate-limit rule on that path, with Zod validation, length caps and a fixed recipient behind them. No shared store and no paid service until public live prompts arrive. This supersedes the original spec's edge rate limiting on `/api/agent` (spec §2 pitfall 3), which assumed a live public endpoint at launch.**

- BotID Basic is free on every plan; only `checkBotId()` calls are billed, and Deep Analysis is Pro and above.
- Hobby allows one rate-limit rule per project, keyed by IP or JA4, with a fixed window. The rule is the owner's to add (P-9).
- `/api/agent` needs nothing at launch because it is off (D-013).
- Spec 06 has the environment table and the exact settings.

Why: at launch exactly one endpoint can cost money or be abused, so the protection belongs there and nowhere else. Everything heavier — a shared store, a per-IP limit on the model endpoint, a daily token budget — has no work to do until M6 and would be an unused dependency.

Known limits: the rate-limit SDK (`@vercel/firewall`, `checkRateLimit`) needs a dashboard rule with a rate-limit id, and whether that is the same single rule Hobby allows was **not** confirmed. The in-handler path uses BotID only; the WAF rule is configured in the dashboard.

## D-015 · 2026-11-28 · Accepted · Owner

**Contact sends through Resend's test sender (`onboarding@resend.dev`) to the owner's own address, with the visitor's address in `Reply-To`. No domain is bought or verified for launch.**

- Without a verified domain Resend's test sender may only deliver to the account owner's own address. The only recipient here is the owner, so the restriction costs nothing.
- A verified domain later changes the sender address and nothing else.

Why: the owner has no domain for this project yet and asked not to buy one now. The constraint and the requirement happen to match exactly.

Known limits: the e-mail arrives from `resend.dev`, not from the owner's domain, so it can look like a third-party notification and may be filtered. The owner should allow it once.

## D-016 · 2026-11-28 · Accepted · Owner

**Content starts as samples. Every sample item carries `sample: true` and is shown with a `SAMPLE` tag wherever it appears. A check (`check:content`) fails while any sample remains and runs for a release, not per push. The samples are reworded from the owner's own decisions in the `M2 Next.js` project, so replacing them is an edit, not a rewrite. This supersedes the original spec's profile text (spec §6 phase 1), which stated the owner's identity and experience as fact.**

- The flag is a field of every content schema, not a naming convention (spec 01).
- The tag is visible on `/`, on `/resume`, in the Markdown view, in `/llms.txt` and in the MCP tool output.
- C-5 builds the check; P-7 is the owner's task to replace the content.

Why: the owner's instruction was "come up with something, later we add mine". Flagged samples let the whole system be built, demonstrated and tested now, while making it impossible to launch with invented career claims by accident.

Known limits: the tag is honest but it is also visible, so a preview deployment shown to anyone will say `SAMPLE` across it until P-7 lands. Whether the `M2 Next.js` decisions may be used as the source is **open** (`docs/ARCHITECTURE.md`, section 14, question 2).

## D-017 · 2026-11-28 · Accepted (draft) · Claude

**The repository `shubooff/agent-giorgi` is private until launch. There is no branch protection. Because Actions minutes are metered on a private repository, CI runs only the fast part of the pull request level on each push until the repository is public.**

- There are three check levels, named the same everywhere: **commit level**, **pull request level**, **milestone level**. What CI runs on each push is **the fast part of the pull request level**: `pnpm check` (lint, format check, typecheck, unit tests), `pnpm check:rules` and `pnpm check:secrets`.
- The rest of the pull request level — the browser job, and trace validation — runs once the repository is public (P-9): every pull request push, with a 20-minute timeout. The design checks are not in CI until their duration has been measured; the author runs the touched boards locally (D-022).
- If the minutes run out, the fallback is the local check plus a `/code-review` pass in a separate session. Spec 10 owns the rule.
- Only the owner merges, enforced socially rather than by a branch rule.

Why: GitHub Actions minutes on standard runners are not metered for public repositories and are metered for private ones. Spending the owner's minutes on browser tests for a site with no visitors is the wrong trade; the same checks run locally in seconds.

Known limits: without branch protection nothing technically prevents a push to `main`. Every session is told not to, and the owner reviews every pull request, but the guarantee is a convention. A failing check cannot block a merge either.

## D-018 · 2026-11-28 · Accepted · Orchestrator

**Contact on the live path is draft, then approve. `/api/agent` accepts only `{ prompt }` and streams only `AgentEvent`s; there is no message history, no `useChat`, no `@ai-sdk/react` and no `toolApproval`. The `contact_dispatch` tool never sends: its `execute` validates the model's draft and returns it, and the adapter emits `approval-request` with that draft. Sending is always `POST /api/contact`, called by the browser when a human presses `APPROVE`. This amends D-006 (which left the live path's sender open) and D-007 (which allowed one resume request), and replaces the SDK pause-and-resume design of F-1's first draft.**

- Event order for a contact run, the same for replay and live: `run-start`, `tool-call`, `approval-request`, optional text, `eval-result`, `run-finish`.
- On `run-finish` with a pending approval the agent phase is `AWAITING_APPROVAL` and the stage opens on the contact card. The client then emits `approval-response`, and after the request to `/api/contact` either `tool-result` or `tool-error` for that call, with the duration it measured. Only then is the phase `VERIFIED` or `FAILED`.
- `DENY` emits `approval-response` with `approved: false`; the node becomes `denied` and no request is made.
- Every other event after `run-finish` is ignored by the reducer.
- A `run-start` always starts a new run. There is no resume, so nothing resets a run midway.

Why: the resume design put an unauthenticated message array into `streamText`. It bypassed the 300-character prompt cap, let a client pay nothing for a megabyte of input, and — with a forged assistant message holding an approved `contact_dispatch` call — reached the mail path through `/api/agent`, which has neither BotID nor the one WAF rate-limit rule. Draft-then-approve removes the mechanism instead of patching it: one request per run, and the only endpoint that can send mail is the one the protections were built for, on both paths.

Known limits: the model's draft is a suggestion, and the human can edit it before approving, so what is sent is the form as the human left it and not what the model wrote. The `tool-result` for the contact call therefore arrives after `run-finish`, which makes the contact run the one run whose last event is not `run-finish`. The reducer's table says so explicitly rather than treating it as an anomaly.

## D-019 · 2026-11-28 · Accepted · Orchestrator

**The evaluator's four checks are `schema`, `grounding`, `tool-use` and `completion`, and each one can fail on a real run. This amends D-004, which named `budget` as the fourth and described a `grounding` check that held by construction.**

- `schema`: every tool output and every block is validated at run time, not trusted from its type.
- `grounding`: the system prompt tells the model to cite content ids in its text, for example `[adr-003]`. Every cited id must have been returned by a tool in this run, and when tools returned items the text must cite at least one.
- `tool-use`: the answer followed at least one tool result; otherwise the verdict is `ungrounded`.
- `completion`: the run ended on a normal stop, not on the token limit or the step limit.
- The `eval-fail-run` fixture cites an unknown id, so the failing state is reachable in the interface without a model.

Why: three of the first four checks could not fail. Blocks were built from output already parsed by its own schema; a block's `sourceIds` were by definition the ids the tool returned, so the subset relation was an identity; and the step and token limits were enforced by the SDK and the provider before the check ever ran. An evaluator that always reads `verified` is the invented state badge that rule 3 exists to prevent. Moving `grounding` to the model's prose puts the check on the one part of the answer the model actually authors.

Known limits: `grounding` now judges citations, not meaning. A model that cites a real ADR and then describes it wrongly still passes, and the node's label says it checks citations so it does not claim more. Asking the model to cite ids also constrains the prose slightly.

## D-020 · 2026-11-28 · Accepted · Orchestrator

**The graph fits its container with one `transform: scale(var(--graph-scale))` on the single layer that holds the edge SVG, the nodes and the packets. `--graph-scale` has CSS defaults for a few width steps, so the first paint is right with no JavaScript, and a small client observer refines it after hydration. Separately, approval never changes a size: `layout.ts` always reserves the approve/deny panel's height under the contact node, and the panel fades into space that is already there.**

- One transform means type, hairlines, radii and `offset-path` geometry all scale together.
- `offset-path: path()` takes its lengths in pixels and cannot be built from a `var()`, so the packet's path is the layout's own `d` string in design units, inside the scaled layer. The packet layer is not inside a node's element, which would otherwise be its containing block.
- The stage shift composes with the fit on the same wrapper.
- The reserved height is a size token (`contact-panel-h`), and the boards show that space empty in the idle states.

Why: scaling only `left`, `top`, `width` and `height` through a custom unit left font size, padding and border width at design size, so every node overflowed its own box below the design width — and the design width is wider than the graph's column ever is. The packet was worse: the SVG scaled by its `viewBox` while the packet's path did not, so the two diverged at every width. Reserving the approval panel's space removes a layout shift from the one moment a visitor is being asked to decide something.

Known limits: a `transform` scale makes the rendered text smaller rather than re-laying it out, so there is a width below which the graph is legible only as a diagram; the mobile timeline is the answer below 768px. The CSS width steps are an approximation until the observer runs.

## D-021 · 2026-11-28 · Accepted · Orchestrator

**There are exactly two test-only routes, owned by spec 03 and present only when `NEXT_PUBLIC_E2E` is `1`: `/?fixture=<name>&pause=<index|last>` and `/e2e/states`. They never exist on a production or preview deployment, so no check at any level may rely on them being there. Fixture states are checked against a local production build (`next build && next start` with the flag set).**

- `/?fixture=…&pause=…` replays a named fixture and stops at an event index, or at `last`. It is how the D-boards, the M-boards and the accessibility run over run states are reached.
- `/e2e/states` renders every node, block, top strip and dock state on one page. It is the source for the component sheets N1 to N3; those states are not reached by a `pause` value.
- Rule 19 asserts both are absent from a build made without the flag.

Why: two specs had each invented a nameless test-only page, and a third assumed every board state could be reached by pausing a replay, which is not true for a component sheet that shows all states at once. Naming both routes in one place, with one owner, stops the three from drifting. Keeping them out of preview deployments matters because a preview URL is public: a page that renders every state is a page that renders unfinished states.

Known limits: a local production build is not the deployed artefact, so a difference between the two would not be caught by these checks. The deployed artefact is checked by the ordinary tests, which use no test-only route.

## D-022 · 2026-11-28 · Accepted · Orchestrator

**Design checks run at the pull request level, for the boards the pull request touches, and the author's own report is not evidence. The author runs `pnpm test:design --board <id>` for each touched board and says so in the description; the reviewing session re-runs those boards whenever a pull request moves a region's status to `enforced`. Once the repository is public, CI runs the touched boards on each push. The whole suite runs at the milestone level.**

- The board id is the manifest's id, so "which boards did this touch" is answerable from the diff.
- A region's status becoming `enforced` is the moment a claim is made, which is the moment it is independently checked.
- The suite is not added to CI until its duration has been measured.

Why: a design check is cheap to run and easy to claim. Having the author run it keeps the loop fast; having the reviewer re-run it at the moment a region is declared finished is the one place the cost of a second run buys something. Running the whole suite on every push would spend metered minutes on boards nothing touched.

Known limits: a pull request that changes a shared token can affect a board it does not obviously touch, and neither the author nor the reviewer will run that board. The milestone pass is what catches it.

## D-023 · 2026-11-28 · Accepted · Owner

**The repository `shubooff/agent-giorgi` is public from 2026-11-28, and GitHub Actions is the gate for every pull request. Supersedes D-017.**

- The owner's words: "you can make it public and use github actions for all ci".
- CI runs the whole pull request level on every push: `static`, `test`, and `browser` once the application exists. Local runs are for speed, not a substitute.
- Before publishing, every commit's author address was rewritten to the owner's GitHub noreply address, at the owner's choice, and the branches were force-pushed. Every branch's files were checked for secrets, local paths and private hostnames, and none were found.
- The three check levels and their names are unchanged. Roadmap task P-9 no longer includes making the repository public.

Why: Actions minutes on standard runners are not metered for public repositories, and the owner's private-repository minutes were exhausted, so no job could start. A public repository also allows a ruleset on `main` (D-024).

Known limits: the old commits remain reachable by their id on GitHub for some time through each pull request's force-push entry, until GitHub collects them. The design documents, review comments and unfinished specs are public from the first day. Three vendored skills state no licence (`.claude/skills/SOURCES.md`); they are kept, as Vercel's installer exists to copy them into projects.

## D-024 · 2026-11-28 · Accepted · Owner

**A ruleset protects `main`, and GitHub Copilot reviews every pull request alongside the Claude review.**

- The owner's words: "add branch protection after ci pr is merged, also copilot auto review alongside with claude".
- The ruleset: a pull request is required, with zero required approvals; the checks `static` and `test` are required; force pushes and deletion are blocked; a Copilot review is requested automatically when a pull request opens. Spec 10 section 9 has the detail.
- Both reviewers comment only. Every finding from either is fixed, answered or deferred by the authoring session. Only the owner merges.

Why: two reviewers on different models catch different things, and Copilot's review costs no Actions minutes. Zero approvals, because every pull request is opened under the owner's account and an author cannot approve their own.

Known limits: the owner's Copilot plan has not been confirmed to include automatic review; if no review appears, that is the first thing to check. With zero required approvals, a review is not technically required to merge: that remains a rule the owner keeps.

## D-025 · 2026-11-28 · Accepted · Owner

**Tasks are grouped into batches. A task's pull request merges into a batch branch once CI is green, without a review; each batch is reviewed once, as one pull request into `main`. Amends D-022: the reviewer re-runs the touched design boards at the batch review.**

- The owner's words: "do multiple prs and then review once to work fast and cost less", then "Yes, batch reviews".
- One issue is still one branch and one pull request, so the tracker stays exact. CI runs on every one.
- A batch is one dependency group, usually three to five tasks, and is cut when its diff passes about 1,500 changed lines.
- Reviewed alone, as a batch of one: anything touching `/api/agent`, `/api/contact` or `.github/`.
- A task's pull request says `Refs #<n>`; only the batch's says `Closes #<n>`, because GitHub ignores closing keywords outside the default branch. No task pull request may be open against a batch when it merges.
- The authoring session merges its own task into the batch, locally with `--no-ff`. Only the owner merges into `main`. Spec 10 section 1 has the procedure.

Why: reviews cost plan usage and waiting time, and most tasks in a dependency group are easier to judge together than one at a time. `main` is still never changed without a review.

Known limits: a problem is found after later tasks in the batch have built on it. A reviewer reads a large diff less carefully than a small one. An issue stays open until its batch reaches `main`, so "In review" can last days.

## D-026 · 2026-11-28 · Accepted · Owner

**A larger world with a camera that follows the request, an explorable graph, three more blocks, an opening sequence, a command palette and a reading view. The graph becomes a world of twenty-eight nodes in seven zones, and one camera — a translate and a scale on the single layer D-020 already defined — keeps whatever the request is touching on screen. This amends D-012 (pan and zoom now exist; it is still our own HTML and SVG view and still no graph library), D-020 (that single scaled layer is now the camera's layer, and the stage's "graph shift" is a camera move rather than a transform of its own) and D-010 (the camera is a second exception, after the stage spring, to "all choreography is CSS or the Web Animations API"). It supersedes spec 02's nine-node radial layout.**

The owner's words, after seeing the first design: **"more complex in general, and canvas style where the view follows the request from the agent to nodes and back"**; then, after trying the prototypes of the result: **"camera jumps right and left, should be smoother"**, and **"the camera moves left and right and also crazy fast and it's kinda hard to follow"**.

**The owner asked for a view that follows the request, three versions were built, each was found hard to follow, and the thing that follows the request now is the run itself** — the packet travelling the edge, the dimming of everything untouched, the chips and the checks lighting in the order the events named them. The camera stopped following and the world shrank until it did not have to.

Six things, settled by the owner's choice of four additions and by the orchestrator's rulings on the prototype:

1. **The world.** Twenty-eight nodes: the agent with a three-step rail, three memory clusters and the ten item chips derived from the content registry, four tools with an IN/OUT strip, the evaluator with the four check nodes derived from its own check list, the output node, the content registry and three protocol nodes. Seven zones, each computed from the nodes in it. **The coordinates live in `layout.ts` and nowhere else** — not in the spec: the world is laid out to satisfy the camera's constraint (a whole featured run in view at zoom 0.8 on 1440 × 900) and the type's (no text under about 9 px), and spec 11 section 2.2 fixes those constraints instead of numbers that the layout will keep adjusting.
2. **The camera, which does not follow anything.** The owner asked for a view that follows the request from the agent to the nodes and back. Three versions of that were built — a frame that shuttled out and back, an expanding frame, then an agent-anchored zoom — and each was harder to follow than the last: "camera jumps right and left", then "the camera moves left and right and also crazy fast and it's kinda hard to follow". **So what follows the request is the run itself**: the packet travelling the edge, the dimming of everything untouched, the chips and the checks lighting in the order the events named them. The camera only has to keep those on screen, and the world is laid out small enough — 1600 × 1050 design units — that it already does. Concretely: the agent's centre is **pinned** to the centre of the free canvas area; every automatic target is derived from one number, the zoom, so nothing slides; **there is no automatic camera move during a run at all**; the one automatic move is the stage opening, where the pin and the zoom retarget together (0.834 → 0.766 at 1440 × 900) on a soft critically damped spring settling in about 1.65 s, reversed on close. There is **no mode toggle**. The visitor keeps manual pan and zoom, double-click to frame, RECENTER and the minimap. Under reduced motion the stage shift is instant. Phones: no camera, the timeline.
3. **A pacer** between the event source and the reducer releases each event no sooner than the previous event's choreography has finished, so a featured run reads as one gesture over roughly eight to twelve seconds. It changes when things are shown, never what is shown.
4. **An explorable graph.** Every node is a control: click or Enter inspects it on the stage, which is the same drawer in inspect mode; double-click frames it. A hover shows a one-line peek, after a delay, that is never the only way to learn something.
5. **Three more blocks** — a sequence diagram and a code comparison from an ADR's own fields, and the run waterfall from the run's own event offsets — **an opening sequence** once per tab, **a command palette** on `⌘K` (which replaces "`⌘K` focuses the dock" and contains the prompt input's action), and **a reading view** for one decision at length.
6. **`overflow: clip`, never `hidden`,** on the shell and the canvas: a panel parked off-screen by a transform otherwise makes the shell scrollable when focus moves into it.

Spec 11 is the whole design. Specs 02, 03, 07, 08 and 09 are amended in the same pull request, and what version 1 said that is now false was removed rather than left beside it.

Why: the first design was honest and dense and read, in the owner's words, as not complex enough — a nine-node diagram that said what the system is but not what it does. A larger world turns the same graph into a narration: the visitor watches the agent reach for a cluster, sees exactly which items it found, and ends on the answer. The additions are all of the same kind — they show more of what is already true rather than claiming anything new, which is why none of them weakens rule 3.

And why the camera ended up nearly still: because each attempt to make the view do the narrating made it worse. A frame that shuttled out and back jumped; an expanding frame that rode the packet was fast and hard to follow. What narrates a run is the run — the packet on the edge, the dimming, the chips lighting in the order the result named them. The camera's only job is to make sure those things are on screen, and the cheapest way to do that is to lay the world out so they already are. Three verdicts from the owner to arrive at "move less", which in hindsight is the same answer as every other part of this project: show the thing, do not point at it.

Known limits:

- **Build time against a two-day target.** This is six new surfaces and four new node kinds in the middle of a build the owner wants finished in two days. The six roadmap tasks it adds (G-11 to G-14, R-7, R-8) are the mitigation and the admission: each is separately shippable, and the site is complete and honest without any of them. The world, the inspector and the three blocks are static and cheap; the camera, the pacer and the opening sequence are the expensive ones and are the first to be cut if the days run out.
- **Motion sickness, which three attempts at a following camera walked straight into.** The answer in the end was to remove the mechanism: the camera makes **one** automatic move in a session, when the stage opens, on a spring soft enough to take 1.65 s. Nothing moves it during a run. That also removes the thing each rejected version had in common, and it is why the check for it (spec 09, check 4) is one assertion — every sample of a run byte-equal — rather than a list of bounds on a movement. Whether even the stage shift reads well is still a human judgement for the milestone pass: three versions of this looked fine as a specification and wrong on screen.
- **The world had to shrink to make that possible, and it is now a constraint rather than a canvas.** 1600 × 1050 design units, with the idle zoom at 0.834 on 1440 × 900 and the 11 px telemetry line rendering at 9.18 px. There is no room left: one more column of nodes, or one taller node, and either the text drops below 9 px or the camera has to start moving again. Spec 11 §2.2 writes that down as a constraint with a test, because the next person to add a node needs to know what they are spending.
- **A bigger DOM.** Twenty-eight nodes and twenty-nine edges instead of nine and eight, all in the first HTML, plus a minimap that mirrors every node. That is roughly three times the server-rendered graph, against a page whose point is that the graph is complete before any JavaScript runs. It is still static markup with no client cost per node, but P-5's byte and LCP budgets are now set against this page and not the old one, and the camera adds one `requestAnimationFrame` loop that runs only while a move is in flight.
- **Two exceptions to D-010 instead of one.** The stage spring was the exception; the camera is the second. Both are sprung, both are therefore unreadable as a duration and an easing, and both are verified by end state and settle time instead. A third would mean the rule has stopped describing the project.

## D-027 · 2026-12-01 · Accepted · Owner

**The product is rebuilt on the agent-v18 layout (`docs/design/concepts/agent-v18.html`). The page is the agent's anatomy: context cards on the left, the ask box, the input gate, the agent loop (Plan, Call, Read, Answer) and the run timeline in the centre, the tool cards on the right, and a full-width drawer with Answer, Trace, MCP and Colophon tabs. There is no graph, no world, no camera, no stage and no layout module. This supersedes D-002, D-012, D-020 and D-026 and amends D-001 (the reducer holds run state, not graph state), D-003 (blocks become the answer's cards, still built from tool results) and D-010 (the camera exception is gone; packets along the wires are still the Web Animations API).**

- The owner, after ten design versions: the layout and the concept are settled; the content is placeholder.
- What carries over is the backend and the discipline: one event union, a pure reducer, replay and live emitting the same events, the evaluator, draft-then-approve contact behind one dispatch function, the content registry and the third-person rule.
- Breakpoints: desktop from 1024 px, tablet 768 to 1023 px, phone below 768 px, where the drawer is a full-width sheet. Layout is CSS; no JavaScript decides it.
- `/` renders on the server from the config and the content and is complete without JavaScript. Client code runs and animates the run.

Why: the graph versions were hard to follow ("crazy fast and it's kinda hard to follow"), and the flat layout shows what an agent actually does — context in, a gate, a loop of tool calls, an answer — in the order it happens, with nothing to navigate.

Known limits: the wires between cards are measured from the rendered boxes on the client, so they appear after hydration and are decoration (`aria-hidden`); the run timeline and the trace carry the same information as text.

## D-028 · 2026-12-01 · Accepted (draft) · Claude

**The `AgentEvent` union gains `gate-result`, `context-ready`, `step-start` and `step-finish`. The four tool events name the `tool` instead of a graph `nodeSlug`, and `tool-error` carries `durationMs`. The loop phase, every card's status, the counters and the timeline's lanes are derived from the events by pure functions; none is stored or timed. Amends D-001.**

- Plan runs from `step-start` of step 1 to its first `tool-call`; Call from a `tool-call` to its result; Read from a `step-finish` whose reason is tool calls to the next `step-start`; Answer is the last step until `run-finish`.
- The timeline is `lanes(events)` over the recorded `atMs`. Its axis is measured run time, never playback time, so a paced replay or reduced motion does not change a number on it.
- On the live path the new events come from AI SDK 7 stream parts: `start-step` and `finish-step` (which carries the step's `usage`), read from Context7 for `ai@7.0.0` on 2026-12-01.
- A "thinking" line shows only text the model wrote in that step; the design's canned phrases are not used.

Why: the design shows a gate, a context lane and four loop phases, and rule 3 allows them only if an event says so. The prototype set them from timers.

Known limits: a model that writes no text before its first call has an empty Plan line, which is shown as empty rather than filled.

## D-029 · 2026-12-01 · Accepted · Owner

**The agent's tools are `get_about`, `get_skills`, `get_projects`, `get_roles`, `get_lab` and `draft_contact`, over five content kinds: about, skill, project, role and lab. `get_lab` is not in launch scope; its card shows "later" until it is built. There is no GitHub tool. MCP exposes the read tools that exist and never `draft_contact`. Amends D-003 (the blocks are the answer's cards), D-006 and D-018 (`contact_dispatch` is renamed `draft_contact`; it still only drafts, and `/api/contact` is still the one sender).**

- The owner: `get_lab` is not needed for launch.
- Each tool is a pure function over the content registry with Zod input and output; each output maps to an answer card through one registry, and every card carries the ids of the items it shows.

Why: the tool cards are the design's right-hand column, and the model can only be grounded in what its tools return.

Known limits: the old `inspect_github` tool and its token are dropped; a lab tool that reads GitHub can bring them back later as a decision of its own.

## D-030 · 2026-12-01 · Accepted · Owner

**The input gate is a deterministic server function with four checks, each able to fail: `length` (1 to 300 characters), `injection` (a fixed list of known prompt-injection phrases), `on-topic` (a keyword list about the owner's work) and `personal-data` (patterns for e-mail addresses, phone numbers and card-like numbers). Its result is the `gate-result` event. A failed gate ends the run before any model call. The card's labels say what each check does, so they claim no more.**

- The owner chose real simple checks over renaming or removing the card.
- A replay shows the gate result recorded with that run.
- An MCP run has no gate card step and no model phases: it is one tool call, shown as Call only.

Why: the prototype ticked three checks on a timer, which is exactly the invented state rule 3 forbids.

Known limits: pattern lists catch the obvious and miss the clever. The gate is a filter and a display of what was checked, not a security control; the step and token limits and the server's own validation are the protection.

## D-031 · 2026-12-01 · Accepted · Owner

**While live mode is off, the ask box accepts slash commands only (`/whoami`, `/stack`, `/rules`, `/replay`, `/help`) and says that live questions are off. The suggestion chips play recorded runs, labelled `REPLAY`. A free question is never answered from a "closest" recorded run. Amends D-013, which left the ask box's behaviour at launch open.**

- The owner: "if its off then it should be disabled input"; then, offered the choice, that it takes only slash commands.
- Slash commands need no model: `/whoami` plays the recorded about run, `/stack` and `/rules` open the Colophon tab, `/replay` replays the boot sequence, `/help` lists the commands.

Why: answering a typed question with a different recorded question would show the visitor's words over a run that never saw them.

Known limits: until live prompts open (milestone Y), a visitor cannot ask their own question.

## D-032 · 2026-12-01 · Accepted (draft) · Claude

**The test-only state route is `/?state=<name>&pause=<index|last>` for the design's eight states — `boot`, `idle`, `welcome`, `running`, `answer`, `trace`, `mcp`, `colophon` — and exists only in builds with `NEXT_PUBLIC_E2E=1`. A state is a preset: a fixture trace, a pause index and the drawer's tab. The design boards are those eight states at 1440, 820 and 390 px wide. `/e2e/states` (every component state on one page) is kept for component sheets. Amends D-021 (named states replace `?fixture=`) and D-022 (the boards are the new twenty-four).**

Why: the prototype already opens into these states by `#state=`, and the canvas boards were captured from them, so the names are shared between design and code.

Known limits: a local production build with the flag is not the deployed artefact, as D-021 said.

## D-033 · 2026-12-01 · Accepted · Owner

**The restart happens in this repository, and only what the new plan uses is kept. Superseded documents are removed from the tree rather than kept beside the new ones. Old issues and pull requests are closed with a comment and the `superseded` label. Code the new plan ports is kept under archive tags (`archive/batch-m1`, `archive/a-agent-runtime`, `archive/r-2-artifact-stage`, `archive/r-3-content-blocks`, `archive/r-4-contact-card-and-approval`); every other old branch is deleted. Port tasks copy a module from a tag, adapt it and bring its tests; `batch/m1` is never merged. New roadmap task IDs use letters the old roadmap never used (B, U, S, W, Y), because the sync tool matches issues by ID in any state.**

- The owner: "same repo but history is not needed. only save whats necessary for new plan too".
- Removed from the tree: the graph specs (02, 11), `docs/research/`, the design brief, the design versions before v18, and the session logs of the graph build. Git keeps them.
- Kept in place: CI, the ruleset on `main`, the review secret and the Vercel project, none of which depends on the design.

Why: a new repository would have cost a new ruleset, secret and Vercel link for no gain, and merging `batch/m1` would have brought about five thousand lines of graph code and an unfinished review into `main`.

Known limits: issue numbers continue from the old plan, so the first new issue is not #1.

## D-034 · 2026-12-01 · Accepted · Owner

**Batches stay (D-025) with three changes. A batch is three to five tasks and is opened as a draft pull request into `main` when its branch is created, so it has CI from the first push, and it reaches `main` within a day or two of its last task. A task depends only on what is already in its batch branch: no task pull request is stacked on another. Only `.github/` changes skip the batch; `/api/agent` and `/api/contact` form a batch of their own, reviewed with `/code-review high` and `/security-review`. Amends D-025.**

- The owner chose groups of three to five over one pull request per task.
- Per pull request: CI (`static`, `test`) and the touched boards. Per batch: one review. Per milestone: the deep pass.

Why: at the pause, `batch/m1` was three days old and unreviewed, three stacked pull requests conflicted and so had no CI, and the runtime's "alone into `main`" exception had to stack on the unmerged batch until it contained all of it.

Known limits: a short batch means more owner merges than one long one.

## D-035 · 2026-12-01 · Accepted (draft) · Claude

**The version tag in the top bar and the Colophon is the latest git tag (`git describe --tags --abbrev=0`), written at build time into a generated module that components import. Without a tag it reads `untagged`. It links to that tag's release page.**

Why: the design shows `v1` from a constant, which is an invented value. `process.env` stays in `src/env.ts` (rule 10), so the build writes a module rather than components reading the environment.

Known limits: Vercel's build clones shallowly; the build script fetches tags when none are present, and says `untagged` if that fails.

## D-036 · 2026-12-01 · Accepted · Owner

**Copilot also reviews every task pull request into a batch branch, once, when it opens: not on each push, not on drafts. A second ruleset, "batch branches: Copilot review" (id 28507936), targets `refs/heads/batch/**` with only the `copilot_code_review` rule. Claude still reviews once per batch; the batch pull request into `main` is still reviewed by both. Amends D-024 (where Copilot reviews) and D-034 (task pull requests had CI only).**

- The owner asked for it (2026-12-01: "Since this is open source in github, cant we use copilot auto review to all prs too?") and chose once per pull request over every push.
- The ruleset holds no other rule, so it blocks nothing: a task pull request still merges into its batch on CI alone (spec 10 §1.1).
- A finding on a task pull request is handled like a batch finding (spec 10 §5.4) before the task merges, or deferred with a reply.

Why: a problem is caught before later tasks in the batch build on it, at no Actions cost.

Known limits: each automatic review uses premium requests from the pull request author's Copilot quota, which is the owner's for every pull request here. **Not working yet:** #140, the first task pull request opened after the ruleset (19:42 UTC, ruleset 19:36 UTC), got no Copilot review, neither automatically nor when requested by hand with `gh pr edit --add-reviewer @copilot`. Copilot has reviewed no pull request in this repository, those into `main` included (#93 to #140). The owner's Copilot plan, and whether it includes code review, is the first thing to check (spec 10 §9, step 4). Until it works, a task merges on CI alone, as before.

## D-037 · 2026-12-01 · Accepted · Claude (delegated by the owner)

**The four questions B-6 left for the owner are settled in favour of the v19 boards as pinned, so the design and the specs agree and nothing is re-pinned:**

1. **On a phone the top bar wraps to two rows** so the REPLAY badge fits; the run state and the badge sit on the second row. Rule 4 wants the badge at every width, and a second row keeps it legible where shrinking it would not.
2. **The four large shadows stay**, as tokens. They are elevation for the drawer and the overlays, not glow; rule 7 forbids glow blurs and gradients, not shadows.
3. **Errors and refusals keep `signal-hitl`** (coral), the colour of the contact approval. No `signal-error`. The words and the icon (a hand for approval, a triangle for a refusal or an error) tell them apart, and one fewer signal colour keeps signal colour rare (rule 7).
4. **`boot@390` is the 390 × 844 viewport**, not the whole scroll, because the boot overlay covers exactly the viewport; the other phone boards are the whole scroll.

- The owner, asked these four questions, said (2026-12-01): "u can decide by default best what suits but design should be in sync with decision". The owner had the v19 boards canvas open at the time.
- A later change to any of the four changes the design system or canvas, re-pins it (`pnpm design:source --record`) and amends this entry, in one pull request.

Why: each choice is what the pinned boards already show and what spec 02, 07 and 08 already say, so keeping them needs no new design work and leaves no board and spec in disagreement.

## D-038 · 2026-12-03 · Accepted · Owner

**The orchestrating session may merge a batch pull request into `main` itself, when every condition below holds. The same holds for a `.github/` task, whose reviewer is always a separate session (spec 10 §6). Amends D-024 and D-034 ("only the owner merges into `main`"); D-025's batch flow is otherwise unchanged.**

The conditions, all of them:

1. CI on the batch head is green: `static`, `test`, `browser` and the Vercel deployment.
2. A review ran on the batch (spec 10 §5: the workflow, or the fallback when the workflow did not run), and every finding is fixed by a commit pushed to the batch branch or answered with a reply that gives the reason. Every reply names the commit.
3. CI is green again on the head that contains the fixes.
4. `gh pr list --base batch/<name> --state open` is empty.
5. The batch description's five headings are filled in honestly, with one `Closes #<n>` per merged task.

How: `gh pr merge <n> --merge` (a merge commit, never squash or rebase). Then the batch branch and its merged task branches are deleted, each only after `git merge-base --is-ancestor <branch> origin/main` confirms it is in `main`.

- The owner's words (2026-12-03): "I now let you merge a batch pull request into main yourself."
- The owner still merges anything outside these conditions, and still owns the ruleset, the secrets, the Vercel settings and the milestone tags.

Why: the owner was the only step between a reviewed, green batch and `main`, so every batch waited on a person who would merge it anyway.

Known limits: the session that merges also orchestrated the batch, so the review by a session that wrote none of it is the only independent check before `main`. The ruleset (zero approvals, `static` and `test` required) does not enforce conditions 2 to 5; this entry does.

## D-039 · 2026-12-03 · Accepted · Claude (delegated by the owner)

**Two of spec 02 §7's loop and card rules follow the live state rather than what a run reached earlier. Amends spec 02 §7.1 as U-3 wrote it and the order of spec 02 §7.4 (both within D-028).**

1. **Answer is reached only by a step that finished for a reason other than `tool-calls`.** U-3 counted Answer as reached as soon as a step after the first started, so on the main run the loop showed Answer `done` while step 2 was still calling tools and nothing had been answered. A later step with no call is still Answer `active` while it is open (spec 02 §7.1, rule 7); if it then calls a tool, Answer is `idle` again.

- The pinned v19 `running` boards (1440, 820 and 390) show step 1 only: Plan `done`, Call `active`, Read and Answer with no status. No board shows a second step, so none contradicts either reading. v18's `step()` (`docs/design/concepts/agent-v18.html`) leaves Answer idle through every calling round, and spec 07 §4.2 and D-028 say Answer runs "from the last step to `run-finish`": a step that calls a tool is not the last step.
- Found by the independent review of batch b-5 (pull request #146, finding 3). The owner's standing rule (D-037) is to decide by default and keep design and spec in sync; this entry keeps them in sync without re-pinning anything.

2. **A tool card with a call open during the run is `active`, ahead of an earlier error on the same tool.** Spec 02 §7.4 put any errored call ahead of an open one, so when the model retried a tool after an error the card showed `error` while the retry was running. The rule now reads: awaiting, sending, then a call open while the run is `running`, then error (which still covers a call left open by `run-finish`), denied, done.

- No pinned board shows a tool in `error`, and none shows a retry, so the boards do not decide it. Rule 7 does: signal colours mark live states, and a call in flight is the live state of that card. Found by the same review (finding 4).

Why: rule 3. A loop step marked `done` says the agent did it, and on that state no answer existed. A card that says `error` while its tool is running hides the live call.

Known limits: once a retry succeeds, the card shows the earlier `error` again, because §7.4 still ranks an error above `done`; that order is unchanged here. Read stays `done` while a later step calls tools, because a step did finish on tool calls. v18's positional loop clears it; nothing pinned shows that moment, so the spec's "reached earlier" reading stands for Read.

## D-040 · 2026-12-03 · Accepted · Claude (delegated by the owner)

**Where U-2's board and the idle and welcome boards disagree, the app's version stands and the boards are not re-pinned. The two waivers U-2 added to `design/manifest.ts` are approved under this entry; spec 02 §13 items 25 to 27 and spec 07 §3.5 record the rest.**

1. **The Tool list context card reads `5 tools · JSON schemas`, not the boards' `6 tools`.** The model is given five tools while `get_lab` is `later` (D-029), and the card shows the config's count (rule 3). Waived on `card-line of data-context="tools"`, property `text`. When `get_lab` is built the count becomes 6 and the waiver is removed.
2. **The ask input uses the pinned `type-input` style, 17/24,** not the 22 px line height the board's input inherits. The input's 60 px height fixes its box, so nothing moves. Waived on the ask textbox, property `lineHeight`.
3. **One placeholder at every width,** the config's long one. The phone board's shorter text would need the ask box's client code (spec 03 §3) to swap it; nothing asks for that.
4. **The `get_lab` tool card's caption reads `after launch`,** the boards' words, while the config status stays `later` (D-029).
5. **The idle think line shows the config's sentence, `Waiting for a question.`,** as the boards do. Spec 07 §3.5's "never a canned phrase" applies to a running step, whose think line comes from the answer accumulator; at idle no step exists, so the config's sentence is not invented telemetry.

- The owner's standing rule (D-037; the orchestration brief of 2026-12-03): "When a board and a spec disagree, decide yourself by default", keep design and spec in sync, and record the choice as a decision.

Why: each choice keeps rule 3 (nothing invented on screen) or the static page (rule 9), and none needs a design change.

Known limits: the waivers stay until `pnpm test:design`, which has no task yet (#151), can check that each still matches an element.

## D-041 · 2026-12-03 · Accepted · Claude (delegated by the owner)

**Three fixes from the independent review of batch b-6 (pull request #149) that change what a spec said. Amends spec 03 §5.1 and spec 07 §5 (item 1), spec 02 §3.1 and §3.2 (item 2), spec 03 §3 (item 3), spec 02 §1 and spec 08 §4.3 (item 4).**

1. **Closed on desktop and tablet, the drawer's panels are `visibility: hidden`**, not only translated out of view. The welcome pane's start chips were in the tab order under the closed bar, and focusing one made the browser scroll the board, which never scrolls (spec 02 §3.1). `DrawerTabs` (U-7) shows the panels while the drawer is open; the `<noscript>` style shows them without JavaScript; the phone's drawer is always open and its panels are never hidden. "Nothing is made inert" (spec 03 §5.1, spec 07 §5) still holds for everything outside the drawer: hiding the drawer's own closed panels traps nothing.

- Found by the review's finding 1: at 1440 × 900, the eighteenth `Tab` focused the chip "Is he a fit for a tech lead role?" and scrolled the board by 49 px.

Why: a control the visitor cannot see must not take focus (WCAG 2.4.7), and the board must not move under a closed drawer.

Known limits: U-7 has to keep the panels visible until the closing `transform` ends, or they vanish before the drawer slides down.

2. **A tablet (768 to 1023 px) shorter than the board's content scrolls the page.** The board is at least the viewport less the top bar and grows to its content; `body` no longer hides overflow below 1024 px; the drawer is fixed to the viewport's bottom, so its bar stays in view, and the board's bottom padding still reserves the bar, so the last context card scrolls clear of it. Spec 02 §3.1's "the board does not scroll" now holds at desktop widths only, as it already did in fact; at a tablet width it never held below about 980 px of height.

- Found by the review's finding 2: at 820 wide the stack ends near y = 929 whatever the height, and at 900 × 700 the card "Limits" sat at y = 883 under a drawer at 648, with neither `window` nor the board able to scroll. Measured after the change on a local production build: at 820 × 700 and 900 × 700 the page scrolls 297 px and the last card ends at 630, 18 px above the drawer's bar at 648; at 820 × 1180 and 768 × 1024 nothing scrolls and the drawer's box is the one it had before.
- Compacting further could not make it fit: ask, gate, agent, the 132 px minimum timeline and the context grid alone are taller than a 700 px tablet's board.

Why: spec 02 §3 promises every card at every width, and a card the visitor cannot reach is not on the page. The 820 × 1180 boards are unchanged, because the board still fits there.

Known limits: on a short tablet the context cards pass under the fixed bar while the page scrolls, as content passes under any fixed footer.

3. **The server-rendered ask form submits nowhere.** It was `action="/resume" method="get"`, so `Enter` left the page for `/resume?`, a 404 until W-3, and the input had no `name`, so the question was lost either way. The form is now `method="dialog"` with no `action`: the HTML standard ends a dialog-method submission without a request when the form has no `<dialog>` ancestor. The no-JavaScript link to `/resume` that spec 02 §4.3 asks for stays; `AskBox` handles submission once it exists (spec 03 §3.2).

- Found by the review's finding 3. Dropping `action` alone would have reloaded `/?`, still losing the text; cancelling the submit needs a client island, and `AskBox` is not built yet.

Why: D-031. With live questions off a typed question runs nothing, and the page must not leave the visitor on a 404 or throw away what they typed.

Known limits: proven in Chromium only (`tests/e2e/ask.spec.ts`, JavaScript on and off); Safari and Firefox implement the same step of the standard but were not run.

4. **The page has one `<h1>` and the board's column heads are headings.** The `<h1>` is `config.identity.name`, visually hidden because no board draws one. The context and tool columns' heads and the timeline's title are `<h2>` elements styled exactly as before. The v19 boards draw all three as plain text (`<span>`, `<b>`), so spec 08 §4.3's "a role mismatch is a design fix" gets one exception: each of these headings matches the board's text of the same name, and the boards are not re-pinned.

- Found by the review's finding 10: heading navigation found nothing on the board, only the welcome pane's headings inside the closed drawer.

Why: screen reader users navigate by headings, and the boards' styles stay exactly as drawn, so nothing visible changes.

Known limits: the design suite (#151) has to implement the exception when it is built.

## D-042 · 2026-12-03 · Accepted · Claude (delegated by the owner)

**How U-5's islands write their regions, and where the running, answer, trace and MCP boards and the specs disagree. Amends spec 02 §4.2 (item 1), §7.2 (item 2), §7.4 (item 3), §7.5 (item 4); spec 07 §3.4 (item 6), §3.5 (items 2 and 5), §4.1 (item 7); spec 09 §7.3 (item 7).**

1. **An island renders its own element; it does not reach one through a ref.** `GateState`, `LoopState`, `ContextCardState` and `ToolCardState` render the card's whole markup from one view component each (`src/components/board/card-views.tsx`, no hooks, no directive), as `RunAttributes` does. The server renders the island with the store's idle state, so the HTML without JavaScript is the same idle page. `/e2e/states` renders the same view components from the selectors, so a status cannot look one way on the sheet and another on the board. Spec 02 §4.2's "from its own ref" said how to write without a document query; rendering the element keeps that rule with less code.
2. **During a run the think line is empty until the answer accumulator exists** (spec 02 §9.3, `src/lib/run/answer.ts`, built with the Answer tab by U-7). `LoopState` shows the config's idle sentence before a run (D-040, item 5) and nothing after; it never writes a phrase of its own (rule 3). The caret shows only beside text, so it waits for the accumulator too. The running agent card therefore stays `expected-fail` on U-7.
3. **`toolCard` gives `sending` and `denied` a line**, the words `sending` and `denied`, which take the caption's place as spec 07 §3.7 already drew them. Spec 02 §7.4 said `line` is `null` except for `error`. The caption stays in the button's accessible name.
4. **Two context lines take the boards' words.** The profile card groups its digits (`cache hit · 7,130 tokens`, en-US, so the server and every browser agree), and the tools card reads `<n> tools · JSON schemas` after `context-ready`, as at rest (D-040, item 1). Both are the event's numbers, formatted.
5. **The agent card's border follows `data-run`**: the agent accent at 60 % while `running`, at 30 % over `border-subtle` when `finished`, `border-subtle` otherwise (the boards draw it so; awaiting approval keeps the plain border, as the v19 board does). Spec 07 §3.5 named only the core and the caret.
6. **The failing gate check's box is filled `signal-hitl` without a ✗**, as the boards draw it; its name turns `text-primary` and the verdict carries the triangle icon (spec 07 §3.13). A 6 px box has no room for a legible ✗.
7. **A quiet card stays quiet after `run-finish` and `run-error`.** Spec 02 §7.4 (rule 7: no call, `quiet` while the run is running, awaiting approval or finished) and the answer, trace and MCP boards keep the tools the run never called at `opacity-quiet`; spec 07 §4.1's rows `run-finish` 1c and `run-error` 1b said they return. The rows, and spec 09 §7.3's `run-finish` row, now say quiet cards stay. Over the drawer's dim the boards also show them at 50 %; that dim is U-7's.
8. **The gate's scan line runs once when `data-s` becomes `pass` or `refuse`**, a CSS animation on the gate's `::after` over `gate-scan` and `packet`. v19 adds a `data-scan` attribute for the length of the scan and removes it; a CSS animation that runs once needs no attribute and no timer, and reduced motion removes it with the rest.

- The owner's standing rule (D-037; the orchestration brief of 2026-12-03): "When a board and a spec disagree, decide yourself by default", keep design and spec in sync, and record the choice as a decision.
- Compared by hand against a local production build (`NEXT_PUBLIC_E2E=1`), region by region with computed styles, at 1440 and 820 on the running, answer (`Main.dc.html` at 1440), trace and MCP boards and at 390 on the same states; the session log of 2026-12-03 lists every region.

Why: each item keeps rule 3 (every word comes from an event or the config) and the boards as pinned, so nothing is re-pinned.

Known limits: the approval's hand icon (spec 07 §3.13) is not drawn yet; the draft card and the contact run are U-13's. The delays that tie a card's change to a ticket's arrival (`after-ticket-call`, `after-gate-scan`) wait for the tickets (U-10); until then a card changes when its event is applied.

## D-043 · 2026-12-03 · Accepted · Claude (delegated by the owner)

**Fixes from the independent review of batch b-7 (pull request #153) that change what a spec said. Amends spec 03 §2 and §10 (item 1), spec 00 §6 and rule 19's row, spec 03 §9.4 and spec 06 §1 (item 2), D-042 item 2, spec 02 §4.2 and §7.2 and spec 07 §3.5 (item 3), spec 03 §9.3 and D-042 item 1 (item 4), spec 08 §4 and §5.1 and the design-check skill (item 5).**

1. **Each play stamps its own `runId` on the `run-start` it emits.** The player emitted the trace's own `run-start`, and the reducer ignores a `run-start` whose `runId` is the current one (spec 02 §6), so playing the same trace twice left the board on the first run, and restarting mid-run carried the old run on with the new events dropped. Spec 03 §2 already said a restart starts "with its own `runId`"; nothing produced one. The player now appends a play number (`fit-1#3`), counted once per page load across every player and cut to the schema's 64 characters. No other field of any event changes, so every `atMs`, count and duration on screen is still the recorded one (rule 3).

- Found by the review's finding 1: measured through the real reducer, the second play of `fit-run` left the state at its first `finished` with 19 events, and a restart after index 5 counted 4 dropped events.
- The identifier is the player's, not telemetry: the runId names a run, and it now names this play of the trace rather than the recording. The Trace tab's raw JSON shows the stamped `runId` (spec 03 §10).

Why: spec 03 §2 and the chips (U-9) rely on a second click restarting the run.

Known limits: the count is per page load, so two page loads both start at `#1`; each has its own store, so nothing can collide.

2. **`src/env.ts` is server only, and the state route's client code never reads the flag.** `fixture-states.ts`, a client module, imported `e2e` from `env.ts`, which shipped the whole file into `.next/static/`: the server schema and the names `ANTHROPIC_API_KEY`, `RESEND_API_KEY` and `KV_REST_API_TOKEN` with their `process.env` reads, though no value. `env.ts` now imports `server-only`, which Next.js resolves itself (no package is installed; Vitest maps it to Next's own empty module), so a client import fails the build. The runner already received the presets from the server, null without the flag; the module now treats them as the flag, and `stateRequest`, `stateRouteActive` and `activeState` take `enabled` from their caller. Rules 10 and 19 are unchanged: `process.env` and `NEXT_PUBLIC_E2E` are still read in `env.ts` alone. `pnpm check:routes` now also asserts that no server variable name `env.ts` reads reaches `.next/static/`.

- Found by the review's finding 9. Measured on an unflagged `next build`: before, `.next/static/chunks/1fxfdrnoubdc-.js` (164,330 bytes) held all three names; after, no file in `.next/static/` holds any of the nine. With the old import put back, `next build` fails with "'server-only' cannot be imported from a Client Component module".
- Spec 00 §6 said `publicEnv` keeps a server value out of a client component; it did not keep the names out.

Why: spec 00 §6 keeps server values out of the client, and a list of the deployment's secret names is not the browser's business.

Known limits: a future island that must know whether the route is on (the boot overlay, the heartbeat) gets `enabled` from the presets as well, or a prop of its own from the server.

3. **After a `run-error` the think line shows the event's message.** D-042 item 2 said the line shows the idle sentence before a run "and nothing after"; spec 07 §4.1's `run-error` row (1a) says the message goes "in the text line and the live region". The two disagreed, and on the page the message was on no element: the drawer's status line, which also shows it, is U-7's. The row stands and D-042 item 2 is amended: the selector `thinkLine(state, idle)` returns the idle sentence while `idle`, the `run-error`'s `message` while `error`, and nothing otherwise until the answer accumulator exists. The message is a field of the event (rule 3), so the line invents nothing; the caret stays off, because it shows only while `data-run` is `running`. The live region is U-8's.

- Found by the review's finding 6: on `/?state=answer&fixture=no-such-run` the think line and the live region were empty while `data-run` read `error`.

Why: rule 3 says the board shows what happened, and a run that failed must say why somewhere a visitor can read it.

Known limits: a long message is cut by the line's ellipsis at desktop widths; the whole message is in the element, and the drawer's status line (U-7) shows it again.

4. **`/e2e/states` takes every message and think line from a run.** The sheet built its run states by hand, and two of its values no run produces: the running agent card's think line was a featured question, and the errored tool card's message was written for the page. The sheet is a design reference (spec 08), so a made-up value is drawn as if the board could show it. Where a fixture reaches a status, the page now plays it at render, through the state route's runner and a run store's `apply`, and reads the fixture from disk through `src/lib/replay/fixture-file.ts`, which the fixture route uses too. The URLs are `SHEET_RUNS` in `state-presets.ts`, still the one place a fixture is named. `createRunStore` moves to `src/lib/run/run-store.ts`, a module with no client directive, so the server page can use the store's `apply` instead of importing `reduce` (rule 2); `store.ts` re-exports it. D-042 item 1 said the sheet renders the views "from the selectors"; it still does, now over real states where a fixture has one.

- Found by the review's finding 10. On the rebuilt sheet the running think line is empty (as `thinkLine` returns while running), the error line is the loader's message for `?state=unknown`, and the tool error reads the `tool-error-run` fixture's `get_projects did not answer: the projects index could not be read`.

Why: rule 3 says nothing on screen is invented, and the sheet is what a design check compares.

Known limits: the gate's, cards' and contact card's other statuses stay hand-built until a fixture reaches them (the contact run is U-13's); they carry no text of their own.

5. **A design comparison reads effective opacity and filters, and a board's status follows its enforced regions.** U-2 and U-5 compared each region's own subtree, and the open drawer of the welcome, answer, trace and MCP boards dims all three columns on wrappers outside the regions (`opacity: 0.5` on `section.ctx`, `div.mid` and `section.tools`). So the middle column's ask, gate, agent and timeline were `enforced` on eight boards while the page drew them at full opacity. Spec 08 §5.1 now says the extractor compares an element's opacity as its own times every ancestor's, and its filters as every non-`none` filter on it and its ancestors; the design-check skill does the same by hand. Those regions are `expected-fail` on #107 (U-7 builds the drawer) again. Spec 08 §4's `pending` and `active` had no rule tying them to the regions, and six boards were `pending` while enforcing regions that would never run, and two phone boards `active` with none: `design:source --check` now fails on either, and `pending` covers a built screen whose every region still waits on an issue.

- Found by the review's findings 3 and 4. Measured by hand with `agent-browser` on the pinned boards and a flagged local production build: on all eight boards the effective opacity of every column region is 0.5 on the board and 1 on the page (the MCP gate 0.19 against 0.47 mid-transition, its own 0.38 included); on idle and running at 1440 and 820 every region is 1 on both sides, and no filter is set on either side of any of the twelve.

Why: rule 3's honesty applies to verification too (rule 11), and a check that cannot see the dim reports a match the screen does not show.

Known limits: the extractor itself is #151's; until it exists the by-hand check is the only one, and the effective-opacity step is in the skill.

## D-044 · 2026-12-03 · Accepted · Claude (delegated by the owner)

**Where U-6's run timeline and the running, answer, trace and MCP boards disagree, and what spec 02 §8 left open. Amends spec 02 §2 and §8 (items 1 to 4), spec 07 §3.6 (items 1 to 5) and spec 03 §9.3 (item 6). Decided under the owner's standing rule (D-037, as D-040): when a board and a spec disagree, Claude decides and records it.**

1. **The events row ticks the answer channel too.** Spec 02 §8 ticks `RunState.events`, which never holds `text-delta` or `block` (rule 2). Every v19 board but MCP's ticks them: 25 ticks for `fit-run`, not 19. The boards stand. `lanes()` ticks every event it is given, and `bySeq(run, answer)` merges the run store's events with the answer accumulator's in `seq` order, as the Trace tab does (spec 03 §7). No segment reads the answer channel, so rows, axis and meta are unchanged. `useLanes(answer = [])` takes the accumulator's events. The accumulator is U-7's (#107) and was not in `batch/b-8` when U-6 was built, so `RunTimeline` passes none until #157 wires it.
2. **A bar is exactly as wide as its measured duration.** v19's segment has 6 px of padding on each side in a `border-box`, so a bar shorter than 12 px is widened to 12 px: the boards draw a 20 ms open call as wide as a 46 ms one. The padding is now `min(6px, width / 2)`, with the width repeated as `--w`, so the box equals `durationMs / axisMs` of the track, with v19's 3 px floor. This holds where it matters most: on a live run's open calls and on a short MCP call. Each such bar on a board is waived for its width and padding (`shortBars` in `design/manifest.ts`). This is meant to last.
3. **A label that does not fit is clipped by CSS with an ellipsis**, as spec 02 §8 already said. v19 measures each bar in script and writes the label, its first word (`#1`) or nothing. The page measures nothing (rule 9). The full label, the measured duration and the offsets are in `title` and in the accessible name, with `role="img"`, because an `aria-label` on a plain `div` is not announced and axe flags it. Segment text is run-dependent and compared by style (spec 08 §5.1).
4. **Errors are marked, and the run's openness is on the lanes.**
   - A bar closed by a `tool-error`, and a bar still open when the run ended, carry `data-error` and take `signal-hitl`. The `Segment` type gains `error`; the second case is read from its null end.
   - Their accessible names end `· error` and `· no result`.
   - The lanes `<figure>` and the last tick carry `data-open` while the run is live; the now line shows only then.
   - `Timeline` gains `totalMs`, `run-finish`'s, so the meta reads the recorded total: `1 call · 46 ms` on a 1000 ms axis, as the MCP board does.
5. **Ticks take v18's colours, plus hitl.** `run-start` and `gate-result` take eval, `context-ready` context, `tool-call` and `tool-result` tool, and everything else agent, as the boards do. `tool-error`, `approval-request` and `run-error` take hitl, which no board shows.
6. **`/e2e/states` draws the timeline** live, done, with a tool error, after a run-error and on an MCP run. It uses the same view as the island (`TimelineView`, D-042 item 1), over the played runs of `SHEET_RUNS`, which gains `mcp`.

- Compared by hand on the 14 timeline boards at 1440, 820 and 390 against a flagged local production build, with effective opacity (D-043). Rows, segment boxes and colours, grid, now line, axis and meta match, under reduced motion too. What still differs:
  - the answer channel's ticks (item 1, #157);
  - the drawer's dim on the answer, trace and MCP boards (U-7, #107);
  - the phone boards' 8 px offset (U-11, #111);
  - the short bars (item 2, waived).

Why: rule 3 (every position is a recorded `atMs`, and a box drawn wider than its duration is a number the run did not produce), and rule 9 (nothing on the page measures itself).

Known limits: until #157 the events row has 19 ticks for `fit-run` where the boards have 25, so no timeline region is `enforced`. The waivers stay until `pnpm test:design` (#151) can check that each still matches an element.

## D-045 · 2026-12-03 · Accepted · Claude (delegated by the owner)

**How U-7 built the drawer, the Answer tab and the answer accumulator, and where the welcome, running and answer boards and the specs disagreed. Amends spec 02 §4.2, §7.2, §8, §9.1 and §9.3, spec 03 §5.1, §6 and §9.2, D-042 item 2, D-043 item 3 and D-044 item 1. Decided under the owner's standing rule (D-037, as D-040): when a board and a spec disagree, Claude decides and records it.**

1. **The accumulator resets by run id and receives the run with each event.** Spec 02 §9.3 said a `run-start` clears it, but the run store hands it only `text-delta` and `block` (rule 2), so it never sees one. `onAnswer(event, run)` now passes the run state as it stood when the event arrived. The accumulator keys text by the step that was open then, and a `text-delta` or `block` of another `runId` clears it first. Every reader passes the current `runId` (`answerOf`), so a new run reads empty until its own answer arrives. The provider owns one per page, next to the run store, and `/e2e/states` feeds one per played run the same way.
2. **The think line shows the current step's text only while the run is `running`.** The running board shows step 1's text; the answer board's agent card shows none after `run-finish`. The selector is `thinkLine(state, idle, answer)`. This finishes D-042 item 2 and D-043 item 3: before a run the idle sentence, after a `run-error` its message, while running the step's text, otherwise nothing.
3. **The Answer tab stays on the skeleton until the first card lands or the run ends.** Spec 03 §6 put the answer line on "text arrives", but the running board, which has step 1's text, still shows `composing` and three skeleton cards; that text is on the think line. The board stands. After the first card the pane shows the prompt, the line (the text of the last step that wrote text), the cards, the sources and, at `run-finish`, the follow-ups. A refused gate shows only the failing checks; a `run-error` its message.
4. **A card's head is its kind and its tool.** Spec 07 §3.10 says so; the boards' heads read content ids in places. The tool is the one whose call returned the card: a card id is `<callId>-<n>`, and the call names its tool. The difference is the run's text, compared by style.
5. **The drawer's height is measured always, and its closed panels stay visible while it closes.**
   - Spec 03 §5.1 measured the open height. The page measures the selected panel, the bar and the board with a `ResizeObserver` even while closed, so opening moves the drawer and resizes nothing.
   - A closed drawer's transform holds its height, so a new height would slide it as if it were opening. The island takes a new height on a closed drawer with its transition off for that one change. It writes `--drawer-h` itself; React renders no style on the section.
   - D-041's hidden panels now wait `delay.after-drawer` before hiding, so a closing drawer is not empty while it moves.
   - The boards' `--drawer-h` is v18's `scrollHeight`, read while the cards were still landing and kept from an earlier pane while closed. Three waivers record what differs on purpose: `DRAWER_OPEN_HEIGHT`, `DRAWER_CLOSED_HEIGHT` and `DRAWER_CLOSED_PANELS` in `design/manifest.ts`. None shows: a few pixels of the open drawer's top edge, or what the closed transform hides.
6. **The dim is CSS alone.** `.board:has(> .drawer[data-drawer="open"])` sets `opacity-behind-drawer` on the three column wrappers at 768 px and wider, over `dim`. The drawer itself is never dimmed, and a phone dims nothing.
7. **Run moves are pure functions.** `drawerOnRun` closes the drawer on a new `runId` and opens it on the finish (the MCP tab for an MCP run); `drawerOnCards` opens it on the Answer tab when the run's first card lands (spec 07 §4.1). Focus stays where it is for these moves. Esc and a click outside act only where the toggle is visible, so never on a phone; Esc does nothing from a text field or while an approval is pending.
8. **The state route applies the preset's drawer again once the fixture has played.** The run's own moves would leave `answer` open on the Answer tab whatever the preset said, and `running` closed. Spec 03 §9.2's table stands because of this.
9. **The Answer tab's words are config.** `ui.answer` holds the kicker, `composing`, `refused`, `error`, `sources`, `next`, the `SAMPLE` tag, `Proof` and the word for a role with no end (`now`). Spec 01's `UiSchema` gains it.
10. **The timeline ticks the answer channel (#157).** `useLanes()` reads the accumulator itself, the current run's events only, and merges them with the run's by `seq` (D-044 item 1, which said the island passed none until #157). `/e2e/states` draws its timelines the same way.

- Compared by hand against the pinned boards, served locally, and a flagged local production build on port 3271. A Playwright script compared each region's boxes, the spec 08 §5.1 computed styles, effective opacity and filters (D-043), and text.
  - **Drawer**: the welcome, answer, idle and running boards at 1440 and 820 match but for the waived heights and visibility, and text from the run (item 4).
  - **Columns**: effective opacity is 0.5 on every column region of the welcome, answer, trace and MCP boards at 1440 and 820, and 1 at idle and running, as on the boards.
  - **Timeline**: the running, answer, trace and MCP boards at 1440 and 820 match, ticks included, but for the short bars (waived, D-044 item 2).
  - **Phone**: the drawer and the agent card match inside but sit 8 px high (U-11, #111).
  - Flipped to `enforced`: listed in the session log, `2026-12-03-u-7-drawer-answer.md`.

Why: rule 2 (the accumulator never sees the reducer's events, and the UI store holds no run fields), rule 3 (every word is the config's or an event's), rule 8 (the drawer moves by `transform` alone, the dim by CSS), and the owner's rule that the boards stand where a spec is silent or disagrees.

Known limits:
- The welcome's opening after the board assembles is U-11's (the boot).
- The think line has no typewriter (`type-char`).
- The phone does not scroll the drawer into view at `run-finish` (spec 02 §3.5).
- The chips do not play their queries yet (U-9).
- The draft card is U-13's.
- When `run-start` hides a focused chip, focus is not moved.

## D-046 · 2026-12-03 · Accepted · Claude (delegated by the owner)

**Fixes from the independent review of batch b-8 (pull request #156) that change what a spec said. Amends spec 03 §6 and spec 07 §2.7 and §4.1 (item 1), and D-045 (item 1: the welcome pane's cards); spec 03 §6 and spec 02 §7.2 (item 2); spec 03 §6 and spec 07 §2.7 and §4.1 (item 3). The orchestrating session ruled on each finding; this entry records the rulings that change a spec.**

1. **An answer card lands once, when its block arrives, by the Web Animations API.** `card-land` was a CSS animation on `.card`, and a pane that is `hidden` (`display: none`) restarts its CSS animations when it is shown again, so every return to the Answer tab landed every card again, staggered, and the welcome pane's fact cards did the same. `AnswerPane` now animates each card it mounts, once, with `element.animate()` over `card-land` and `easing.standard` (keyframes and timing in `src/lib/ui/land.ts`); a script animation is not restarted by `display`, so a landed card stays still. Reduced motion lands nothing: the island checks the media query, because the global CSS rule cannot stop a script animation (spec 07 §7.2). The delay is still the token times the card's place when the cards mount together, in whole milliseconds; spec 07 §2.7's inline `--i` no longer applies to the cards. The welcome pane's fact cards do not land: they are the config's, the page shows them at load under a closed drawer, and the boot (U-11) decides whether opening the drawer on them moves them.

- Found by the review's finding 2: on `/?state=answer` at 1440, after Trace → Answer, `document.getAnimations()` listed three running `card-land` animations with delays 0, 90 and 180 ms. The browser test `returning to the Answer tab lands no card again` failed so before the change (3 running) and passes after.

Why: spec 03 §6 and spec 07 §4.1 land a card when its `block` arrives; a pane shown again is not an arrival, and rule 3 extends to motion that suggests an event that did not happen.

Known limits: a card that mounts while the Answer tab is hidden lands unseen, as the run goes on behind the other tab.

2. **The answer line and the think line drop the model's citation markers.** Spec 04 §4 asks the model to cite each item in brackets (`[project-checkout]`) for the evaluator's grounding check, and the line showed the text as streamed: `…teams [role-tech-lead], the architecture skills the role names [skill-architecture], …`. Spec 03 §6 was silent; the review left it open, and the orchestrating session ruled: strip them. A bracket is dropped, with the whitespace before it, when every id in it (split on `,` or `;`) is a source of the run: an id a `tool-result` of the run returned, or one a card of it carries. Any other bracket stays, so a citation of an id the run never returned, which the grounding check fails, is still visible. The think line shows the same text while its step runs and drops the same markers. The source chips below the cards already name the ids, and no board draws a marker.

- `withoutCitations(text, ids)` in `src/lib/run/answer.ts`; the selectors `answerPane` and `thinkLine` apply it. The registry's ids are not used: the islands do not hold the registry, and the run's own sources are the ids its text may cite.
- Found by the review's finding 3, on `answer@820`: the page shows `tests/fixtures/fit-run.json`'s last text, `…leading e-commerce teams [role-tech-lead], …`, where the board's line reads `…leading e-commerce teams of 4–8, …` and has no marker. The unit test `drops the run's citation markers from the answer line and the think line` failed before the change and passes after.

Why: rule 3 shows what the run produced, and the ids are shown once, as sources; the markers are the evaluator's input, not the reader's.

Known limits: while a marker is still streaming its closing bracket has not arrived, so a partial `[role-te` shows until it closes; the line has no typewriter (D-045), so this lasts one delta.

3. **A card lands as it mounts, or one stagger after the card before it landed, whichever is later.** Item 1 kept spec 07 §4.1's `n × stagger` from the list's first mount, so a card of a later block, mounting a second after the first, still waited its place times the stagger after it arrived (the third card 180 ms). The landing is now a running maximum over the mount times (`landTimes` in `src/lib/ui/land.ts`): the first card lands as it mounts, each later one at its own mount or one `stagger` after the previous card landed. Cards that mount together, as the three blocks of a fixture played at once do, still land `n × stagger` apart, so the boards' choreography is unchanged; a card that arrives on its own waits at most one stagger.

- Found by the review's finding 4. The unit test `tests/unit/land.test.ts` failed against item 1's rule (three of four cases: a card mounted 800 ms later was delayed 90 ms instead of none) and passes after.

Why: spec 03 §6 lands a card when its `block` arrives; a delay that grows with the card's place, not with what is still landing, is motion for an event that already happened.

Known limits: within one burst a card waits its place in the queue, so the fourth of four cards mounted together waits three staggers; that is the stagger, not a delay.

## D-047 · 2026-12-03 · Accepted · Claude (delegated by the owner)

**How U-9 built the ask box, the chips, the slash commands and the tool cards as controls, and where the boards, v18 and the specs disagreed or were silent. Amends spec 01 §1.3 (items 2 and 8), spec 02 §7.3 and §9.2 (items 3, 4 and 6), spec 03 §1, §3.2, §3.3, §3.4, §4 and §10 (every item), spec 07 §3.3 (item 9), and D-045's known limits on the chips and on focus when a run starts (items 1 and 10). Decided under the owner's standing rule (D-037, as D-040): when a board and a spec disagree, Claude decides and records it.**

1. **Until S-6, a featured query plays the fixture recorded for it, and only in a build made with the flag.** `traces/` is empty and S-6 owns recording and serving it. The chips, the tool cards and `/whoami` name a query; `querySource` answers it from `QUERY_FIXTURES` in `state-presets.ts` (`fit` → `fit-run`, `mcp-skills` → `mcp-run`, the two fixtures that are recordings of those queries), which `page.tsx` hands to `RunPlayer` only when `NEXT_PUBLIC_E2E=1` (rule 19: no fixture name reaches the client bundle of a production build). Without it, or for a query no fixture covers, the loader's `run-error` reads `trace '<id>' could not be loaded: no recorded run yet`. Nothing plays in a query's place, least of all another query's run (D-031). Each start takes a ticket, so a load that finishes after a newer start plays nothing.
2. **A tool card's query is config**: `ToolConfig.query`, a featured query id or `null`, from v18's `data-run` on each card. A `later` tool's is `null` (config check 5b). `draft_contact` plays the `contact` query until U-13's contact sequence replaces it; `get_lab` does nothing.
3. **The gate shows the ask box whenever no run is in progress**, not only before the first run: while the status is neither `running` nor `awaiting-approval`, typing reads `N chars` or `command`. Spec 02 §7.3 said "no run"; after a finished run the visitor types the next question, and the gate is the input's screen. The MCP row's `quiet` now comes after the ask rows. The unit test that pinned the old order was rewritten.
4. **An unknown or ambiguous command keeps its text.** The gate is `listen` and its verdict reads `unknown · try /help` (`askUnknown` in the UI store) until the box changes. v18's `runCmd` cleared the box, which loses the typo the visitor would correct.
5. **`/` focuses the box with Shift allowed**, because `/` is Shift+7 on a German layout; Control, Meta and Alt still leave it alone, as does a text field and an IME composition. The slash is prepended unless the text already starts with one. A keydown another handler has `preventDefault()`ed is left alone, so U-11's boot overlay claims its skip key by doing that before the ask box's `document` listener runs (spec 02 §12 lets the skip key also do its own work; U-11 decides which).
6. **`/stack` and `/rules` are requests to the drawer.** The ask box calls `requestDrawer(tab, anchor)` in the UI store; `DrawerTabs` opens the drawer as the visitor's own open (focus to the tab, the ask box recorded as the opener), then focuses the anchor and scrolls it into view once its panel shows. Until U-12 builds the house rules there is no `#rules`, so focus stays on the Colophon tab. `/replay` calls `requestBoot()`, a counter U-11's overlay reads, unless a run is in progress; the box clears either way.
7. **`/help` shows every command chip with an empty box**, as local state that any input resets.
8. **The live-off hint is the config's** (`ui.ask.liveOff`), local state linked by `aria-describedby`, removed when the box changes. Its announcement through the live region is U-8's, which fills that region. Until Y-2 the ask box does not read `livePrompts`: nothing answers a question yet, so it shows the hint whatever the flag.
9. **The command chip's caption is an inline block.** As v18 draws it (an inline `<em>` 6 px after the command, no space) the accessible name was `/replayreplay the intro`, and axe's `label-content-name-mismatch` failed an `aria-label` that added the space. An inline block draws the same and is named `/replay replay the intro`. No board draws command chips.
10. **Focus on a run-start.** A run-start closes the drawer and replaces its panels; when focus is inside them (a start or follow-up chip that started the run), `DrawerTabs` moves it to the selected tab first, instead of letting it fall to the page. The chips inside the panels have no handlers of their own: the drawer's island plays the query of any `[data-chip-id]` clicked inside them.

- Compared by hand on the idle, welcome and colophon boards at 1440 and 820, `answer@820`, and `idle@390` and `colophon@390`, against a flagged local production build, with effective opacity and filters (D-043): the ask region renders what the server rendered, its boxes within 1 px and its styles equal but for the input's waived line height and the font family's name (`Geist` on the board, `GeistSans` from `next/font`, the same face). `ask` on `colophon@1440` and `colophon@820` is enforced, which makes those boards `active`; on `colophon@390` it sits 8 px high like every phone board (U-11).

Why: rule 3 (no run in a query's place, no fixture shown as a recording), rule 19 (the fixture table stays out of production), rule 2 (the UI store carries requests, never run fields), and the owner's rule that Claude decides where a board, v18 and a spec disagree or are silent.

Known limits:
- After a run has ended, a query with no recording shows nothing: the reducer takes a `run-error` only before a run ends (#161).
- `/replay` changes nothing visible until U-11's overlay reads `bootRequest`.
- The hint is not announced until U-8 fills the live region.

## D-048 · 2026-12-03 · Accepted · Claude (delegated by the owner)

**How U-11 builds the boot sequence and the version tag, and where the boards and the specs disagreed. Amends D-035 (items 1 to 4), D-047 item 5 and its known limit on `/replay` (items 5 and 9), spec 00 §2 and §3 (items 2 and 3), spec 01 §2's `UiSchema` (item 9), spec 02 §1, §4.2, §9.2, §12 and §14 (items 4 to 9), spec 03 §3.3, §3.4 and §9.2 (items 5, 6 and 9) and spec 07 §3.1 and §3.12 (items 4 and 6). Decided under the owner's standing rule (D-037, as D-040): when a board and a spec disagree, Claude decides and records it.**

1. **The version is the latest release tag, `v` and a number.** D-035 said `git describe --tags --abbrev=0`. The repository's only tags are `archive/*` (D-033), and the owner will add `milestone/<letter>` tags; neither is a release, and a page that showed `archive/batch-m1` or `milestone/u` as its version would invent one (rule 3). `scripts/write-version.mjs` runs `git describe --tags --abbrev=0 --match 'v[0-9]*'` and keeps the answer only if it matches `^v\d+(\.\d+){0,2}([-+][0-9A-Za-z.-]+)?$`, the same pattern as `ReleaseTagSchema` in `src/lib/release.ts`, which parses the module. Anything else is `null`, read as `untagged`.
   - Measured on this repository at 70a53bd: the unrestricted command fails ("No tags can describe…", the archive tags are not ancestors of HEAD) and the restricted one finds no names, so the page reads `untagged` today. `tests/unit/version.test.ts` runs the script over throwaway repositories: archive and milestone tags only give `null`; `v1` then `v1.2.0` give `v1.2.0` past a later milestone tag; an unreachable `v9` is ignored.
   - The first release (W-8, #129) must be tagged `v…` for the tag to read it.
2. **The module is git-ignored and written before `dev`, `build`, `typecheck` and `test`, not by `prepare`.** Spec 00 §2 had `prepare` write it. Worktrees and other sessions install with `--ignore-scripts` (AGENTS.md), which skips `prepare`: measured, a worktree installed so had no `src/lib/version.ts` and `tsc` failed on the import. Each of the four scripts now runs the writer first; `dev`, `typecheck` and `test` pass `--offline`. CI's jobs call those scripts, so a fresh shallow checkout typechecks and tests with no extra step. `test:e2e` calls `build` (`node --run build`), and `check:routes --build` runs the writer before its own `next build`. The script names of spec 00 §2 do not change.
3. **A shallow clone fetches once, in `build` only.** When the clone is shallow and no release tag is found, `build` runs `git fetch --quiet --unshallow --tags` (60 s at most) and asks again; on any failure the answer is `untagged`. The offline scripts never touch the network. A test clones a repository with `--depth 1` and finds its tag only after the fetch.
4. **`untagged` is not a link.** D-035 and spec 02 §1 have the tag link to "that tag's release page"; the boards link `v1` to the releases list. With no tag there is no release to open, and a link to an empty list would point at nothing, so `untagged` is a `<span>` with the same look and no hover. A tag links to `<repository>/releases/tag/<tag>`, titled from `config.ui.top.versionTitle`. On the boards the tag reads `v1` and is an `a`; the top-bar region is enforced with three waivers tied to #129 (the element, its text, and the width that moves the who line 41 px at 1440).
5. **The boot's first key both skips it and does its own work.** Spec 02 §12 said so; spec 03 §3.4 said the first key "skips the boot instead", and D-047 item 5 left the choice to U-11. The overlay is `aria-hidden` and takes no focus; a keyboard user who presses `/` or Tab should not have to press it twice. The skip listener is on `document`, in the bubble phase, and never calls `preventDefault`, so U-9's `/` handler (which ignores a key another handler claimed) still focuses the ask box. Spec 03 §3.4 now says the same; U-9's `/` handler is unchanged. The click or key that asks for a replay is older than the replay (`event.timeStamp`) and never skips it.
6. **The held frame is still.** Spec 03 §9.2's `boot` holds the overlay after six lines with the bar at 75%, "no timers running". The board was captured with the mark mid-blink (opacity 0.3); the page's held frame runs no animation, so the mark is at 1, waived on the three boot boards (`BOOT_MARK_STILL`). The held frame is set by the head script (`data-boot="hold"`), cannot be skipped and never sets the key. 75% is v18's frame, not a moment of the ten-line sequence, whose bar after six lines is at 60%.
7. **The welcome follows an assembly only.** Spec 02 §12 opens the drawer on the welcome pane after assembly on desktop and tablet. The board assembles only after a boot, so a reload with the key set, reduced motion and the state route show the idle page with the drawer closed, as the idle boards draw it. It opens only if the drawer is still closed and no run has started.
8. **The head script lets the board go if the island never arrives.** If `data-boot` is still the script's own `""` when the whole sequence would have ended (`holdEndsAt(10) + boot-line`, 3,210 ms), it removes it, so a page whose bundle failed is not left behind the overlay. The island moves the attribute to `play` on mount, then `assemble`, then removes it.
9. **`bootRequest` is the one seam with the slash commands.** The UI store holds `bootRequest: number` (from 0) and `requestBoot()`, which raises it. The top bar's mark (`BootReplay`, a new island) and U-9's `/replay` call it (U-9 added the same field and action; the merge keeps one copy), so D-047's known limit that `/replay` changes nothing visible is gone; `BootOverlay` replays when it changes, unless a sequence is showing or the run is `running` or `awaiting-approval`, and closes the drawer when it does. Under reduced motion a replay shows every line at once with no animation and does not touch the board. The labels and units of the lines are config (`ui.boot`), with `ui.top.versionTitle` and `ui.top.untagged` (rule 15).

Also enforced with this entry: every region of the idle, welcome, running and answer phone boards, and all but the drawer on the trace and MCP phone boards. They matched but sat 8 px high, because the tag sets the height of the top bar's first row (24 px with it, 16 without); they no longer do. Two waivers record what still differs on purpose: the phone gate keeps its checks in the accessible tree but out of the layout, where the board hides them with `visibility` (`GATE_PHONE_CHECKS`), and the phone answer board's cards and sources wrap the run's own text, as `answer@820`'s do (the review of batch b-8, finding 8).

Why: rule 3 (nothing invented, the version included), rule 10 (the version is a module, never an environment read) and rule 9 (`/` prerenders and is complete without JavaScript; only the head script hides the board, and only when script runs).

Known limits: a client-side navigation to `/` (from `/resume`) does not run the head script, so it shows no boot; the boot is once per tab anyway. A development build's Strict Mode mounts the island twice; it restarts the sequence from `play`. The assembly indexes are written in `boot.css` for the board's 19 elements; a column that gains a card needs a new index.

## D-049 · 2026-12-03 · Accepted · Claude (delegated by the owner)

**A query whose trace cannot be loaded is a run of its own. Amends spec 01 §1.5's `run-error` row and §1.6's trace rules, spec 02 §6's transition table and §14, and spec 03 §2, §5.1 (item 4) and §10. Fixes #161.**

1. **The loader's `run-error` carries a fresh `runId`.** `run-error` gains an optional `runId` (`z.string().min(1).max(64)`, the same as `run-start`'s). `RunPlayer.playQuery`, when the loader answers a failure, cancels the player and applies `runErrorEvent(message, ownRunId(queryId))`. `ownRunId` in `src/lib/replay/player.ts` takes the next number of the count D-043 item 1 stamps on each play, so the failure is `projects#4` and never repeats a play's `runId`, nor another failure's.
2. **The reducer takes a `run-error` whose `runId` differs from the current one in any status.** It starts from `initialState()` and ends at once: `runId`, `status: 'error'`, `errorMessage`, `finishedAtMs`, and the event as the only one in `events`. `mode`, `source`, `prompt` and `queryId` stay `null`, because no `run-start` said them (rule 3). After `run-finish` or `run-error`, `acceptedAfterEnd` lets it through as it lets a `run-start` through. A `run-error` with no `runId`, or with the current one, keeps its old rows: taken while idle or during the run, ignored as a late arrival after the end.
3. **Only the loader sets it.** A run's own source (the recorded trace, the live adapter, the contact sequence) never sets `runId` on `run-error`, and `TraceSchema` refuses a recorded one: the player stamps only the `run-start`, so a recorded `run-error` with a `runId` would never match the stamped run and would wipe the board it ends. The state route's failures keep `runErrorEvent(message)` with no `runId`, which an idle store takes as before.
4. **The drawer neither opens nor closes for it.** `drawerOnRun` closed the drawer on any new `runId`, which was a `run-start` until now, so the board shows the run. A failure has no run to watch, and closing the drawer would hide the Answer tab's error pane (the message and the suggestion chips, spec 03 §6) the visitor was looking at when they clicked a follow-up. A new `runId` now closes the drawer only while the run is `running`; a failure leaves it as it was. Focus inside the panels still moves to the selected tab on any new `runId`, because the chip that held it is replaced.

- Found while building U-9 (#109, filed as #161): after `fit-run` finished, a follow-up chip, a tool card or `/whoami` whose query has no recording changed nothing on the board, because the reducer ignored every `run-error` after a run had ended. In production every query is in that state until S-6 records `traces/`.
- Measured on a flagged local production build before the fix: the new test in `tests/e2e/ask.spec.ts` (play `fit`, wait for `data-run="finished"`, click the `projects` follow-up) failed with `data-run` still `finished`; after it, `error` with the loader's message on the think line, the drawer's status line and the Answer tab, the drawer open and focus on the Answer tab.

**The other option, rejected.** #161 also offered "the reducer accepts a loader `run-error` after an ended run by resetting first". Without a field that tells the loader's failure from a run's own late `run-error`, the reducer cannot accept one and ignore the other: either every `run-error` after the end resets the board, so a late error from a live stream would erase a finished answer or a pending approval, or the store resets itself before the loader's event, which is a second mutator beside `apply` and a state change with no event behind it (rule 2). The `runId` is the field that says which run an event belongs to, and a `run-start` with a new one is already a restart, so the failure uses the same rule.

Why: rule 3 (the board shows what happened: the click did start something, and it failed) and rule 2 (the change comes through the reducer, from an event). Replay and live still share one union (rule 4): the field is optional, and the live path never sets it.

Known limits: a failure during a run now replaces that run's board rather than marking its open calls `error`, as a restart would; the old run was cancelled, so nothing of it was lost that a `run-start` would not also drop. The badge reads `REPLAY` with no envelope, as before any run, because the error has no `mode`.

## D-050 · 2026-12-03 · Accepted · Claude (delegated by the owner)

**The version script's release tag: one rule, the latest valid tag, and no fetch for nothing. Amends D-048 items 1 and 3 and spec 00 §2's version module. Fixes the review of batch b-9 (PR #160), findings 4, 5 and 6, as the orchestrating session ruled on them.**

1. **One rule for a release tag, in `src/lib/release-tag.mjs`.** D-048 item 1 had the script check `RELEASE_TAG` and `ReleaseTagSchema` repeat the pattern with `.max(64)` beside it. A tag of 65 characters or more passed the script, was written to `version.ts`, and failed `next build` while `/` prerendered. The pattern and the cap (`RELEASE_TAG_MAX`, 64) now live in one plain JavaScript module with no imports: the script keeps a tag only if `isReleaseTag` accepts it, and `ReleaseTagSchema` is built from the same two constants, so a tag the script writes always parses. A longer tag reads as no tag.
2. **The latest *valid* release tag reachable from HEAD.** D-048 item 1 kept `git describe --tags --abbrev=0 --match 'v[0-9]*'`'s one answer or nothing. A nearer `v…` tag that fails the rule (`v2.0.0.0`, `v2_wip`, an over-long one) hid every older release. `describeRelease` now excludes each rejected name (`--exclude`) and asks again, at most 100 times, so the order stays D-048's (nearest reachable first) and a malformed tag only stands aside. A tag name cannot hold a glob character (`git check-ref-format`), so each is its own `--exclude` pattern.
3. **A shallow build asks before it fetches.** D-048 item 3 had every shallow `build` that found no release tag run `git fetch --unshallow --tags` (60 s at most), which until the first release fetched the whole history only to write `null` again, in CI's `browser` job and on Vercel. The script now first runs `git ls-remote --tags origin 'v[0-9]*'` (20 s at most), which transfers only the matching refs, and fetches from `origin` only if one of them passes item 1's rule. A remote it cannot ask, and a failed fetch, read `untagged`; the build never fails on the network, and `--offline` still never touches it.

- Measured with `tests/unit/version.test.ts` over throwaway repositories, before and after each fix: a shallow clone of a repository with only `archive/*` and malformed `v` tags reported `fetched: true` before and stays shallow after; a 66-character tag was returned before (run by hand) and reads `null` after; `v1.0.0` under `v2.0.0.0`, `v2_wip` and an over-long `v3` read `null` before and `v1.0.0` after. The review's own example, `v2-wip`, is a well-formed pre-release, so it is a release under either rule.

Why: rule 3 (the version shown is a real release, or `untagged`, never an invented one and never a failed build) and rule 1 (one boundary, one schema: the script and the page cannot disagree on what they accept).

Known limits: the remote is `origin` by name, as Vercel's and `actions/checkout`'s clones call it; a clone with no `origin` reads `untagged` until it has the tag locally.

## D-051 · 2026-12-04 · Accepted · Claude (delegated by the owner)

**How U-8 builds the Trace tab and the page's one live region, and where the trace boards and spec 03 §7 disagreed. Amends spec 01 §2's `UiSchema`, spec 02 §1, §4.2, §9.1 and §9.2, spec 03 §7 and §10, and spec 07 §3.11 and §6. Decided under the owner's standing rule (D-037, as D-040): when a board and a spec disagree, Claude decides and records it.**

1. **The trace is formatted outside the components.** `src/lib/run/trace.ts` builds each row (`traceRow`: `t` is `${atMs}ms`, the type, the detail), each raw JSON line as tokens (`jsonTokens`), and the totals (`traceTotals`, from the `run-finish` event, `null` before it). The rules script's rule-3 check reads a digit followed by `ms` in a component's text as an invented timing, so the formats live in `src/lib`, where a unit test pins each one. `TracePane` renders them; it sums and counts nothing.
2. **A check reads as the board draws it.** Spec 03 §7.1 said the gate's and the evaluator's checks show "with their `detail`"; the trace boards draw `pass · length ✓ · injection ✓ · …`. A passing check is its name and `✓`; a failing one keeps its detail (`on-topic ✗ no topic word from the list`), which is the line a reader of a refused or failed run needs. The raw JSON has every detail.
3. **The raw JSON is the event, `seq`, `atMs` and `type` first.** The boards write each line in that order; the schema's own order puts `type` first. `orderedEvent` moves the three to the front and keeps every other field in the event's order, and the tokens joined are exactly `JSON.stringify` of that object, which parses back to the event (unit-tested over every fixture and the contact runs). Keys, strings and numbers are spans in `text-muted` and `text-primary`; `true`, `false`, `null` and punctuation are plain text.
4. **The totals are a description list.** The boards draw ten spans, five names then five values, which a screen reader reads as ten words in a row. The page writes a `<dl>` with each name a `<dt>` and its value the `<dd>` after it, and the grid flows by column (`grid-template-rows: auto auto; grid-auto-flow: column`), so the boxes and colours equal the board's (compared at 1440, 820 and 390) and the pairs are read together. A visually hidden heading (`ui.trace.totals`) names them.
5. **Announcements are a pure fold over the accepted events.** `runAnnouncements(events, words)` folds `reduce` from `initialState()` over the run store's accepted events (which never hold the answer channel, rule 2) and, for each event, compares the state before and after: `run-start` says the run state's word and the prompt; a refused gate says the status line; a change of `loopPhase` says the loop's word; an approval going `pending` says `ui.live.approval`; entering `finished` says the status line, or after an approval settles the run state's word (`answered`, `not sent`); entering `error` says the status line. A text equal to the one before it is not said again (a refused gate's status line is also the finished run's). Spec 03 §7.2 named `src/lib/run/labels.ts`, which does not exist; the labels are `runStateLabel`, `drawerStatus` and `loopPhase` in `selectors.ts`, and the spec now says so.
6. **"Each phase once" means each phase change once.** The fit run's loop goes Plan, Call, Read, Answer, then Call, Read, Answer again (step 2 opens on Answer and calls a tool, D-039). The region says each entry once, so Call, Read and Answer are each heard twice, at the moments the loop card shows them. Announcing a phase only on its first entry would leave a screen-reader user silent through the second step while the page shows it working.
7. **One keyed paragraph per announcement.** `LiveRegion`, a new island in `src/components/board/`, renders one `<p>` per announcement, keyed `<runId>-<index>`; the list only grows while a run plays (unit-tested on every prefix of every run), so each paragraph is added to the DOM once, when its event is applied, and re-rendering, switching tabs or opening the drawer adds nothing. A polite region reads what is added. A new run replaces the paragraphs. Replacing one text node instead would make some screen readers drop an announcement that arrives before the last finished.
8. **The live-off hint reaches the region through the UI store.** The ask box cannot write the run's announcements, and the region must stay the page's only `aria-live` element. The UI store gains `announcement: { n, text } | null` and `announce(text)`, a counter like `drawerRequest`. The ask box calls it only when the hint goes from hidden to shown, so submitting again while the hint shows says nothing new; the region adds the sentence as a paragraph keyed by `n`, after the run's, and clears it when a run starts. The sentence is config (`ui.ask.liveOff`), not telemetry.
9. **The framework's route announcer is not the page's.** Next.js renders `<next-route-announcer>`, an assertive region in a shadow root that speaks on client-side navigations; this page makes none. "No other element on the page is `aria-live`" is read as the document's own elements: the test counts them with `querySelectorAll`, which stays out of shadow roots, and asserts that the only shadow host is the announcer.
10. **The trace boards' run text is waived for its boxes.** The boards' raw JSON is v18's sample run; the page plays the fixture, whose events carry the same keys in the same order with longer values, so the same 25 lines wrap to more rows: the pane and the `<pre>` are taller and the totals lower, and at 390 the drawer in the flow grows with them. `TRACE_RUN_TEXT` in `design/manifest.ts` waives those boxes, as `ANSWER_CARD_TEXT_*` does for the answer boards, for as long as the fixtures are not v18's run. At 820 the open drawer's height is U-7's `DRAWER_OPEN_HEIGHT` (the board's `--drawer-h` is 722 px, the page's cap 719 px). Everything else in the drawer matches, and the drawer is enforced on the three trace boards.

- Compared by hand on `trace@1440`, `trace@820` and `trace@390` against a flagged local production build, with effective opacity and filters (D-043): the frame, the tab bar, the toggle (pressed and not), the JSON's spans by colour and font, the totals cell by cell, and, with the board's list unhidden, the event rows, within 1 px but for the font family's name (`Geist` on the board, `GeistSans` from `next/font`).

Why: rule 3 (every row, line and total is a field of an event), rule 2 (the region reads accepted events; the answer channel never reaches it), rule 15 (every new word is config) and WCAG 4.1.3 (status messages reach assistive technology without taking focus).

Known limits: no screen reader ran. "Heard once" is proven from the region's DOM mutations in `tests/e2e/trace.spec.ts`; how a given screen reader queues polite additions that arrive close together (Call, Read within tens of milliseconds) was not measured.

## D-052 · 2026-12-04 · Accepted · Claude (delegated by the owner)

**U-12's MCP and Colophon tabs: what the boards draw that the build does not know, and how the page says it instead. Amends D-035 and D-048 (what the version module holds) and the specs named in the index.**

1. **The version module carries the build facts.** `scripts/write-version.mjs` writes, beside the release tag, the installed major of each package in `src/lib/stack-packages.mjs` (`next`, `ai`, `mcp-handler`, `zod`, `zustand`), read from `node_modules/<name>/package.json` (`null` when absent), and whether `src/app/api/mcp/route.ts` exists. `src/lib/release.ts` parses both with Zod (`BuildFactsSchema`: a record keyed by the package enum, which Zod 4 makes exhaustive, of whole numbers or null). The Colophon's rows therefore follow what was installed and cannot drift from `package.json`.
2. **A stack row whose package is not installed is not shown.** The board prints `AI SDK 7` and `mcp-handler 2`; neither is installed until S-1 and W-1, so the page drops those two rows rather than state a version it was not built with (rule 3). The row's words are config (`ui.colophon.stack`, `{major}` in the text exactly when a package is named). Waived on the Colophon boards with S-1 (#115) and W-1 (#122).
3. **The install command needs the build's origin.** `siteOrigin()` in `src/env.ts` reads `NEXT_PUBLIC_SITE_ORIGIN` without demanding it, because the build step takes no environment (CI's included) and `/` must prerender: absent, the tab prints `ui.mcp.noOrigin` and no Copy button, rather than a host it does not have; set but not an http(s) URL, the build fails. `pnpm test:e2e` sets it to its test server's origin unless the environment names one. The server's name in the command is config (`mcp.name`).
4. **Until the MCP route is built, the tab says so.** While the version module says the route is not in the tree, a caption under the command says the server is not deployed yet and points to the recorded call (`ui.mcp.notServed`). Waived on the MCP boards with W-1 (#122), which removes it by building the route.
5. **`exposed` is what the server serves.** A row reads `exposed` only when the registry's `mcpTools` lists the tool, `later` when its `mcp` is `later`, `not exposed` otherwise; the middle column is a new per-tool `returns` (the board's words), not the card's caption or the model's description.
6. **The recorded call prints the call's own fields.** Spec 05 §6 already forbade v18's JSON-RPC envelope; the board still shows one, with `id: 1` and a result body. The page prints `request · tools/call <tool>` with the recorded input, then the result's `summary`, `itemCount`, `sourceIds` and `durationMs` once it has arrived, from the reducer's call state (`mcpCall()`), and hides the block when the current run is not an MCP run. Waived on the MCP boards for its text and height.
7. **The house rules carry their own numbers, under the heading `/rules` focuses.** The board numbers the list 01 to 06 with a CSS counter; each of its six sentences is one of rules 3 to 8, so each entry carries that number (`data-rule`, drawn by `::before` as the board draws its counter) and a unit test checks every number against spec 00 §4's table. The board puts `#rules-h` on its heading and `#rules` on the list; the page's heading is `h3#rules`, the anchor the `/rules` command names in the config, with `tabindex="-1"` so it takes focus by script only. Both waived as meant to last.
8. **Copy confirms in its own label.** The button says `Copied` for `fast` plus `hold` (540 ms; v18 used 1,400) only after `navigator.clipboard.writeText` resolved; a missing or refused clipboard claims nothing and throws nothing. There is no live region for it: the page has one, `LiveRegion` (U-8, D-051), and this adds none. That region can now be reached through the UI store's `announce(text)`; whether Copy announces through it is left open.
9. **The version row and the signature read like the top bar.** The tag links to its release with `from the latest git tag` after it, or `untagged` alone, linking nowhere (D-048); the signature prints the same tag or `untagged`. Waived with W-8 (#129) as the top bar's tag is.

- Compared by hand against a flagged local production build at 1440, 820 and 390, with effective opacity and filters (D-043 item 5): the drawer on the MCP and Colophon boards, and the context, gate, agent, timeline and tools regions of the Colophon boards, which match. With the board's two uninstalled rows removed and the page's not-deployed caption removed, the drawer matches but for the waivers above and the open drawer's height at 820 (D-045's waiver). Those regions are enforced and their waivers recorded in `design/manifest.ts`.

Why: rule 3 (nothing on screen is invented: no version not installed, no host not configured, no envelope not recorded, no server claimed before it exists), rule 9 (both tabs are server-rendered and complete without JavaScript; only Copy and the recorded call are islands) and rule 10 (the origin is read in `src/env.ts` alone).

Known limits: the command's flag spelling is still v18's and not verified against Claude Code (W-1). The stack rows read the majors installed in the tree that ran the build; a build in a tree with a different install prints that install's majors, which is the point.
## D-053 · 2026-12-04 · Accepted · the owner

**Stage time: how fast and how smoothly a run plays is presentation; every number on screen stays the recorded one. Amends rule 3's wording (`AGENTS.md`, spec 00), spec 02 §8 (the axis and `nowMs`), §10.1 (the pacer rule) and §13 items 4 and 10. D-051 and D-052 are taken by batch b-10.**

The owner, 2026-12-04, on v19 next to v18: the board looked static, the timeline stepped from event to event, and a portfolio page should look alive. "We don't invent calls, but we can modify the timings." v19 had removed three of v18's motions under rule 3 (the timeline growing on the wall clock, the canned think typewriter, the gate ticking on a timer). This decision brings the motion back without inventing anything.

1. **Rule 3 is reworded.** "Every number, label and state shown as telemetry comes from a field of an event; timings shown are measured run time. How fast a run plays is presentation: it may be slowed, held and eased, never reordered, and never shown past an event that has not been released. A replay says `REPLAY`."
2. **The stage clock.** Between two released events the timeline runs on a clock that eases from the last event's `atMs` to the next one's over the pacer's wait, and never passes it: open segments grow, the now line and the axis move, and the meta line counts (`running · 1.4 s`). The clock is linear in measured time. On replay the next `atMs` is known. Live, it follows the real elapsed run time since `run-start` and never passes it; when the next event lands the clock continues from it. With no clock (reduced motion, a fixture state, a finished run) the timeline is drawn at the last event's `atMs`, as spec 02 §8 has it.
3. **The pacer gains a hold and a speed.** `wait before event n = max(cost(n−1), min(gap, gapCapMs), hold(n−1)) / speed`. `gapCapMs` becomes 1600 (was 1200, D-005). `hold` is the least time an event stays on stage where the model's work could be too quick to see: `run-start` 600, `step-start` 1000, `eval-result` 400; every other event holds nothing, because a hold over a tiny recorded gap only freezes the clock. `speed` stays one knob over the whole run. The costs are unchanged (spec 02 §10.2). Under reduced motion every cost and hold is 0, as before.
4. **The model's own text is typed out.** The think line and the Answer tab's line reveal the step's real text at about 90 characters a second; a longer text that extends the shown one continues where it was. Nothing is typed that the model did not write (spec 02 §13.4 stands: no canned lines). Under reduced motion, and in fixture states, the text is shown whole. The accessible text is the whole text at once: the live region announces phases, not keystrokes.
5. **What does not change.** Every `atMs`, duration, count, segment width and label is the recorded one; the Trace tab lists the events as recorded; the gate still changes only on `gate-result` (§13.3); the timeline's segment model, `lanes()`, is unchanged and still pure. The boards are fixture states, so no board changes.

- Tried in the prototype first: `docs/design/concepts/agent-v19.html` has the stage clock, the hold, `?speed=` and the typing (`STAGE`, `stageNow`, `retime`, `typed`). Checked in the built-in browser on 2026-12-04 by playing `projects` and `fit`: the meta line counted up between events (`298 ms`, `837 ms`, … `3.7 s`), the plan bar grew to the now line, and the think line and the answer line typed the run's recorded text. Nothing of the app was built or run.

Why: the owner's call; rule 3's point (nothing invented, every timing real) holds, because only when a value is shown changes, never what it is.

Known limits: the app's pacer, timeline and think line change in a task of their own beside U-10 (wires and tickets), which owns the costs' choreography. While the clock waits on a long choreography over a tiny recorded gap (a context ticket over 20 ms), the counter barely moves; that is the honest picture.

## D-054 · 2026-12-04 · Accepted · the owner

**The boot's values are coloured by the board part each one names. An exception to rule 7 for the boot overlay only. Amends spec 02 §12 (the lines), §13 item 13, and spec 07 §7.1.**

The owner, 2026-12-04, asked why v19's boot lost v18's colours. v18 coloured every result green (`ok`, `6 ok`) and `armed` amber, with an amber mark; v19 made them plain text, because a green `ok` claimed a check that never ran (§13.6) and signal colours mark live states only (rule 7, §13.13). The owner chose to bring colour back, keyed to what each line names, not to a verdict.

1. **Each value takes the signal of the board part its line names:** `identity`, `model` and `limits` the agent's amber; `content` the context cyan; `tools` and `mcp /api/mcp` the tool violet; `input gate` the evaluator green; `release` stays `text-primary`. The labels, the dots and the two lines of tool names stay muted, as now.
2. **The mark is the agent's amber** while the boot plays, and blinks as before.
3. **What the colour means.** The boot is the board coming up: each colour previews the part that will light in it a moment later, when the board assembles. No line says `ok`, `ready` or any verdict, and no colour stands for one (§13.6 stands). Rule 7 otherwise holds: static text on the board itself keeps the text tokens.
4. **Reduced motion and the held frame** (`data-boot="hold"`, the `boot` state) use the same colours. The boot boards (`Desktop-boot`, `Phone-boot` and the tablet one) change with them, so the task that builds this re-pins the canvas or waives the value colour on those boards until it is.

- Tried in the prototype first: `docs/design/concepts/agent-v19.html` (`BOOT`'s third field, `.boot li .r[data-k]`, the mark's colour), seen in the built-in browser on 2026-12-04 at phone width while the sequence played. Contrast of the four signals on `bg-canvas` was not measured here; spec 07 already holds them as text colours on the board's live states.

Why: the owner's call, for a page that should look alive; the honesty half of rule 7 (a colour never stands for a result nothing checked) is kept.

## D-055 · 2026-12-04 · Accepted · Claude (delegated by the owner)

**The wires and tickets in the app (U-10, #110). Amends spec 01 §2 (`UiSchema`), spec 02 §2, §4.2, §9.1, §11 and §14, spec 03 §9.2, and spec 07 §3.8 and §4.1.**

Spec 02 §11 says what the wires and tickets show; building them against the instant pacer, the state route and the pinned boards settled five things it left open.

1. **Pure geometry and table, one island.** `src/lib/run/wires.ts` holds `wirePaths()` (the boxes in, the paths out, rounded to two decimals), `ticketsFor()` and `answerTicket()` (spec 02 §11.2's table), `acceptedSince()` and the state route's held frame. `Wires.tsx` measures the rendered boxes (a `ResizeObserver` on the board, its columns and cards, and `document.fonts.ready`), writes the paths and starts the animations; it holds no geometry and no table of its own. The words on the labels (`question`, `answer`, `CALL`, `RESULT`) are the config's `ui.tickets`.
2. **The ticket hook is a subscription, not a selector.** `useTicketEvents(listener)` calls the island synchronously, from the run store's `subscribe`, with the events each change appended to the log (or the whole new log after a `run-start`). A selector for "the last accepted event" loses events when the instant pacer applies several in one task, which the state route and reduced motion both do. An event the reducer drops or ignores leaves the log unchanged and starts nothing.
3. **A labelled ticket's dot is its own element.** `offset-path` makes each ticket a stacking context, so a dot inside a later ticket painted over an earlier ticket's label (seen at 820 against the pinned `Tablet-running` board). The dot is a second `offset-path` element (`data-dot`) on the same path and timing, in a layer under every label. The context dots and the heartbeat have no label and keep their dot inside. Each element is still one Web Animations API animation of `offset-distance` with its token's duration and `ease-packet` (rule 8).
4. **An approved draft sends a call ticket.** Spec 07 §4.1 already starts one on `approval-response` approved, `after-status` later; spec 02 §11.2's table lacked the row and gains it. A denied draft sends none.
5. **The state route.** Its instant player starts every ticket at once, so the island holds a call whose result has not arrived at 72 %, 50 % or 30 % of its wire (v18's running board), in the order of the open calls, by setting `currentTime` from the inverse of `ease-packet` (`timeAt()`); every other ticket is shown as its trail.

Also settled: a returning ticket's lit wire fills from `stroke-dashoffset` −1 (from the tool's end); `run-start` and `run-error` pause every ticket where it is and fade tickets, lit wires and trails out over `fast` with `ease-exit` (section 1 rule 8 of spec 07); the heartbeat's dot takes `opacity-heartbeat` (0.35), because the pinned tokens have no separate value for spec 07's 0.6 dot; and under reduced motion or on a phone the island creates no animation at all.

Not changed: the pacer's rule, its costs, `GAP_CAP_MS` and the timeline (U-15's, D-053, D-056). The costs of `gate-result`, `context-ready`, `tool-call`, `tool-result` and `block` already cover their tickets (`gate-scan` is `after-gate-scan`). The one ticket longer than its event's cost is the approved draft's call: `after-status` plus `ticket-call` (1250 ms) against `approval-response`'s `status` (300 ms), so a quick send's result ticket can leave before that call ticket arrives. It travels in its own lane, so nothing overlaps; whether `approval-response` should cost its ticket is left to the contact flow's task, which owns that run's pacing.

Why: it keeps rule 2 (the hook reads the run store and never writes it), rule 3 (every word on a ticket is an event field or the config's) and rule 8 (one WAAPI animation per moving element, from tokens), and makes the labels readable where the boards stack them.

## D-056 · 2026-12-04 · Accepted · Claude (delegated by the owner)

**Where D-053's stage time lives in the app (U-15, #169). Amends spec 02 §4.2, §8 and §10.1, spec 03 §6, and spec 07 §3.5, §3.6, §4.1 and §7.2.**

D-053 says what the stage clock and the typing show; it does not say which module owns them. Three constraints decide it: the run store changes only through the reducer (rule 2), the UI store holds no timing of a run (spec 02 §9.2), and `check:rules` forbids `requestAnimationFrame` under `src/components/` (rule 8).

1. **The pacer reports each wait.** `createPacer({ onSchedule })` calls `onSchedule({ fromMs, toMs, waitMs })` as it decides the wait before an event: the last event's `atMs`, the next one's, and the wait. The pacer stays the one place a wait is decided; the clock never re-derives one. `createPlayer({ onSchedule })` passes it to the default pacer.
2. **A stage, outside both stores.** `src/lib/replay/stage-store.ts` (a client module, added to `CLIENT_FILES`) holds the stage clock and the typing switch, one per page in `StageProvider`, read with `useStageSnapshot()` through `useSyncExternalStore` (the server snapshot is quiet, so hydration matches the prerender). `RunPlayer` calls `stage.begin(animate)` when it starts a paced run (`animate` is false under reduced motion) and passes `stage.schedule` as `onSchedule`; a failed load clears it. `FixtureRunner` never tells the stage anything, so the fixture states have no clock and no typing.
3. **The arithmetic is pure and tested.** `src/lib/replay/stage.ts`: the clock's two kinds, `toward` (replay: linear from `fromMs` to `toMs` over `waitMs`, capped at `toMs`) and `follow` (live: elapsed time from the last released event, capped at the `atMs` of an event received and not released; the live adapter, S-1, will schedule it through `stage.run`); `displayMs()`, which ignores a stale clock; and the typing's `retarget()` and `advance()`, which only ever show a beginning of the text.
4. **The frame loops live in `src/lib/`.** They advance a number (the clock's shown milliseconds, floored, and each typed line's character count) and move no element: the timeline's positions stay percentages React sets from the drawing, so rule 8's choreography (CSS and the Web Animations API) is untouched. A loop runs only while a clock has not reached its next event or a line has characters left.
5. **The timeline is drawn at the stage time.** `lanes()` is unchanged; `atStage(timeline, ms)` in `src/lib/run/timeline.ts` moves only `nowMs` and `axisMs` (`liveAxisMs()`, exported from `lanes.ts`) of a live timeline, and only forward. Rows and ticks are the model's.
6. **Typing uses the `type-char` token** (14 ms, about 71 characters a second), because durations come from the motion tokens (rule 8) and spec 07 §2.7 already names it for the agent's text line. D-053 says "about 90 characters a second"; matching it means retuning the token in the design source, which this task does not do.
7. **The accessible text is whole.** `TypedText` renders the shown part `aria-hidden` and the whole text in an `sr-only` span, so nothing is announced per keystroke; once the whole text shows it renders the plain text.

Why: it keeps rule 2 (nothing enters the reducer), the UI store's promise and rule 8's script as they are, and gives the live adapter a seam (`stage.run` with a `follow` clock) without a second pacer.


## D-057 · 2026-12-04 · Accepted · Claude (delegated by the owner)

**The contact draft card and its approval in the app (U-13, #113). Amends spec 01 §2 (`UiSchema`), spec 02 §4.2, §9.2, §10.2 and §11.2, and spec 03 §1, §4, §8 and §9.**

Spec 03 §8 says what the draft, the approval and the mock do; building them against the pacer, the wires and the fixture states settled seven things it left open, and the ruling of batch b-11's review on the approved draft's call ticket.

1. **`approval-response` costs its ticket.** Its cost in spec 02 §10.2 was `status` (300 ms), but an approved draft starts a call ticket `after-status` that flies for `ticket-call` (D-055): 1250 ms in all, so a quick send's result could land before its call. The cost is now `status + ticket-call` with the ticket on the `tool` wire, so the table already gives `hold` where that wire is not drawn (a phone: 300 + 420 ms) and 0 under reduced motion. The browser's events after `run-finish` do not pass through the pacer (spec 03 §1), so the approval module holds the outcome itself: it applies `tool-result` or `tool-error` no sooner than that cost after the decision. A denial starts no ticket and holds nothing. The hold changes only when the outcome is shown: its `atMs` and `durationMs` are the ones measured when the answer came (rule 3).
2. **The measured offsets.** The events after `run-finish` continue the run's `seq`, and their `atMs` is `run-finish`'s `atMs` plus the browser's own milliseconds (`performance.now`) since the card first showed the pending approval. `durationMs` is the request's own time. Nothing is typed for show.
3. **Until the scripted sequence exists, the contact run is a fixture.** `contactSequence` (spec 03 §8.1) needs the real gate and evaluator, which are S-3's and S-4's. Until then the `contact` query plays `tests/fixtures/contact-run.json` (`sample: true`) through `QUERY_FIXTURES`, like every featured query before S-6: in a build made with `NEXT_PUBLIC_E2E=1` only. Its events have the order and the field sources of spec 03 §8.1's table; its gate and eval details are written by hand and say so by the `sample` flag. A build without the flag has no contact run, as it has no other. Building the sequence is #174.
   **Amended by #174 (2026-12-05):** the sequence exists, and the interim above is over. `src/lib/replay/contact-sequence.ts` (server only) runs the real gate, the `draft_contact` tool with `{ intent: 'question' }` (the `{}` of the fixture was an input the tool refuses) and the real evaluator, through the live endpoint's own emitter. `page.tsx` builds it when `/` prerenders and passes the trace to `RunPlayer`, which plays it for the contact query **in every build**, with the badge reading `REPLAY · scripted`; `contact` is no longer in `QUERY_FIXTURES`. `contact-run` stays as the sequence written down (its gate and eval details are now the functions' own, its offsets 0 to 4), for the sheet and the unit tests, and `tests/unit/contact-sequence.test.ts` holds the two equal apart from the offsets.
4. **The form is a `ContactRequest`.** The card validates with `ContactRequestSchema` (spec 01 §1.8), not `ContactDraftSchema`, which accepts empty fields; a field's error shows once the visitor has edited it. The card is built from the run's own approval (spec 02 §7), not from a `block`.
5. **The mock and the test endpoint.** `postContact(request, { endpoint })` (`src/lib/contact/endpoint.ts`) is the one seam: with a null endpoint it is the mock (no request; `Not sent`, contact is not connected yet), otherwise it posts JSON to the endpoint, and only a 2xx whose body parses with `ContactResponseSchema` and says `sent` counts as sent. The page passes `/api/contact` only in a flagged build, and the card uses it only under `?contact=endpoint`, so the browser tests can intercept it; every other page load uses the mock. S-5 passes the real path.
6. **Where the outcome goes and where focus goes.** The note (`sending`, `Sent` with the server's message, `Not sent` with the error's, or the denial's) sits below the buttons, because spec 07 §3.10 lets a state add lines only there; spec 03 §8.3's "above the form" is amended. Focus, once the visitor decides, moves to that note while sending and after a send, and to `Start again` after a failure or a denial, so a button that turns disabled under focus never drops it to the page. `Start again` carries the form in the UI store (`contactCarry`, taken once by the next card) and plays the contact query anew.
7. **The drawer opens on `awaiting-approval`.** `drawerOnRun` opens it when the run leaves `running` for `finished` or `awaiting-approval`; the decision after that does not move it.

Also settled: `DraftCard.tsx` has no client directive (it runs inside the Answer tab's island, D-042's pattern), and its pure view `draft-views.tsx` is what `/e2e/states` renders for the draft card's seven states, from `contact-run` played and the approval module's own event builders. No design board shows the draft card, so the manifest gains no region or waiver.

Why: it keeps rule 3 (every offset and duration is measured; the hold only delays), rule 5 (the card never sends anything but through `postContact`, and the mock sends nothing) and the reducer's contract after `run-finish` unchanged.

## D-058 · 2026-12-04 · Accepted · Claude (delegated by the owner)

**How the design suite (#151, `pnpm test:design`) reads the boards and the page, and what its first run found. Amends spec 08 §4.2, §4.3, §5.1, §5.4, §5.6 and §8, and the waivers of D-040, D-045, D-048, D-051 and D-052 in `design/manifest.ts`. Decided under the owner's standing rule (D-037, as D-040).**

Spec 08 §5.1 describes the extractor; building it against the 24 pinned boards and a flagged local production build settled what it left open. The suite is `tests/design/` (its own Playwright configuration, one worker), `design/extract.ts` (an in-page half, self-contained, and a pure half the unit tests cover) and `scripts/design-suite.mjs`.

1. **It collects what a region draws.** An element is drawn when its visible box, after the viewport and every clipping ancestor, is at least 2 px each way, its `visibility` is `visible` and its effective opacity is above 0. `display: none` and `inert` end a subtree; an element not drawn is not compared but its children are walked (a `display: contents` row). **`aria-hidden` decoration inside a region is collected**, with no role: the gate's posts, a skeleton, the event ticks and the axis are drawn on both sides, and the boards draw them without the attribute. Spec 08 §5.1 skipped them, which would have left the boards' copies unmatched.
2. **`hidden` and `textFromRun` are selectors with reasons, kept per region name** (`HIDDEN`, `TEXT_FROM_RUN`) and given to every board's region of that name; a selector that matches nothing costs nothing. `hidden` lists the page's visually hidden elements no board draws (a phone gate's checks, the 820 and 390 events label, a tool card's caption where it shows none, the trace totals' heading); any other fails the region. `textFromRun` covers the timeline's bars (D-044 item 3), the Answer pane's run text and the trace's JSON. Run text sets no width unless it clips with an ellipsis, where the layout sets the box (a bar).
3. **Roles are compared, not tags.** `span` and `div` are both generic. The roles the page adds where a board draws plain text are listed with their decision (`ROLES_THE_PAGE_ADDS`): heading with the board's text (D-041), figure and img on the timeline (D-044), group on the trace view's buttons (spec 03 §7). A role waiver is allowed only where a decision or spec settles the page's role: the version tag (D-048) and the colophon's source link (item 7).
4. **A waiver carries `match: { selector, properties, widths? }`,** which the suite applies to the drawn elements of its region on either side. The type keeps `match` optional so older entries still read; the suite fails on a waiver without one, and on a stale one (its selector matches no drawn element of its region on that board). A waiver that matches but absorbs nothing is a note. Every existing waiver gained its `match`, naming what its prose already said or implied: the open drawer's height moves its top edge (`y`), the closed drawer's height its `transform`; the trace's longer JSON pushes lines and, at 390, the totals out of what is drawn (`presence`); the colophon's missing stack rows move the rows after them, the rules and the pane, and let more rules show; the MCP note pushes the recorded call out of the pane at 1440.
5. **Three waivers were stale and are removed**, because neither side draws what they name: the top bar's `.sp` spacer (zero height), the closed drawer's panels (translated out of view on both sides; D-041 still holds), and the phone gate's checks (now a `hidden` entry, item 2).
6. **Matching.** `BOARD_IDS` in the manifest maps v19's ids to the page's attributes (spec 08 said each region entry would; one table serves all). A key pairs only where it is unique on both sides. Inside a matched parent, text that is not the run's and occurs once among the siblings on each side pairs first whatever its tag (v19's trace totals are names then values in spans, the page's a description list); then the longest common subsequence of tag and first class not `type-*`, then of tag where the classes allow it, then what is left in order where both sides hold as many. Two siblings whose classes are both set and differ never pair: a run's JSON keys and strings would trade colours.
7. **Before reading, both sides are held still:** fonts ready, a beat for hydration, every infinite animation at its start and every finite one at its end. Without it a blink or a pulse read differently between two runs. The Geist package that `next/font` loads names its families `GeistSans` and `GeistMono`; they compare as the boards' `Geist` and `Geist Mono`.
8. **The first run found three differences no by-hand comparison named, each following a choice already made, waived under this entry:** the phone boards' shorter placeholder (D-040 item 3 kept one placeholder), the Answer pane's card tools and source ids starting elsewhere on their line because the run text before them is the fixture's (spec 08 §4.4), and the colophon's source row being a link (spec 03 §5.5).
9. **And two accessibility failures** (spec 08 §5.4), filed and marked rather than loosened: colour contrast of the uncalled tool cards at 390, and of the MCP run's dimmed context, gate and tools at 390 (#176, 3.33:1 and 1.86:1); and the timeline's lanes scrolling at 820 and 390 with nothing focusable (#177). Their regions are `expected-fail` on those boards: the board's axe run leaves them out and each runs as one test expected to fail, with axe over the region. Layout and style match on all of them.

- Not built: check 5.3 (no board names an interaction yet; spec 09 §7.2) and check 5.2 (`--pixels` refuses). The suite is not in CI: wiring it into the `browser` job touches `.github/`, a task of its own to `main` (spec 08 §5.5).
- Measured on the owner's Mac (spec 08 §5.6): one board 3.8 s, `--region drawer` over 21 boards 48.9 s, all 24 boards 72.5 s.

Why: rule 11 (a waiver the suite cannot check, or one that no longer applies, says something is verified that is not), and spec 08 §6 item 7 (no tolerance was widened: every difference the first run found is fixed in the matching, waived under a decision, or filed).

Known limits: the extractor's accessible names are the simple computation (label, labelledby, content, title), not the full algorithm; the in-page half and its drawn rule are checked by the suite's runs, not by unit tests.

## D-059 · 2026-12-04 · Accepted · Claude (delegated by the owner)

**The fixes of batch b-12's review (pull request #173), under the orchestrating session's rulings. Amends D-058 items 3, 4 and 9, D-057 item 5, the waivers of D-048 and D-051, spec 08 §4.2, §4.3, §5.1 and §5.4, and spec 03 §8.4.**

1. **A built region whose axe run waits for an issue keeps check 5.1 enforced.** D-058 item 9 made the regions held for #176 and #177 `expected-fail`, which ran their layout, style and axe checks as one test marked expected to fail: any failure counted as the expected one, so a magenta tool title in `running@390` stayed green. Such a region is now `enforced` with `axeExpectedFail: <issue>` (`axeWaits` in `design/manifest.ts`): its check 5.1 is a separate test that must pass, the board's axe run leaves it out, and one axe test over that region alone is marked expected to fail. `expected-fail` keeps its meaning for a region not built yet (spec 08 §4.2). The tests a board runs are `planBoard` in `tests/design/board.ts`, which the unit tests cover. All twelve held regions pass check 5.1.

2. **The draft card posts to any path it is given.** D-057 item 5 had the card post only under `?contact=endpoint`, so S-5 passing the real path, as spec 03 §8.4 said, would have left production on the mock. The page now passes a `ContactTarget` (`src/lib/contact/endpoint.ts`): a path is posted to on every approval, whatever the URL; `TEST_CONTACT_TARGET`, which `Board` passes only in a flagged build, posts to `/api/contact` only under `?contact=endpoint`; null is the mock. The URL is still read at the press (`sendTo`), never in render. A production build passes null today, and a flagged build without the parameter still uses the mock. S-5's change is `contactTarget={CONTACT_PATH}` in `Board`.

3. **The suite prints what it reports.** The unmatched counts per side (spec 08 §5.1) and the waiver notes were Playwright annotations, which the `list` reporter never prints, so a passing run showed neither. Each region test now prints its counts and the waiver test its notes to the run's output, as well as annotating them.

4. **The roles the page adds are scoped like waivers.** D-058 item 3's `ROLES_THE_PAGE_ADDS` was a table in the extractor keyed on the role alone, so a page element of any region given `img`, `figure` or `group` paired with a board element without a role and passed. The table moves to `design/manifest.ts`, one entry per region and page-side selector, with `states` and `widths` where the element is drawn on only some boards (the tools heading at 1440 and 820, the bars on the run states, the trace view's group on the trace boards). Only an element an entry matches may carry its role. The suite fails an entry that holds on a board and matches no drawn page element there (stale) or excuses no pair (unused); `design:source --check` fails one without a region, selector, role or reason. The extractor now gives `<figure>` its implicit role, `figure`, which it had left out, so the timeline's lanes entry is the one that excuses it rather than a role never computed. With the headings scoped to their columns and the timeline, the house rules' heading in the Colophon tab is no longer excused by the table: its waiver (spec 03 §5.5, D-052) is what absorbs it, which it had not on any board before.

5. **A waiver that absorbs nothing fails.** D-058 item 4 reported a waiver that matched elements but absorbed no difference as a note; item 3 above printed the notes, and three waivers had one. Each now fails the run on a board where it holds and excuses nothing, as a stale one does, so the notes are gone. The three are fixed, not excused: `BOOT_MARK_STILL` (D-048 item 6) is removed, because the boards' mark is read at the same opacity as the page's once both sides hold their animations still (D-058 item 7); the trace totals' second waiver (D-051), which moves the drawer at 390, carries `widths: [390]`; and the timeline's short bar `#4 get_projects` at 390 (the `shortBars` waivers of the answer and trace boards) names `padding` only, not `width`, because there it is about 11 px wide on the page and 12 on the board, within the 1 px box tolerance, while its padding still differs. Spec 08 §4.3 says an unused waiver fails.

6. **The extractor does what spec 08 §5.1 says in three places it had not.** Fonts: it kept the families that had any loaded face and checked a text element's first family against them, so text at a weight or style whose face never loaded passed while another face of the family had. It now asks, per text element, for a loaded face of that family whose weight range holds the weight in use and whose style is the one in use, and for `document.fonts.check` with that style and weight. Alpha: compared after rounding to three places, now exactly as parsed. Clipping: the visible box applied ancestors' `overflow` and the element's own `clip` only; it now applies the `clip` of the element and of every ancestor that is absolutely positioned (where `clip` applies at all) and the bounding box of a `clip-path` basic shape (`inset()`, `circle()`, `ellipse()`, `polygon()`) on either, so the project's visually hidden pattern, `clip-path: inset(50%)`, reads as not drawn without an `overflow: hidden` beside it. A `clip-path` the helpers cannot read (a `url()`) clips nothing. The pure parts are `pageKit` in `design/extract.ts`, which the unit tests call in Node and the suite sends to the page with `extractRegions` (`extractScript`). The first full run after the change found nothing new: every board passes, with the same unmatched counts.

Why: rule 11 throughout. A region waiting for an accessibility fix must not stop being checked for anything else (item 1); a seam S-5 is told to use as written must do what it says (item 2, with rule 5 unchanged: `postContact` is still the one sender, and the mock sends nothing).

## D-060 · 2026-12-04 · Accepted · Claude (delegated by the owner)

**A quiet card dims its frame, never its words (#176). Amends spec 07 §1 rules 3 and 9, §2.7 (`opacity-quiet`), §3.2, §3.4 and §3.7 (the `quiet` rows) and §4.1 (`run-start` 1b, `tool-call` 2a); D-042 item 7 (quiet cards stay at `opacity-quiet`); spec 08 §5.4 (where contrast is tested); the v19 prototype and the pinned v19 boards and design system (`.node[data-quiet]`, the notes on `color-text-faint`, `opacity-quiet` and `duration-dim`).**

What was measured, before the change, on a flagged local production build (`NEXT_PUBLIC_E2E=1`, each state through `/?state=`), with Chromium's computed colours composited down each text element's ancestors from the canvas (each background over what lies under it, each opacity as a group), and with axe 4.14 (`@axe-core/playwright`, `color-contrast`) scoped to the `context`, `gate` and `tools` regions:

1. **Where the colours came from.** A quiet card was `opacity: var(--opacity-quiet)` (0.38) on the whole card (`.node[data-s="quiet"]`, as v19's `.board[data-run] .node[data-quiet]`). The issue's `#646567` is `color-text-primary` (a tool's name and title, a context card's title) at 0.38 over `#0c0d10`, which is `color-bg-surface` at 0.38 over `color-bg-canvas`; its `#3c4046` is `color-text-muted` (a context card's line, the gate's label and verdict) at 0.38. axe: 3.33:1 and 1.86:1. Computed here: 3.22:1 for the names and titles, 1.81:1 for the lines, the captions and the gate, and 1.66:1 for the `MCP` tag and the gate's check names (`color-text-faint` at 0.38).
2. **Why axe saw it at 390 only.** The same cards fail the same way at 1440 and 820: `running` has `get_about` and `draft_contact` quiet at every width, and `mcp` the seven context cards, the gate and four tools. At 1440 and 820 the wire layer (`.wires`, absolutely positioned over the board) is the topmost element over every column, so axe left every text node of the three regions `incomplete` with `bgOverlap` (40 to 43 nodes per state at 1440, 37 at 820) and reported no violation; the suite counts violations only. At 390 the wires are not drawn and axe measured them. #181 is the suite's gap.
3. **The drawer's dim is a second cause.** At 1440 and 820 the open drawer takes the columns to `opacity-behind-drawer` (0.5), which on its own takes their text to 2.07 to 2.60:1, and with a quiet card to 0.19 (1.22 to 1.63:1). That dim is not a quiet card's look and is not settled here: #180.

What changed:

1. **Quiet is a frame, not an opacity.** The card keeps `opacity: 1`. Its background, its border and the `MCP` tag's hairline take `opacity-quiet` as their alpha (`color-mix(in srgb, <token> calc(var(--opacity-quiet) * 100%), transparent)`), and its top highlight becomes `shadow-inset-top-quiet` (`shadow-inset-top`'s 0.05 white times 0.38, a token added for it), so the frame recedes exactly as far as v19's did, and every word in it goes to `color-text-faint`. (The tag's hairline and the highlight were added in place by the batch's review, finding 5: they had stayed at full strength.) The token's value does not move. The change is made in the prototype (`docs/design/concepts/agent-v19.html`), in the pinned boards' three stylesheets (`design/source/canvas/assets/v19-*.css`), whose boards now draw the same, in the design system's notes (`README.md`, `motion.md`, the `usage` of `color-text-faint`, `opacity-quiet` and `duration-dim` in both copies of `tokens.json`), and in `src/components/board/board.css`. In place of `opacity` over `dim`: entering quiet, the background, the border and every word in the card fade over `dim`; leaving quiet (only on a tool's first call, into `active`), the background and every word fade back over `dim` and the border takes the live accent over `status`. A word with no transition of its own takes `color` over `dim` from a rule of no specificity, so the gate's checks and verdict keep `status` for their live colours. (Amended in place by the batch's review, findings 1 and 2: the words had jumped and the border's timing disagreed with spec 07.)
2. **`color-text-faint` is the floor for text, and it is measured.** On the four grounds: 4.62:1 on `color-bg-elevated`, 4.98:1 on `color-bg-surface`, 5.17:1 on `color-bg-sunken`, 5.31:1 on `color-bg-canvas`, and 5.21:1 on a quiet card's frame (WCAG 2 relative luminance of the token values). v18's claim of 4.5:1 or better on every surface holds. Rule 3 now says that dimming never takes text below it.
3. **What it looks like.** A quiet card is a hollow card with grey words; a card the run used keeps its `color-text-primary` title and its lit border, so the difference reads at a glance (looked at in a browser at 1440 and 390, `running` and `mcp`). A quiet card and `get_lab`'s `later` card are told apart by `later`'s dashed border and its "after launch" caption, which stays `text-muted` while a quiet card's words are all `text-faint`; during a run the `later` card therefore reads brighter than the quiet cards, and whether it should recede too is left to the owner and the milestone's QA pass. (Corrected in place by the batch's review, finding 6: this said they differed only by the border.)
4. **The checks.** The `axeWaits(…, 176)` entries are gone from `design/manifest.ts`: `tools` on `running`, `answer` and `trace` at 390, and `context`, `gate` and `tools` on `mcp@390` are enforced with no wait, and the suite passes them. `tests/e2e/contrast.spec.ts` computes the contrast of every word of every quiet card at 1440, 820 and 390 in `running` and `mcp` (the drawer closed at 820 and wider, because of #180), and that each quiet card is opaque with its background's alpha at `opacity-quiet`; against the old stylesheet all six of its tests fail on the contrast, at every width.

Why: WCAG 2.2 SC 1.4.3 (4.5:1 for text under 18 px, as all of these are) applies to a quiet card: it is visible, and an unused tool card is still a button that plays its run. An opacity on the card can never pass it: `color-text-primary` at 0.38 is 3.3:1, and no opacity below about 0.8 leaves `color-text-muted` at 4.5:1. Dimming the frame keeps the cue and keeps the words readable (spec 07 §1 rule 9), with colour from tokens only (rule 7). The owner's standing preference, design first, is why the prototype and the pinned source changed before `src/`.

Known limits: the pinned boards and design system were edited in the repository and re-pinned with `pnpm design:source --record`, not pulled from their claude.ai artifacts (spec 08 §7 step 2), so the two artifacts are behind the pin until the owner publishes the same change to them. The computed contrast composites backgrounds and opacity only; it ignores the inset top shadow (5 % white, one pixel) and anti-aliasing.

## D-061 · 2026-12-04 · Accepted · Claude (delegated by the owner)

**The run timeline's lanes are a tab stop only while they scroll (#177). Amends spec 02 §4.2, §8 and §14, spec 07 §3.6, §5 and §8, spec 08 §5.4 and ARCHITECTURE §12; ends the timeline's `axeExpectedFail` of D-058 item 9 and D-059 item 1. D-060 is left to #176, which runs in the same batch.**

The design suite's first run found the lanes (`figure.run__lanes`) scrolling at 820 and 390 with nothing focusable in them (axe 4.14, `scrollable-region-focusable`) on the running, answer and trace boards. Measured on a flagged build in the `answer` state, they scroll **down**, not sideways as the issue says: the card is 250 px below 1024 px, the figure shows 177 px of 202 (`overflow-y: auto`), and `overflow-x` is hidden; at 1440 × 900 they show 280 of 280. Headless Chromium 157 already lets Tab reach such a scroller and scroll it by the arrow keys (its keyboard-focusable scrollers), but other browsers do not, and axe goes by `tabindex`.

1. **Focusable only while they scroll, not at every width.** A tab stop on lanes that fit would do nothing, and an idle board, a short run or a wide screen would carry one. `scrollsByKeyboard()` (`src/lib/ui/scroll-region.ts`) is true when an axis whose overflow is `auto` or `scroll` holds more than one pixel beyond the box (one pixel is the rounding the lanes show across at every width, which hides nothing). The `RunTimeline` island reads it in a layout effect that runs when the number of rows changes (a run starting, a tool lane opening) and from a `ResizeObserver` on the figure (a viewport change, a breakpoint, the short-screen row height), and passes `tabIndex={0}` to `TimelineView` while it holds. **While the lanes hold focus the stop stays, whatever they measure, and it is measured again on `blur`**: removing `tabindex` from the focused element moved focus to `<body>` when a resize stopped the lanes scrolling, so the next Tab started from the top of the page (the batch's review, finding 4; amended in place). This is UI state about the drawn box: it never enters the run store, reads no event and shows nothing (rules 2 and 3).
2. **The server renders no tab stop.** With no run the lanes hold the empty sentence and never scroll, so the prerendered page, with or without JavaScript, has no stop that cannot scroll anything (rule 9). `/e2e/states` renders `TimelineView` without the island and has none either. The empty sentence spanned four fixed rows, which on short desktop screens (16 px rows) made the lanes 76 px tall in a box of 59, so at 1280 × 640 and 1366 × 650 they scrolled blank space and took a stop (the batch's review, finding 3). It now sits in one row capped at four rows' height and never taller than the box (`minmax(auto, …)`); measured on a flagged build from 320 to 1920 px wide and 480 to 1366 px high, with and without JavaScript, the empty lanes never overflow. `RunTimeline` also gives the empty drawing no stop whatever it measures. (Amended in place by that review.)
3. **One role, one name, the page's ring.** The figure keeps its role and its name, the meta line (spec 02 §8); no `region` role or second label is added, because the section around it is already named "Run timeline". The ring is the global `:focus-visible` rule (spec 07 §5), so it looks like every other focusable thing on the page. The one `jsx-a11y/no-noninteractive-tabindex` report this raises is disabled on that attribute, with the reason beside it.
4. **Tab order.** The lanes come after the ask box's chips and before the first tool card, in DOM order; the gate and the agent card have no stop between them, and on a phone the visual order (ask, gate, agent, timeline, tools) is the same. Spec 07 §5 lists it.
5. **The prototype first.** `docs/design/concepts/agent-v19.html` gives its lanes `role="figure"`, names them by the meta line while a run is drawn, and makes them a tab stop while they scroll (`lanesFocus()`, called after each draw and from a `ResizeObserver`). No pinned board draws a focused state, and the boards' CSS already carries the same universal `:focus-visible` ring, so no board, token or pinned file changes.

- Verified: `tests/unit/scroll-region.test.ts`; `tests/e2e/timeline.spec.ts` at 820 and 390 in three states (Tab lands on the lanes, the ring is `color-focus-ring` at 2 px, the arrows, `Home` and `End` scroll, the next stop is the first tool card, axe's rule passes), at 1440 (no stop), across a resize and across a played run, against a flagged local production build; eight of those ten tests failed on a build made before the change (run before `ArrowUp` and `Home` were added to them; the two that passed are the 1440 and server-HTML checks, which hold either way). The design suite then passes the timeline on all 24 boards with no wait. The prototype was opened at 820, 390 and 1440 in the `answer` state and its lanes carried `tabindex="0"`, `tabindex="0"` and none.

Why: WCAG 2.1.1 (a keyboard must reach content that only scrolling shows) without adding a stop that does nothing, and rule 11: the timeline's axe check now runs in each board's axe run instead of waiting.

Known limits: a change in the lanes' content height that neither changes the number of rows nor resizes the figure would not be measured; the rows are a fixed height in CSS, so none is known. Only Chromium runs the browser suites (spec 09), so the behaviour in Safari and Firefox is reasoned from `tabindex`, not run.

## D-062 · 2026-12-04 · Accepted · Claude (delegated by the owner)

**The board behind the open drawer recedes by its frames, never its words (#180), under the orchestrating session's ruling on the issue. Amends D-045 item 6 (the dim was `opacity-behind-drawer` on the three column wrappers); spec 03 §5.1; spec 07 §1 rules 2, 3 and 9, §2.6 (`shadow-inset-top-behind`, `shadow-inset-top-quiet-behind`), §2.7 (`opacity-behind-drawer`), §3.9 (the drawer's `open` row) and §4.3 (drawer 1b); spec 08 §5.1, §5.3 and §5.4; the v19 prototype and the pinned v19 boards and design system. Follows D-060, which did the same for a quiet card.**

What was measured, before the change, on a flagged local production build (`NEXT_PUBLIC_E2E=1`, each state through `/?state=`, reduced motion so every state is at rest), with Chromium's computed colours composited down each word's ancestors from the canvas (each background over what lies under it, each opacity as a group), every visible word of the three columns while the drawer is open:

1. **Every word under 4.5:1 but the segments.** With the columns at `opacity: 0.5`, the words under 4.5:1 were 49 of 68 on `welcome@1440`, 68 of 83 on `answer@1440` and `trace@1440`, 68 of 72 on `mcp@1440`, 49 of 68 on `colophon@1440`, and 42 of 61, 61 of 76, 61 of 76, 61 of 65 and 42 of 61 on the same states at 820. The lowest was 2.07:1 everywhere (the model name, the timeline's labels, the `MCP` tags); the column heads 2.13, the context lines and tool captions 2.33, the gate 2.33 to 2.60, the steps 2.37, the chips 2.40, the timeline's segments 3.28 to 3.67. Axe saw the same once #181 let it measure the columns (D-063), and held 56 regions on #180.
2. **The drawer is not a modal.** The board behind it stays usable (spec 03 §5.1), so the columns cannot be made `inert` and their text is text a reader sees: WCAG 2.2 SC 1.4.3 applies to it.

What changed:

1. **The columns stay opaque and recede by their colours.** At 768 px and wider, the board keeps each colour token under a `--front-*` alias, and the three column wrappers redefine the tokens inside them, weighted by a registered `--behind` (`@property`, a `<number>`, inherited, 0 at rest). The wrappers also declare `--behind: 0`, so an engine without `@property` (Firefox before 128, an older webview), which takes it as an ordinary custom property that never transitions, draws the closed board exactly as in front and switches to the open dim at once (review of batch b-14, finding 1; `tests/e2e/drawer.spec.ts` deletes the `@property` rule and compares every painted colour, closed and open). Every ground, border, hairline and signal fill (`bg-surface`, `bg-elevated`, `bg-sunken`, `border-subtle`, `border-active`, the five signals and their `-dim`s) is its front colour at `1 − --behind × (1 − opacity-behind-drawer)` alpha, and every word's painted fill (`-webkit-text-fill-color`) is mixed toward `text-faint` by `--behind`, its `color` left as it is (item 3 says why). The wrappers set `color: var(--color-text-primary)` themselves, so a word that inherits its colour takes the page's text colour. `.board:has(> .drawer[data-drawer="open"])` sets `--behind: 1` and switches the top highlight to `shadow-inset-top-behind` (`shadow-inset-top`'s alpha times 0.5) and, on a quiet card, `shadow-inset-top-quiet-behind`; a shadow never animates, so it switches. On a phone nothing changes.
2. **The words that keep their colour.** A live signal's word keeps its front signal colour: the gate's verdict (`pass` in `signal-eval`, 7.59:1; `refuse` in `signal-hitl`), the active step's label and the think line's cursor (`signal-agent`). A timeline segment's word keeps `text-primary` (11.58 to 12.99:1 on its receded fill), because faint on a receded signal fill measures about 3.5 to 3.9:1; an open segment (the run's live span, a live signal) keeps its front fill and its `bg-canvas` word behind the drawer, and does not recede. As first written, its word turned to `text-primary` as the bar receded; the word switches colour at one point while the fill fades over `dim`, and no switch point keeps both sides at 4.5:1, so mid-move it measured 1.66 to 3.24:1 (review of batch b-14, finding 6; amended in place, as this decision was written in the same batch). `tests/e2e/contrast.spec.ts` holds the move at eleven points of `dim`, opening and closing, on `running` at 1440 and 820, and needs every open bar's word at 4.5:1 or better at each; against the first form all four failed. Everything else is `text-faint` or above: 5.01 to 5.31:1, the floor of spec 07 rule 9.
3. **The motion.** `--behind` transitions over `dim` with `standard`, on the three wrappers, both ways; reduced motion sets it at once (the global rule). Spec 07 rule 2 now lets it animate: it is a number that only weights colours. Every card and word inside has its own colour transitions for its status, and a colour that changes every frame restarts its transition every frame and chases `--behind`, finishing up to its own duration late (measured: about 850 ms instead of 400 ms at `answer@1440`). As first written, this item answered that by zeroing every duration inside the columns while `--behind` moved, which also dropped any status change that landed in those 400 ms and stopped the approval pulse, whose duration computed to 0 (review of batch b-14, finding 2: a follow-up asked from the open drawer closes it in the same render that sets its tool cards quiet, and their quiet fade did not start for about 450 ms). What it is now, amended in place since this decision was written in the same batch:
   - Every element in the columns, and every pseudo-element it draws, weighs the tokens by its own `--b`, so no colour is inherited half-way from a parent.
   - Where the element has no colour transition of its own, `--b` is `--behind` and its colours follow it frame by frame.
   - Where it has one (a card, a step, the gate's posts and checks and their marks, a tool's dot, the `MCP` tag, a timeline segment, a chip, the ask box, the agent's core), `--b` is `--behind-to`, which the open rule sets to 1 beside `--behind` and which never transitions: its colours change once, in the frame the drawer's attribute changes, and run on their own token (`fast`, `status` or `dim`, none longer than `dim`), so they land within `dim`. A status change in the same render runs with it from the same frame. The ask box gains a `background-color` transition over `dim` at 768 px and wider for this.
   - The words recede by their painted fill, not their `color`: the fill has no transition, so it follows `--behind`, and a word's `color` keeps its status transitions untouched. A mark drawn in its word's colour (the error triangle) keeps that colour and recedes by its `stroke-opacity`, except in the gate's refusal verdict, which keeps its colour behind the drawer.
   - Nothing is zeroed, so the approval pulse runs at its `status` period throughout.
4. **The design came first.** The v19 prototype (`docs/design/concepts/agent-v19.html`), the pinned canvas's per-width CSS (`v19-1440.css`, `v19-820.css`, `v19-390.css`, whose stale opacity transition on the columns is gone), the design system's `tokens.json`, `motion.md` and `README.md`, re-pinned with `pnpm design:source --record`; `pnpm design:tokens` generated the two shadow tokens. No other token value changed.

5. **The approval pulse dims the frame too** (review of batch b-14, finding 3; amended in place, as this decision was written in the same batch). The `draft_contact` card awaiting approval pulsed by `opacity` 1 ↔ 0.6, which took its words to 3.91:1 at the trough in front of the drawer and 3.4:1 behind it. It now pulses its border and background to 0.6 of their alpha and back (`await-frame`, `status`, alternating), and its words stay as they are: 4.5:1 or better at every point of the pulse, measured at five points of an iteration at 1440, 820 and 390, in front and behind (`tests/e2e/contrast.spec.ts`). The agent's core, a mark with no words, keeps the opacity pulse. The prototype and the pinned canvas CSS at all three widths changed with it, re-pinned.

What it looks like: the same as before for the frames, which take the same 0.5 as an alpha that they took as an opacity; the titles nearly so (`text-faint` is close to `text-primary` at 0.5 on these grounds); the small words (captions, telemetry, the steps, the tags), which an opacity took to about 2:1, are brighter, at the floor. Behind the drawer the board reads as receded: grey words, dim frames, only the verdict, the timeline's words and its open bar lit. Looked at in a browser at `answer@1440` and `trace@820`.

The checks:

- `tests/e2e/contrast.spec.ts` measures every word of the three columns behind the open drawer at 1440 and 820 on `welcome`, `running` (opened by its toggle, so the run's live states are behind it), `answer`, `trace`, `mcp` and `colophon`, that the columns' opacity is 1, and that every background, border side and shadow in them takes exactly `opacity-behind-drawer` times its alpha with the drawer closed (to 1/255; a neutral mark already at `text-faint` stays there). Against the old stylesheet all twelve fail on contrast.
- `tests/e2e/drawer.spec.ts` checks the `--behind` transition on the three columns (`dim`, `standard`) and that nothing is left transparent; that every transition inside the columns starts in the frame the drawer's attribute changes, none later, and every colour has landed by `dim` and two frames, opening and closing, at 1440 and 820; that a follow-up asked from the open drawer starts its cards' quiet fade over `dim` in the frame they go quiet; and that the approval pulse runs at its `status` period on every frame while the drawer moves. On the first form of item 3 the last three failed (74 transitions starting late; no quiet fade for about 450 ms; no pulse). The words are measured by their painted fill (`tests/e2e/contrast.spec.ts`), and the design suite compares the fill as a colour of its own (spec 08 §5.1).
- The design suite: the 56 `axeExpectedFail: 180` marks are gone and the `axeWaits` helper with them; every column of the ten drawer-open boards is in its board's axe run and passes.

Why: rule 11 and WCAG 2.2 SC 1.4.3, as in D-060. An opacity on the columns can never keep `text-muted` at 4.5:1 below about 0.8, and a dim of 0.8 would not read as behind. A frame dim keeps the cue and the words. A filter (rule 2 forbids it) or an overlay would dim the words too.

Known limits: the pinned boards and design system were edited in the repository and re-pinned, not pulled from their claude.ai artifacts (spec 08 §7 step 2), so the two artifacts are behind the pin until the owner publishes the change (#184 tracks this for batch b-13's changes). The contrast is composited from backgrounds and opacity and ignores the 1 px top highlight. Two colours snap rather than fade as the drawer moves: an active tool card's scan line, whose colour is set on the card, and, in the prototype only, the boot's assembling cards, whose `.enter` transition replaces the card's own. The chips and the ask box's border recede over `fast`, not `dim`, as they run their own token.

## D-063 · 2026-12-04 · Accepted · Claude (delegated by the owner)

**The design suite's axe run measures colour contrast in the columns at 1440 and 820 (#181), under the orchestrating session's ruling on the issue's options. Amends spec 08 §4.3, §5.4 and §5.6; extends D-059 item 5 to contrast waivers. D-062 is left to #180, which runs in the same batch.**

What was measured, on a flagged local production build (`NEXT_PUBLIC_E2E=1`), axe 4.14.1 through `@axe-core/playwright`, every active board's compared regions:

1. **Why axe measured nothing there.** Two `aria-hidden` layers lie over the whole board at 1440 and 820: the tickets' layer (`.tickets`, z-index 4), which left every word of the columns `incomplete` with `bgOverlap`, and the wire layer (`.wires`), which with the tickets alone hidden still left 16 nodes of `running@1440` `incomplete` with `imgNode`. An active tool card's scan line (a `::after` hairline) left its words `pseudoContent`, and an open bar's label in the timeline stayed `bgOverlap` at 820 and 390 until its grid and now lines were hidden too. On `running@1440`, axe passed 12 contrast nodes and left 76 incomplete; with the five entries below out of view it passes 87 and leaves one, the drawer toggle's glyph. The suite counted violations only, so all of it passed.
2. **What it found once it could see.** The board behind the open drawer, at 1440 and 820, on the welcome, answer, trace, MCP and Colophon boards: the columns' words that show (at 1440, those above the drawer's edge) fail, dimmed by `opacity-behind-drawer`: 2.07 to 2.60:1 on `answer@1440`, as axe reports them. That is #180.

What changed:

1. **Decoration over the text is taken out of axe's view, in the test only.** Before each axe run the suite checks and then hides, with a stylesheet added to its own copy of the settled page, the entries of `AXE_OUT_OF_VIEW` (`tests/design/board.ts`): `.wires`, `.tickets`, `.tool[data-s="active"]::after` (the scan line), `.run__grid` and `.run__now` (the timeline's grid and now lines), each with its reason. Every entry must be `aria-hidden` with no text where it lies inside a region, or a pseudo-element with no content; `outOfViewProblems` fails the run otherwise, so the list cannot quietly come to hide something a reader sees. Nothing on the page changes: not its markup, its stylesheet or its z-order.
2. **An `incomplete` `color-contrast` result fails the run**, named with the node and axe's `messageKey` (`answer@1440 · axe  color-contrast incomplete (nonBmp)  .dtog  in drawer  axe measured no contrast`), whatever its impact, in every region an axe run covers. Two things keep such a node from failing:
   - **It is covered.** An opaque element of another compared region is topmost at the centre and four inset corners of every line box of its text (`describeAxeNodes`): fully opaque on the way up to the document, with an opaque background on the way up to that region whose box holds the sampled point. A background whose alpha cannot be read throws, naming it, and fails the run (review of batch b-14, finding 5, amended in place: as first written, opacity was checked only up to the covering region, an opaque background anywhere on that way counted even where its box did not hold the point, and an alpha it could not read counted as opaque). This is the open drawer over the columns at 1440, where axe says `bgOverlap` of text no one can see (37 nodes on `answer@1440`, 49 on `trace@1440`). A point outside the viewport, a point where the node itself or its parent is topmost, or a translucent cover is not covered.
   - **A contrast waiver names it.** A waiver whose `match.properties` holds `color-contrast` absorbs the `incomplete` nodes its selector matches in its own region, and only those whose `messageKey` is among its `match.messageKeys`, never a violation; a contrast waiver that names no `messageKey` fails the run (review of batch b-14, finding 4, amended in place, as this decision was written in the same batch: as first written, a waiver absorbed any reason axe gave, so the open pane's waiver would have hidden a real `bgOverlap` or a contrast failure axe could not finish measuring on the same text). Its uses come from the board's axe runs, and one that absorbs none on a board where it holds fails the run, as any unused waiver does (D-059 item 5). Two are needed, each with the ratio composited by hand as `tests/e2e/contrast.spec.ts` does: the drawer toggle's `▴` (`DRAWER_TOGGLE_GLYPH`, `messageKeys: ["nonBmp"]`, 6.05:1; an icon, SC 1.4.11) on every board at 1440 and 820 that draws the drawer, and the open pane's paragraphs and card titles at 1440 on the welcome and answer boards (`DRAWER_TEXT_OVER_COLUMNS`, `messageKeys: ["elmPartiallyObscuring"]`: axe compares the stacks of a word's line boxes all the way down, under the drawer's opaque background too; 5.61:1 and better).
3. **Each axe run prints what it measured**, passing or not: the contrast nodes passed, failed and incomplete, and of the incomplete how many were covered, waived and failing. The counts are axe's own, node by node.
4. **The drawer-open boards wait for #180.** On the welcome, answer, trace, MCP and Colophon boards at 1440 and 820, the context, ask, gate, agent and tools, and the timeline wherever it shows above the drawer (at 820, and on `welcome@1440`), carry `axeExpectedFail: 180` (56 regions). Their check 5.1 still runs and passes; each one's own axe test fails, on colour contrast alone, and fails the run as soon as it passes. #180 removes the marks when its fix makes them pass.

- Verified: `tests/unit/design-extract.test.ts` (the out-of-view list and its stylesheet; `axeFindings` failing an incomplete node, passing a covered one, absorbing one by a waiver of its own region only, and only for a `messageKey` the waiver names, counting; `checkWaivers` failing an unused contrast waiver and one that names no `messageKey`; `describeAxeNodes` against stand-in elements: covered under an opaque background, not where the background's box misses the point or a wrapper above the region is translucent, and throwing on an alpha it cannot read; the #180 marks lying only on the drawer-open boards' columns at 1440 and 820). The whole suite over the 24 boards (`pnpm test:design --build`, 2026-12-04): 275 tests, 219 passing and 56 failing as expected on #180, none unexpected, 125.7 s. And a deliberate regression: with the tool cards' captions set to `color-border-active` in `board.css`, `pnpm test:design --board idle@1440` failed its axe test naming the five captions, while the suite before this change, against the same build, passed that axe test and failed only check 5.1's colour. The change was reverted.

Why: rule 11. A check that reports nothing where it measured nothing says something is verified that is not, and spec 08 §5.4 named contrast as where `color-text-faint`'s floor is tested. Hiding decoration in the test, rather than moving the wires under the columns, keeps the design as it is (the owner's preference: design first). Text under an opaque sheet has no contrast to meet (WCAG 2.2 SC 1.4.3 is about text that can be seen), so it is measured as covered rather than waived board by board, which would tie a waiver to the drawer's height.

Known limits: "covered" samples five points per line box, so a word whose visible sliver lies between them would read as covered; the drawer's edge is straight and the sampled corners are 1 px inside each box, so none is known. axe's `incomplete` results of other rules (`label-content-name-mismatch` on the ask box) are not made failures here. `tests/e2e/contrast.spec.ts` keeps its own composite of the quiet cards: it closes the drawer and measures at all three widths, which axe now does with the drawer as the state opens it.

## D-064 · 2026-12-05 · Accepted · Claude (delegated by the owner)

**S-1 ships the deployed guard and a length-only gate behind the gate's type (#115). Amends spec 04 §1, §2 step 2, §7 and §11 (finding R1 moves from S-2 to S-1); D-030 is unchanged, and S-4 still builds the gate.**

1. **The deployed guard is S-1's.** `POST /api/agent` answers `live-off` when `LIVE_AGENT` is not `on`, when `VERCEL_ENV` is `preview` or `production` (until Y-1's limits exist), and when there is no `ANTHROPIC_API_KEY`, in that order and before the body is read. Spec 04 gave the guard to S-2; the orchestrating session moved it to S-1, so the endpoint never exists in the repository without it. S-2 does not redo it.
2. **A seam for the gate, not the gate.** The run's order is `run-start`, `gate-result`, `context-ready` (spec 04 §1), and the reducer and `TraceSchema` refuse a context without a gate, so S-1 cannot stream a run without a `gate-result`. It ships `Gate`, the function type S-4 implements, and `lengthOnlyGate`: the `length` check of spec 04 §7.2 runs for real (it needs no list, and it is the check a whitespace-only prompt must fail), and `injection`, `on-topic` and `personal-data` pass with the detail "not run yet: the input gate arrives with S-4". A pass from them claims nothing, and their detail says so where the gate card shows it (rule 3). S-4 replaces the function behind the same type; the route does not change.
3. **The evaluator is a seam too.** `runAdapter` takes an optional `evaluate`, called on `finish` before `run-finish`. Without it no `eval-result` is emitted, which the reducer already accepts.

- Verified: `tests/unit/agent-route.test.ts` (live-off with the switch off before the body is read, on a preview and a production deployment, and without a key; the model is never called), `tests/unit/gate-seam.test.ts` (the length check passes and fails; the other three say they were not run; the result parses as a `gate-result`), and `tests/unit/live-adapter.test.ts` (the evaluator seam's place before `run-finish`), with `corepack pnpm check` on 2026-12-05.

Why: the coordinator's brief for S-1 kept the gate in S-4 and the guard in S-1. A live run without the guard would be one push away from a deployment that answers with the owner's key; a run without a `gate-result` would not reach the board at all.

Known limits: until S-4, a live run's gate card shows three passes that were not checks, each saying so in its detail. Live mode is off everywhere but the owner's machine, and no trace is recorded before S-3 and S-4 (spec 04 §9), so no visitor sees them.

## D-065 · 2026-12-05 · Accepted · Claude (delegated by the owner)

**`POST /api/agent` runs a live model call only on a known-local development server, and only for a same-origin request from a loopback host. Amends D-064 item 1 (the deployed guard was a deny-list) and spec 04 §1, §2 and §11 (R1); spec 06 §1 gains `VERCEL` and `NODE_ENV`. From the security review of batch b-19 (M1).**

1. **The guard is an allow-list and fails closed (M1).** D-064 refused `VERCEL_ENV` `preview` and `production` and let everything else through, so `VERCEL=1` without `VERCEL_ENV`, `next start` and any other host reached the model. Now a live run needs all three of: `NODE_ENV` is `development` (Next.js sets it under `next dev` only; `next build` and `next start` set `production`), `VERCEL` is unset, and `VERCEL_ENV` is unset. Anything else answers `live-off` before the body is read. `isLocalDevelopment()` in `src/env.ts` is the one place the rule lives; both variables are rows of the server table, read there and only there (rule 10).
2. **No local flag.** An explicit "this is local" variable was considered and left out: a flag is a value someone can set on a host that is not local, and the recorder does not need one.
3. **A live run answers only a same-origin request from a loopback host, with a JSON body (M2).** Before the body is read, `checkLiveRequest()` refuses a `Host` that is not `localhost`, `127.0.0.1` or `[::1]` (403), an `Origin` other than the request's own (403), a `Sec-Fetch-Site` other than `same-origin` or `none` (403), and a `Content-Type` other than `application/json` (415), each as a `bad-request` naming the field, so the refusal schema does not change. And `pnpm dev` binds `127.0.0.1` (`next dev --hostname 127.0.0.1`, from `node_modules/next/dist/docs/01-app/03-api-reference/06-cli/next.md`, whose default is `0.0.0.0`). The review's probes, a `text/plain` body from a cross-site `Origin`, a foreign `Host` and `Sec-Fetch-Site: cross-site`, each reached the model.
4. **The body is capped (M3).** `request.json()` read any body whole: the review's three 200 MB bodies took the dev server from 219 MB to 1.3 GB. `readCappedBody()` reads at most `BODY_MAX_BYTES`, `MAX_PROMPT_CHARS × 6 + 64` (1,864 bytes), the largest body `AgentRequestSchema` can accept with every character escaped as `\uXXXX`. A `Content-Length` past it is refused with 413 before a byte is read; a body without one is read chunk by chunk and cancelled at the cap; then `JSON.parse`.
5. **The provider's URL is fixed (M4).** Built without a `baseURL`, `@ai-sdk/anthropic` 4.0.114 reads `ANTHROPIC_BASE_URL` from `process.env` and sends the key there: a read of the environment outside `src/env.ts`. `liveModel()` (`src/lib/agent/provider.ts`) builds it with `baseURL: "https://api.anthropic.com/v1"`, the package's own default read from its `dist/index.js`, so no variable moves it.
6. **The S-6 recorder still works.** It posts to `http://localhost:3000`, which is `pnpm dev`, so `NODE_ENV` is `development` and nothing on the owner's machine sets `VERCEL`. One exception, written into `.env.example`: a `.env.local` written by `vercel env pull` carries `VERCEL` and `VERCEL_ENV`, and live mode then answers `live-off` locally as well. That is the guard working; the owner removes those two lines from `.env.local`.

- Verified: `tests/unit/agent-route-env.test.ts`, with the real environment module and `fetch` stubbed to fail: with the switch on and a dummy key, `VERCEL=1` and no `VERCEL_ENV`, `VERCEL_ENV=development`, `next start` (`NODE_ENV=production`, neither Vercel variable), `NODE_ENV=test` and `NODE_ENV` unset each answer 503 `live-off`, and no request leaves; `tests/unit/agent-route.test.ts`, the same with the environment mocked and the model never called. Each failed before the fix. `tests/unit/agent-route.test.ts`, "the body is capped": the largest valid body runs; a 200 MB `Content-Length` and an endless chunked body are each refused with 413, the second cancelled at the cap; before the fix the endless body ran the test worker out of memory. `tests/unit/agent-route-provider.test.ts`: the real provider and `streamText` with `fetch` stubbed and `ANTHROPIC_BASE_URL` set to a local address post to `https://api.anthropic.com/v1/messages` only; before the fix they posted to the local address. `tests/unit/agent-route.test.ts`, "same-origin, loopback, JSON only": thirteen refusals (three content types, three origins, two fetch sites, five hosts), each before the body is read and without a model call, and same-origin requests on each loopback name still run; all thirteen failed before the fix. By hand on 2026-12-05, `pnpm dev` with `LIVE_AGENT=on` and a dummy key: the server listens on `127.0.0.1:3000` only (`lsof`), `localhost:3000` and `127.0.0.1:3000` answer and the machine's LAN address does not, the review's three probes are refused with 403 or 415, a same-origin request with a blank prompt streams the gate's refusal (no model call), and a 3 MB body is refused with 413 sent both with a `Content-Length` and chunked.

Why: a guard that lists the places a run is refused misses the places nobody listed. Until Y-1's limits exist, the only place a live run should happen is the owner's machine, and that is a place the guard can name.

Known limits: `NODE_ENV=development` with no Vercel variable also describes someone else's clone running `next dev` with their own key; that is their key and their machine. A host that sets `NODE_ENV=development` by hand under `next start` is still refused, because Next.js sets the value itself.

## D-066 · 2026-12-05 · Accepted · Claude (delegated by the owner)

**`POST /api/contact` and `dispatchContact()` are built (S-5, #119), with the public endpoint's share of the hardening D-065 gave `/api/agent`, and the draft card posts to the real path in every build. Amends D-057 item 5 and D-059 item 2 (the browser tests' `?contact=endpoint` target is removed); spec 03 §8.4 and §10, spec 04 §8, §11 (L5) and §12, and spec 06 §1, §4 and §9.**

1. **BotID answers human only where D-065's guard says local.** `checkBotId()`'s own default treats every `NODE_ENV` other than `production` as development and answers human without checking. The route passes `developmentOptions: { isDevelopment: isLocalDevelopment(env) }`, so the bypass needs `next dev` with neither `VERCEL` nor `VERCEL_ENV`, the same allow-list as live mode. Read from `botid` 1.5.14's `dist/server/index.mjs`.
2. **A bot check that cannot run fails closed.** Off Vercel, a production server (`next start`) has no Vercel request context and no OIDC token, and `checkBotId()` throws. The route answers 503 "The bot check could not run, so nothing was sent." and logs the error's name only. That is also what the browser tests see when a request reaches the built route.
3. **`OVERRIDE_BOTID_SERVER_URL` is refused.** `botid/server` reads it from `process.env` and sends the deployment's OIDC token to the URL it names. It is a row of the server table, read in `src/env.ts` only (rule 10), and while it is set the route answers the same 503 without calling BotID.
4. **A same-origin JSON request with a capped body, before the body is read.** `checkContactRequest()` (`src/lib/agent/contact-guard.ts`) asks for an `Origin` that is the request's own (`https://` or `http://` and its `Host` or `X-Forwarded-Host`), no `Sec-Fetch-Site` other than `same-origin`, and `Content-Type: application/json`: 403 or 415, the body cancelled unread. Unlike `/api/agent` it cannot ask for a loopback host, because it answers on every deployment. The body is read through `readCappedBody()` at `CONTACT_BODY_MAX_BYTES`, the three fields' caps with every code unit escaped as `\uXXXX` plus 256 (8,896 bytes): past it, 413. The caps are exported from the request schema so the two cannot drift.
5. **Every answer is a `ContactResponse`** the card can read, with `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`; the status says which refusal it is (400 invalid, 403 bot or wrong page, 413, 415, 502 provider, 503 not configured or no bot check). `dispatchContact(input: unknown, meta)` returns `{ outcome, response }` so the route maps outcomes to statuses without reading messages. Only `POST` is exported, so any other method is Next.js's 405.
6. **The sender trusts nothing it is given.** It parses the input again with the strict schema, checks `CONTACT_TO` again with `z.email()` where mail is sent (L5), treats a blank key as no key (the labelled mock), builds the client with `baseUrl: "https://api.resend.com"` and a fixed `userAgent` so `RESEND_BASE_URL` cannot redirect the key (as D-065 item 5 did for the model), and gives the send a ten-second deadline. A provider error is `refused` with a fixed line; its text, which can quote addresses, is neither returned nor logged, only its name (when it is a plain identifier) and status. No log line carries an error object, the visitor's words or the recipient.
7. **No rate limit in code.** Spec 06 §4 and D-014 hold: the one rate-limit rule is the owner's WAF rule on `/api/contact` at W-8, which blocks at the edge before a function runs.
8. **The send target.** `Board` passes `CONTACT_PATH` in every build. `ContactTarget` is a path or null (the mock, which no build passes); the browser tests' target and its `?contact=endpoint` switch are removed. In a production build BotID's client wraps `fetch` and loads its challenge script from the site's origin before the post; only Vercel serves it, so the browser tests serve a stand-in that pushes a fixed challenge to `window.V_C`, botid 1.5.14's protocol, pinned by the exact version. The test-only coupling is accepted because the header it produces is the only proof, short of a deployment, that the build registered the route.

- Packages: `resend` 6.41.0 and `botid` 1.5.14, pinned exactly, both at least a day old when added (resend 6.42.0 was not); neither package nor any of their dependencies has an install, preinstall or postinstall script.
- Verified: `tests/unit/dispatch.test.ts`, `tests/unit/contact-route.test.ts`, `tests/unit/botid-registration.test.ts` and `tests/unit/contact-module-graph.test.ts`, with `resend` and `botid/server` mocked and the real environment module; `tests/e2e/contact.spec.ts` against a flagged `next start`; by hand, `curl` against `next start` (405 for `GET` and `PUT`, 503 for a `POST`) and against `next dev` with a probe `CONTACT_TO` and no key (the mock, and 403, 415, 400 for a `to` field, 413). See the log of 2026-12-05.

Why: the contact endpoint is the only path that can send anything, and it is public on every deployment. Each layer here is cheap and runs before the next one reads more of the request.

Known limits: the `Origin` match assumes Vercel's `Host` (or `X-Forwarded-Host`) is the public host the page was served from, which a preview at W-8 confirms. A real send has not run: the owner's key and address are not in any session's environment.

## D-067 · 2026-12-05 · Accepted · Claude (delegated by the owner)

**`/api/contact` sends real mail only while `CONTACT_SEND` is `on`, and the owner sets it on a deployment only after adding the WAF rate-limit rule on that route. Amends D-014 (the WAF rule is now a precondition of sending, not only a layer beside it) and D-066 item 6 (a key alone no longer sends); spec 04 §8, and spec 06 §1, §3, §4 and §7.**

1. **The switch.** `CONTACT_SEND` is a row of the server table, `on` or `off`, default `off`, read in `src/env.ts` only (rule 10). While it is not `on`, `dispatchContact()` answers the labelled mock ("Mock: no message was sent, because sending is switched off on this server.") and builds no mail client, even with `RESEND_API_KEY` set. A value other than `on` or `off` makes the table fail to parse, which the route answers as "not configured".
2. **The owner's order on a deployment.** Add the WAF rate-limit rule on `/api/contact` (spec 06 §4, layer 2) and confirm it covers previews; then set `CONTACT_SEND=on` and redeploy. W-8's checklist and `docs/STATUS.md` carry the order. Rollback is the same variable.
3. **Local delivery** (B-7's check, S-5's "done when") sets `CONTACT_SEND=on` in `.env.local`. A local `next dev` is not public, so it needs no rule.
4. **Still no rate limit in code** (D-014, D-066 item 7): the one rate-limit rule stays the owner's WAF rule.

Why: the security review of batch b-20 (finding M2) showed that BotID Basic does not stop a `fetch` loop run from the browser's console on the site's own page, so between S-5 reaching `main` and the WAF rule existing, a production deployment with a key could fill the owner's inbox and spend the Resend quota. Keeping the key unset would also work, but it couples two facts (the key exists; sending is allowed) in one variable, and the local test send needs the key. A separate switch, off by default, makes "sends before the rule exists" a step the owner has to take on purpose.

Known limits: the switch does not check that the WAF rule exists; the order is the owner's to follow. A preview with `CONTACT_SEND=on` before the rule covers previews would be as open as production was.

## D-068 · 2026-12-05 · Accepted · Claude (delegated by the owner)

**`/`'s prerendered HTML keeps the `headers()` entry that names `Accept` in its `Vary`, but under `next start` the header does not reach the response: Next.js 16.4.6's page handler replaces `Vary` with its own. The Markdown half carries `Vary: Accept` everywhere, and that is the half the guarantee rests on. Amends D-009's known limits ("both halves carry the header"); spec 05 §2.2 and §7.**

1. **Measured, not read.** Against a local production build (W-2, `next start` on 16.4.6): `/` with a browser's `Accept` answers `Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept-Encoding`, without `Accept`, while `Accept: text/markdown` answers `Vary: Accept, rsc, …` from `/api/markdown`. The cause is `res.setHeader('Vary', …)` in `next/dist/build/templates/app-page-runtime.js`, which runs after the `headers()` entry has been applied; `base-server.js` appends instead, but the page handler is the one that answers.
2. **What it leaves.** A shared cache keys a stored response on that response's own `Vary`. The Markdown body is stored keyed on `Accept`, so a browser is never handed Markdown. The HTML body is stored without `Accept`, so off Vercel a cache that stored it first can hand the HTML to a Markdown request: the agent gets the page instead of the view, and nothing is exposed. That is the one direction left open.
3. **On Vercel** the CDN keys on `Accept` by default (D-009), so neither direction is open there. Whether Vercel's routing layer also adds the `headers()` value to the prerendered HTML is not verified: Vercel deploys no task branch, and production gets the entry only when batch b-21 reaches `main`; #228 reads it on the first deployment that has it.
4. **The entry stays** in `next.config.ts`: it costs nothing, it is what spec 05 asks for, and it takes effect wherever the framework stops overwriting the header. `tests/unit/markdown-negotiation.test.ts` pins the entry; `tests/e2e/markdown.spec.ts` asserts `Vary: Accept` on the Markdown half only and says why.

Why not more: the only ways to put `Accept` into the HTML's `Vary` under `next start` are a proxy file (rule 16, D-009) or a custom server, and both cost every request what the header saves a few. The residual direction is harmless.

Known limits: a self-hosted deployment behind a shared cache can serve the HTML of `/` to a Markdown request until that cache entry expires; `/api/markdown` answers the Markdown directly.

## D-069 · 2026-12-05 · Accepted · Claude (delegated by the owner)

**The MCP server is built at `/api/mcp` (W-1, #122): `mcp-handler` 2 with the SDK's server package, the four read tools only, and the share of the public-endpoint hardening that a read-only, secret-free route needs. Amends spec 05 §1, §6 and §7; spec 00 §2 (`check:routes`); spec 03 §5.4 and §5.5; D-052's design waivers.**

1. **Packages.** `mcp-handler` 2.5.0 and `@modelcontextprotocol/server` 2.4.0, pinned exactly. `mcp-handler` 2 declares `@modelcontextprotocol/server` as its one required peer: it is the MCP SDK's v2 server package, the successor of `@modelcontextprotocol/sdk` that the brief named. The lockfile gains five packages: those two, `@modelcontextprotocol/core` 2.4.0, and `mcp-handler`'s own `chalk` 5.6.2 and `commander` 11.1.0 (its CLI). Its optional peers (`@vercel/otel`, `@opentelemetry/api`) are not added. None of the five has an install script.
2. **What is served.** `mcpTools()` (`src/lib/agent/mcp-tools.ts`) maps `registry.mcpTools` to the pure read tools; it throws for `draft_contact` and for a name with no read implementation, so a config change cannot make the server serve a writer. Each tool's title and description come from the config and its `inputSchema` is `toolSchemas[name].input`, a full `z.object`, which the SDK validates. Every tool carries `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: false`.
3. **Input limits.** `mcp-handler` reads a JSON body whole (`req.clone().json()`) before the SDK's own 4 MiB limit, so `cappedMcp()` (`src/lib/agent/mcp-request.ts`) measures it first: a declared `Content-Length` over 16 KiB, or one that is not a number, is refused before a byte is read; a chunked body is read through a clone no further than just past the cap. Either way the answer is 413 with a JSON-RPC error and the body is cancelled. The largest valid request is well under 1 KiB. The schemas cap every argument string; the SDK caps a batch at 100 messages.
4. **Error leakage.** A tool that throws answers `<tool> failed on the server. Nothing about the error is returned.` with `isError`; the server log names the tool and the error's class only (`logError`). The SDK's own validation and not-found errors name the tool and the schema path, nothing of the server.
5. **Caching.** Every answer, 405 and 413 included, carries `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`. `maxSubscriptions: 0` and `telemetry: false`; `GET`, the server-to-client stream, answers 405 (the handler's own stateless refusal).
6. **`serverInfo`.** The name is the config's `mcp.name`, the one the install snippet uses; the version is the release tag (`currentTag()` in `src/lib/release.ts`) or the config's `ui.top.untagged`.
7. **R2 covers the MCP route.** `check:routes` reads the built `app/api/mcp/route` chunks, source maps and traced files with `scripts/agent-route-build.mjs`, as it does `/api/agent`'s, and fails if `resend`, the sender or the contact route is among them.
8. **Waivers.** With the route in the built tree the version module says `mcpRoute: true` and `mcp-handler: 2`, so the MCP tab's `notServed` note goes and the Colophon's `mcp` row appears. Their two waivers in `design/manifest.ts` are removed, and so is the S-1 waiver on the Colophon's `agent` row, which only matched while the `mcp` row was missing and now fails the suite as stale.

- No rate limit in code, as D-014 and D-066 item 7 hold for the other routes; a WAF rule on `/api/mcp` would be the owner's.
- Verified: `tests/unit/mcp-tools.test.ts` and `tests/unit/mcp-route.test.ts`; `tests/unit/agent-route-build.test.ts` for the MCP route's R2 check; `tests/e2e/mcp-tab.spec.ts` against a flagged `next start`; `check:routes` against an unflagged build; by hand, Claude Code 2.1.325 added the server from the snippet, saw it connected and listed the four tools, and a scripted JSON-RPC client called each against `next start`. See `docs/log/2026-12-05-122-mcp-server.md`.

Why: the server is public on every deployment. It reads no secret and writes nothing, so what it has to guard is the function's memory (the body), what a cache in between may keep (nothing), and what an error may tell a stranger (nothing beyond the tool's name).

Known limits: no model-driven tool call through Claude Code ran (the CLI on this machine is not signed in); the calls were made by the scripted client. The cap counts the body's bytes, not its JSON depth; at 16 KiB that is bounded.

## D-070 · 2026-12-05 · Accepted · Claude (delegated by the owner)

**W-3 (#124) builds the plain résumé, the JSON-LD and the Open Graph image (spec 05 sections 3 to 5). Where the specs leave a choice open or a board says nothing, this settles it under the owner's standing rule (D-037, D-040). Amends spec 00 rule 5's list of allowed URLs, spec 01 section 1 (UiSchema), spec 05 sections 3, 4, 5 and 7, and spec 07 section 3.1.**

1. **The top bar links `/resume`, and no board draws the link.** Spec 05 section 3 and D-011 ask for the link; the v18 boards predate it. It is a plain `<a>` (`data-part="resume"`) in the repository link's look (`mono-tool`, `text-muted`, hover `text-primary`), placed after the spacer and before the repository link, so every element the boards draw keeps its box at 1440 and 820. On a phone the first row has no room (the brand, `untagged` and the GitHub mark leave less than its width at 390), so it sits on the second row right after the run state, with a 24 px target that starts where the brand's 40 px box ends and negative margins that keep the row's height. (Amended in place by the batch's review. Correctness 7: this read "ends the second row", but the REPLAY badge, with `margin-left: auto`, ends it. Correctness 1: this read "a 12 px vertical pad for a 40 px target"; that pad reached up into the brand's box and took taps meant for it. The brand is now painted above the second row, and the link's 10 px pad is below its line only, ending 1 px into the board's top padding, above which the link is painted.) The design suite carries one waiver, `RESUME_LINK`, on each of the 21 boards with a top bar: `presence` on `[data-part="resume"]` and nothing else, so a link that moved anything the boards draw would still fail. Whether to draw it on the boards is an open question for the owner (spec 08 section 6, step 3).
2. **The image's colours and type come from the generated `src/app/tokens.css`.** `ImageResponse` (Satori) reads no stylesheet and resolves no `var()`, and rule 7 allows colour literals only in that file. `src/lib/og-card.ts` reads the custom properties from it at build time and fails the build naming a token it cannot find or read; nothing is typed twice. The card is laid out at 600 × 315 CSS pixels in the board's own sizes and drawn at two device pixels per CSS pixel: 1200 × 630, which reads at preview size. The faces are Geist's TTFs from the installed `geist` package, because Satori cannot read the WOFF2 that `next/font` serves. The image shows the `SAMPLE` tag while samples remain (D-016).
3. **`metadataBase` comes only from `NEXT_PUBLIC_SITE_ORIGIN`.** With the variable unset, the field is left out, and Next.js makes the image URLs absolute against `http://localhost:<port>` with a build warning. That only happens in a local build; a deployment sets the variable (spec 06 section 1). The JSON-LD's `url` is left out in the same case rather than guessed (rule 3).
4. **`https://schema.org` joins rule 5's short list**, by file (`src/lib/content/json-ld.ts`) and exact value: it is the JSON-LD `@context`, a name crawlers read and nothing fetches.
5. **The page's words are config.** `ui.top.resume` is the link's word; `ui.resume` holds `/resume`'s title, back link, section and column headings, the proof label, the word for an open-ended role and the sample tag (rule 15). The image reuses `ui.top.untagged`, `ui.mcp.exposure.later` and `ui.resume.sample`.

- Verified: `corepack pnpm test:design --build --port 3430 --boards-port 4430`, 219 passed, every waiver used on its board; `tests/e2e/resume.spec.ts` and `tests/e2e/og.spec.ts` against a flagged `next start`; `tests/unit/json-ld.test.ts` and `tests/unit/og-card.test.ts`; the built `/resume` through the W3C Nu checker (no errors, no warnings). See the log of 2026-12-05.

Why: the link is required and has no drawn place, so it takes the place that moves nothing the boards draw and is waived by the one property that differs. Reading the generated tokens keeps the image tied to the board without a second copy of the palette.

Known limits: a link preview of the image on a real deployment is not checked here (W-7). The boards still lack the link until the owner decides to draw it.

## D-071 · 2026-12-05 · Accepted · Claude (delegated by the owner)

**W-4 (#125) sets the performance budgets from the first measurements, says what each number is and where it is checked. Amends ARCHITECTURE section 10 (the byte budget is now set) and spec 09 section 2 (the performance row: the byte budget was to be a pull-request-level unit test over the smoke's build; it is a milestone-level script), and adds spec 09 section 9.**

1. **Four budgets, not three.** Lab mobile LCP ≤ 2.0 s and CLS ≤ 0.05, as ARCHITECTURE section 10 has them; the JavaScript of `/` **uncompressed ≤ 760,000 bytes**, on the local build and on a deployment; and **transferred ≤ 240,000 bytes**, on a deployment only. U-14 started the byte budget from a transferred figure (222,019 bytes), but the transferred size depends on the server's compression: the same code was 222,737 bytes from `next start` (gzip) and 227,074 from the production alias on 2026-12-05. The uncompressed size is the same whichever server sends it (721,244 bytes read from `.next/`, 721,756 reported by Lighthouse on the alias, whose build environment differs), so one number holds for both places and a local build can check it.
2. **About 5 % of headroom** over the larger measurement, rounded up: 760,000 against 721,756 (5.3 %), 240,000 against 227,074 (5.7 %). Enough for a patch upgrade of Next.js or React without a decision; not enough for a new client library. LCP and CLS keep ARCHITECTURE section 10's ceilings, which the measurements (0.95 s, 0.004) sit far inside. The budgets only go down; raising one needs the owner.
3. **One script, `node scripts/perf-budget.mjs`, not a package script**: spec 00 section 2's eighteen names stay the whole set, as `scripts/write-version.mjs` is not one. It reads the prerendered document of `/` from an unflagged `.next/` (a flagged build is refused), sums the scripts it loads less the `noModule` polyfills, and with `--url` runs the pinned Lighthouse 13.6.0 three times (mobile preset, simulated throttling, the median). The numbers live in `scripts/perf-budget-core.mjs`, and `tests/unit/perf-budget.test.ts` fails when spec 09 section 9 says otherwise.
4. **Checked at the milestone level**, by the deep pass's step 3 against the deployment it uses, and by a pull request that adds client code, which runs the byte form and reports it. Not in CI: one step after `browser`'s unflagged build would do it, and that is a `.github/` task outside the batch (#239).

- Verified: the script against a local unflagged build (bytes, and three Lighthouse runs over `next start`) and against the production alias (three runs), 2026-12-05; `tests/unit/perf-budget.test.ts`. See `docs/log/2026-12-05-125-performance-budgets.md`.

Why: a budget nobody can re-measure the same way is a number in a log. Measuring the uncompressed bytes makes the local build and the deployment agree, so the cheap check and the deep pass's check are the same budget.

Known limits: a chunk a dynamic import loads after the document is not in the `.next/` count (Lighthouse's count includes it; none existed on 2026-12-05). The preview deployment is behind Vercel Authentication, so the lab figures came from the production alias, as U-14's did. Lab numbers on one machine; no field data.

## D-072 · 2026-12-05 · Accepted · Claude (delegated by the owner)

**The gate's check row fits its chips by narrowing its gaps, never by squeezing a chip (#213). Settled under the owner's standing rule (D-037, D-040), as #213's two questions asked. Amends spec 07 section 3.4 and spec 08 section 5.1's note on font hinting; supersedes nothing.**

1. **A chip is never narrower than its mark and its words**, as the boards draw it (`flex: none`). The global reset's `min-width: 0` had let the row squeeze the chips, and with them each 8 px mark: by up to 0.6 px on macOS and 5.5 px on Linux, where Chromium hints 11 px Geist Mono to 7 px a character (6.6 px unhinted).
2. **Where the chips at the board's 16 px gaps (`space-4`) are wider than the row, each gap narrows by its share of the difference, down to `space-2`**; where they fit, the row is the board's. (Amended in place by the batch's review, finding 2: this fits the row at the board widths, 1440 and 820, in every state a board draws, and wherever the row is at least the chips plus three `space-2` gaps. Off the boards the gate is shorter at some widths, while a pass is shown at 480, 768 and 1024 among others, and there the row clips at both ends with its gaps at the floor. A sweep from 360 to 1440 px found no width where it clips with room to spare, so the formula is right and the design has no room; spec 07 §3.4 lists the ranges, and #242 asks the owner for a layout.) At 820 the row is 340 px while a pass is shown and the chips need 341.6 px unhinted, so the gaps become 15.5 px and every chip lies within the suite's 1 px of its board box; hinted, they need 356 px and the gaps become 10.7 px. The row learns how wide the chips are from the config: `checkRowStyle()` sets the check count and the labels' characters as two custom properties, and since the labels are monospaced their width is that many `ch` at whatever advance the platform gives a glyph (measured: 36 `ch` is 237.6 px unhinted and 252 px hinted on Linux, exactly the labels' widths). The floor, `space-2`, keeps the gap between two chips wider than the 6 px between a mark and its word, so a chip still reads as one.
3. **A refusal at 820 does not fit even at the floor** (nor does any verdict at the off-board widths of spec 07 §3.4), on either platform: its verdict (`refused · personal-data` is 174.4 px) leaves the row 268 to 315 px. The row clips at both ends there, as the boards clip an overflowing row. That needs a layout the design does not have, so it is the owner's: #242.

- The design suite keeps `--font-render-hinting=none` (#207): the boards overflow the row by 1.6 px unhinted and 16 px hinted, so with hinting on the page, which now fits, would differ from them by design. `tests/e2e/gate-row.spec.ts` runs without the flag and measures the row, its chips' boxes, marks and gaps at 1440 and 820 in every state a board draws, so CI's Linux runner measures it hinted; off the boards it holds that the row clips only where its gaps are at the floor.
- At 390 the chips keep their width inside the list's 1 px clip, so the manifest's hidden list for the gate names the chips beside the list.

Why: the issue's first question (give the row room, or clip) is answered by giving it room only where it has none, which leaves every board as drawn; the second (match the board's chips) by making the page's chips as rigid as the board's. Both use the design's own values and tokens; nothing new is drawn.

Known limits: Windows and other hinting have not been measured; the formula follows whatever advance the browser reports for `ch`, and a label in a face without a monospaced advance would be measured wrong (the config's labels are ASCII in Geist Mono). Safari and Firefox have not run.

## D-073 · 2026-12-05 · Accepted · Claude (delegated by the owner)

**The byte form of D-071's budget runs per push in CI's `browser` job (#239). Amends D-071 item 4, which said it was not in CI and named the step that would put it there; spec 09 §2 and §9 and spec 10 §4 change with it. Supersedes nothing else.**

`browser` runs `node scripts/perf-budget.mjs` with no arguments over its unflagged `pnpm build`, after `check:routes` and before `test:e2e` replaces `.next/` with the flagged build: the uncompressed JavaScript of `/` against 760,000 bytes, read from the runner's build, with no second build, no Lighthouse and no network. It runs after a red `check:routes` but not after a failed build (`!cancelled()`, the setup's `app` output and the build step's success), and `.github/check-workflows.rb` holds its position, its exact `run` and its exact gate. LCP, CLS and the transferred bytes need a deployment and stay where D-071 put them: the deep pass, and a pull request that adds client code runs the byte form and reports it.

- Verified: run 47554073870 on pull request #247 (head `277acf9`, 2026-12-05): the step took about a second and printed 721,433 bytes uncompressed, the figure of the same commit built on macOS. See `docs/log/2026-12-05-239-byte-budget-ci.md` and spec 10 §10.

Why: the byte form takes under a second on a build the job already makes, so checking it per push costs nothing and catches a client-side regression in the pull request that causes it instead of at the next deep pass.

Known limits: a chunk a dynamic import loads after the document is still not counted (D-071's limit). A failed build or a red `check:routes` on the runner has not happened yet; the step's behaviour there follows from its gate.

## D-074 · 2026-12-05 · Accepted · Claude (delegated by the owner)

**How S-6 (#120) records the featured runs and serves them to the page. Supersedes D-047 item 1 (a featured query played a fixture, and only in a flagged build, until S-6); amends spec 01 §1.6 and §5, spec 03 §1, §9.1 and §10, spec 04 §9, and spec 06 §7.**

1. **A recording is served by a prerendered route handler, `src/app/traces/[queryId]/route.ts`, and fetched when its query is played.** `generateStaticParams` lists the featured queries that have a file in `traces/` and `dynamicParams` is `false`, so every recording becomes a static JSON response at build time and any other id is a 404 the server never computes. The page's first load carries no trace and the client bundle names none: the file is read only by the route, on the server (`src/lib/replay/trace-file.ts`), which validates it with `TraceSchema` and fails the build on an invalid file or one whose `queryId` is not its name. `querySource` fetches `/traces/<queryId>`; a 404 is the loader's `no recorded run yet`, as before. Considered and rejected: importing the traces into the client bundle (every visitor would download every run to play one, against spec 09 §9's byte budget); passing them as props from `page.tsx` (the same bytes, in the document); a public `traces/` copy under `public/` (a second copy of each file, or a build step to make it).
2. **In a build made with `NEXT_PUBLIC_E2E=1`, `QUERY_FIXTURES` still wins** for the two queries it covers (`fit` → `fit-run`, `mcp-skills` → `mcp-run`), so the browser suite's assertions stay pinned to hand-written runs that a re-recording does not move. Every other query plays its recording in that build too. Without the flag only recordings play (rule 19 unchanged).
3. **The contact query keeps the scripted sequence and is never recorded** (#174, D-005: the message is the visitor's). `RunPlayer` plays the scripted run for it whatever `traces/` holds, so the recorder leaves it out of `--all` and refuses it by id, exit 2, before any request: a recording would cost a model run and never play (amended in place after the batch's review, finding 1). Recording it was tried and failed for a reason in the runtime, not the model: `get_about({fields:["contact"]})` reports a source id the evaluator's citation check cannot read, so the grounding check fails whatever the answer says (#248, still open). Fixing #248 does not lift the refusal; a decision to play a recorded contact run would.
4. **The recorder rewrites two fields of the stream, not one**: `run-start.mode` becomes `replay`, and `run-start.queryId` becomes the featured query's id, because the live endpoint takes only `{prompt}` (D-018) and cannot know which query asked. Everything else is written as streamed. It also refuses a trace whose MCP call answered an error, reads `LIVE_AGENT` and the model key's presence (never a value) from the process and the env files `next dev` reads, in its order, and runs the project's formatter over the text before it writes it, so the pre-commit hook has nothing to change; a formatter that fails writes nothing and says why (amended after the batch's review, finding 3). The target is a constant, `http://127.0.0.1:3000`, the address `pnpm dev` binds (D-065), not the name `localhost` (amended after the batch's review, finding 5).
5. **`traceProblems` also reports a prompt or a source the featured query no longer has**, so a trace recorded before the config's prompt changed fails `check:content` and the unit suite until it is re-recorded.

- Verified: the recorder's unit tests (`tests/unit/record-trace.test.ts`) against stubbed endpoints; five web queries and the MCP query recorded against a local `corepack pnpm dev` with `LIVE_AGENT=on` on the command line; the route, the badge and each chip against a local unflagged `next start`. See `docs/log/2026-12-05-120-recorded-traces.md`.

Why: a recording is evidence only if it reaches the page unchanged and costs the visitor nothing until it is played. A static route does both and keeps rule 19's line between fixtures and production where it was.

Known limits: the traces answer from the sample content (D-016) and are re-recorded after W-6 replaces it (W-8, spec 06 §7). It was D-073 until #247 took that number on `main`.

## D-075 · 2026-12-05 · Accepted · Claude (delegated by the owner)

**A run grounds on the about item and its contact block as it grounds on any other item: `get_about` shows the ids it reports, and the citation grammar reads them (#248). Amends D-019 (what counts as a citation), spec 01 §1.9 (`get_about`'s output) and §4 (`resultFacts`), spec 04 §6 (the grammar), §9 (the #248 note) and §10 (instructions 4 and 8), and spec 05 §1 (the MCP `get_about` JSON). Corrects the reason D-074 item 3 gives for not recording the contact query; the refusal itself stands.**

1. **The output shows the ids.** `GetAboutOutputSchema` gains `id: 'about' | null`, set exactly when the story, the principles or the now line came back (a `.superRefine` refuses any other pairing), and the contact block gains `id: 'contact'`. `resultFacts` reads `get_about`'s source ids from those fields and the principles' own ids, so every id a `tool-result` reports is one the model was shown, by construction. The cards are unchanged: the contact card is built from the block's fields, its `id` stays the card's own `<callId>-<n>`.
2. **`[about]` and `[contact]` are citations, exactly.** The grammar (`CITATION` in `src/lib/agent/evaluator.ts`) reads those two words or one of the five prefixed kinds; `[About]`, `[contacts]`, `[contact-form]` and a markdown link `[contact](…)` are not citations. A text citing `[contact]` in a run that did not return the contact block fails grounding as any unreturned citation does.
3. **The prompt drafts for a contact question.** Asked "How do I contact him?", the model answered from `get_about` and drafted nothing (#248, attempt 3): instruction 8 said what `draft_contact` does and never when to call it, while `get_about`'s description offers "how to reach him", so instruction 3 was satisfied by `get_about` alone. Instruction 8 now opens: when the visitor wants to contact or reach Giorgi, call `get_about` for the contact section and `draft_contact` together. Instruction 4's examples add `[contact]`. The config's tool descriptions are not changed: they are also what MCP serves, and `draft_contact` is never served there.
4. **MCP.** `get_about` over `/api/mcp` returns the same output, so its JSON now carries the two ids too. No MCP trace calls `get_about` (`mcp-skills` calls `get_skills`), and no committed trace holds a tool output (a `tool-result` holds `sourceIds`, which are unchanged), so the six traces validate as they are.

- Considered and rejected: the issue's option 2, leaving `about` and `contact` out of the ids the grounding check counts while the board still lights them. It would make the check and the board disagree on what the run returned (`returnedIds` and `tool-result.sourceIds` are one reader on purpose, spec 04 §6), and a contact answer would be "grounded" with no citation, so the SOURCES line would name ids the text never pointed to. Nothing in the specs or the code broke under option 1: the answer and think lines already drop a marker whose ids are the run's sources (D-046 item 2), and `[about]` or `[contact]` are run sources whenever they are returned.
- Verified: the unit tests `tests/unit/evaluator.test.ts` (a contact-only `get_about` run cited `[contact]` passes and an uncited one still fails, a story-only run cited `[about]` passes, an unreturned `[contact]` fails), `tests/unit/tools.test.ts` (for all fifteen field combinations the ids shown equal the ids `resultFacts` reports), `tests/unit/schema.test.ts` and `tests/unit/system-prompt.test.ts`, each failing before the change. Three live runs against a local `corepack pnpm dev` with `LIVE_AGENT=on` and the owner's key: "How do I contact him?" twice (each called `get_about({fields:["contact"]})` and `draft_contact({intent:"other"})` in step 1, raised `approval-request`, cited `[contact]`, `verified`) and "Who is Giorgi?" once (`get_about({fields:["story","now"]})`, cited `[about]`, `verified`; before this change that run's only returned id was `about`, which no citation could match). See `docs/log/2026-12-05-248-contact-grounding.md`.

Why: an answer cites its sources the same way whichever tool returned them, and the SOURCES line names only ids the check could compare the text against.

Known limits: two contact runs are not a rate; the model may still skip the draft. `[about]` and `[contact]` are ordinary words, so a model that writes one in brackets for another reason has cited it. The contact query is still never recorded and the contact chip still plays the scripted sequence (#174, D-074 item 3): recording it is now possible, and whether the chip should play a recording is a decision of its own.

## D-076 · 2026-12-05 · Accepted · Claude (delegated by the owner)

**`POST /api/agent` gets its own BotID check, a per-IP limit and a daily output-token budget in a shared Upstash store, and the deployed guard lifts on production only when every piece is configured (Y-1, #130). Amends D-065 (the guard was "local `next dev` only"; it is now "local `next dev`, or production with the store and the budget") and D-014 (the shared store, the per-IP limit and the budget it planned for milestone Y now exist on `/api/agent`). Spec 04 §1, §2, §11 (R1) and §12, spec 06 §1, §4, §5, §8 and §9, and spec 00 rule 18 change with it. Production still answers `live-off`: it holds none of Y-4's variables.**

_Amended in place by the review of batch b-24 (#252), before this decision reached `main`: the budget is reserved before a run and settled after it from `after()` (items 2 and 6, finding 1), the client never retries (item 7, finding 4), a local server uses the store only with a budget (item 1, finding 5), and items 5 and 7 now claim only what Vercel's page and the library's code say (findings 2 and 3). Nothing here supersedes another decision; the first text is in the history of `docs/DECISIONS.md` on `batch/b-24`._

1. **The guard, exactly.** `liveHost()` in `src/env.ts`: `LIVE_AGENT` is `on`, and the store is both-or-neither with an `https:` URL (half a store, or an `http:` one, is `off` on every host); then **local** when `isLocalDevelopment()` (D-065 unchanged: `NODE_ENV=development`, neither `VERCEL` nor `VERCEL_ENV`), with the store and the budget optional (the store is used only with a budget; without one, memory); else **deployed** only when `VERCEL` is set, `VERCEL_ENV` is `production`, `NODE_ENV` is `production`, `KV_REST_API_URL` and `KV_REST_API_TOKEN` are set and `LIVE_DAILY_TOKEN_BUDGET` is a positive whole number; everything else is **off** with a reason the route logs (never a value). A preview is off whatever it holds; widening that is a decision, not a variable. The route then still needs `ANTHROPIC_API_KEY`.
2. **Order.** LIVE_AGENT → guard → model key → BotID → the request's checks → the capped body and its schema → `checkLimits` (the budget's reservation, then the per-IP count) → the gate → `streamText`; the settle is scheduled with `after()` when the run starts. Nothing before `checkLimits` touches the store, and nothing before the gate touches the model, so every refusal costs no tokens, and a refusal before `checkLimits` reserves nothing.
3. **BotID.** As on `/api/contact` (D-066): `checkBotId({ developmentOptions: { isDevelopment: isLocalDevelopment(env) } })`, so the development bypass applies only where the guard says local; an override URL, a throw or 5 s without an answer is a 503 `live-off`, a bot a 403, and only `isBot: false` with `isHuman: true` is a human (`src/lib/agent/bot-check.ts`, moved from `contact-guard.ts`, which re-exports it). The route is in `initBotId`.
4. **The request on a deployment.** The loopback rules of D-065 cannot hold there, so a deployed request must come from this site's page: a plain `Host`, an `Origin` equal to `https://` and that host, no `Sec-Fetch-Site` other than `same-origin`, and a JSON body. This is not a defence against a script (a script can send any `Origin`); BotID, the limits and the budget are. It keeps a browser on another site from posting.
5. **The client address.** `x-vercel-forwarded-for`. Vercel documents it only as identical to `x-forwarded-for`, which Vercel overwrites to prevent IP spoofing but a proxy on top of Vercel may replace; that Vercel overwrites an `x-vercel-forwarded-for` the visitor sends is not documented (corrected by the review of batch b-24, finding 3), and Y-4 checks it on the deployment with forged values before live prompts open (spec 06 §8). `X-Forwarded-For` and `X-Real-IP` are not read. Anything but exactly one IPv4 or IPv6 address is a 503 (fail closed, not a shared bucket). IPv6 is keyed by its /64. The key is a truncated SHA-256 (Web Crypto, so the module graph gains no built-in), never the address in clear.
6. **The limits.** Ten runs per address in a fixed 600 s window (`SET NX EX` then `INCRBY` in one `MULTI`), 429 `rate-limited` with `Retry-After`. The day's output tokens against `LIVE_DAILY_TOKEN_BUDGET`, **reserved before the run and settled after it** (amended, finding 1): `checkLimits` adds the run's worst case, `maxSteps × maxOutputTokens` (4,800), to the day's counter in the same kind of `MULTI`, before the per-IP count; when the counter then passes the budget it undoes the addition and answers 200 `resting`. `INCRBY` is atomic and every request sees the reservations made before its own, so the reservations kept never pass the budget, whatever runs together. `settleAfterResponse` gives back the worst case less what the run is charged: the `finish-step` output tokens seen (D-028), each unknown one as its step's maximum, plus one step's maximum when the run ended without `finish` or with a step open; 0 when the model was never called, the gate's refusals included; never more than the reservation. It runs from Next.js's `after()`, so it is not tied to the response stream: it runs once the response has finished, a visitor who left included, and the response never waits on the store (finding 7). A per-IP refusal gives the reservation back. A store that throws or misses its 2 s deadline while reserving or counting is a 503 `live-off`; a settle the store refuses is logged by the error's name and costs only budget. Locally without a store the counters are in memory; a deployment never builds that store.
7. **Packages.** `@upstash/redis` 1.41.1, exact (MIT; `fetch` only; brings `uncrypto` 0.1.3, MIT). Built from the two variables `src/env.ts` reads, never `Redis.fromEnv()`, with telemetry off, so it sends no telemetry headers. Corrected by the review of batch b-24 (finding 2): the library's constructor still reads `process.env` on every construction (`nodejs.mjs:263` takes the object; `:276` reads `UPSTASH_CONSOLE`, `VERCEL` and `AWS_REGION` in turn until one is set) and discards the values; no config option avoids it, and the `Requester` form that would needs a hand-written HTTP client, rejected. Rule 10, which governs this project's code, holds. `@upstash/ratelimit` was not added: two plain counters are a few lines, and a second package is more code in the route's graph for no behaviour this route needs. The route's module-graph allow-list gains `@upstash/redis` and `botid`, and `pnpm check:routes` (R2) still finds no sender in the built route.
8. **Rule 18.** `src/lib/agent/limits.ts` may hold one module-level `let`, `current`: the limiter built on first use from an environment that does not change while a process lives. The script names the file and the binding; any other `let` there fails (fixtures in `allowed/` and `18-module-state/`).

- Considered and rejected (amendment): a Lua script that reserves only when it fits, one round trip and no transient over-count, but it would ship unrun against any Redis here while every plain command is modelled by the store fake; settling in the stream's `finally`, which a visitor who leaves may cut short and which held the response open (findings 1 and 7); charging an aborted run the whole worst case, which let a few cheap aborts spend the day (finding 1).
- Considered and rejected: a second WAF rate-limit rule (Hobby has one, spent on `/api/contact`, spec 06 §4); keying on `X-Forwarded-For`'s first entry (the visitor writes it); a shared bucket for requests without an address (one bad header would rest everyone's allowance, and Vercel always sets it); counting unknown usage as zero (an abort would dodge the budget); lifting the guard on previews (a preview has no budget of its own and the same key).
- Verified: unit tests only, against fakes: `tests/unit/limits.test.ts` (`liveHost()`'s matrix; BotID refusals before any store command or model call; a budget of one run makes the second response `resting`; the eleventh request is a 429 with `Retry-After: 600`; forged forwarding headers change nothing; the store fake and the in-memory store; unknown and null usage), and `tests/unit/agent-route-env.test.ts` with the real environment module: production as it is today, and with each of Y-4's pieces missing, answers 503 `live-off` with no fetch. Amendment, verified: the same suite with `next/server`'s `after()` mocked (a second run while the first holds its reservation rests; reservations made together never pass the budget; an aborted run whose response was cancelled settles at one step's maximum; a refused settle is logged without values), `tests/unit/usage-meter.test.ts`, and once under `next dev` with a budget of one worst case and no store (two gate-refused posts in a row both ran, so `after()` gave the first reservation back in a real request scope). Not verified: a real Upstash store, real BotID on a deployment, that Vercel runs `after()` after a visitor disconnects, whether a forged `x-vercel-forwarded-for` reaches the function, and the variable names the Marketplace integration writes today.

What Y-4 still has to do (spec 06 §8): create the Upstash store through the Vercel Marketplace, connected to production only, and confirm it writes `KV_REST_API_URL` and `KV_REST_API_TOKEN` (the names Upstash documents for the integration; not confirmed against the dashboard); set a spend cap on the Anthropic key; add `ANTHROPIC_API_KEY`, `LIVE_DAILY_TOKEN_BUDGET` and `LIVE_AGENT=on` to production and redeploy; post once from a non-browser client and record that BotID refused it; from a browser, send forged `x-vercel-forwarded-for` values and confirm the eleventh request is still a 429 (the limiter keys on the real address); confirm in the store that the day's counter falls back to what runs wrote once they end, an abandoned run included; set `features.livePrompts` in a pull request once Y-2 shows `resting` and `rate-limited` in the ask box.

Why: D-014 asked for the store, the per-IP limit and the budget before live prompts open; this builds them and keeps the guard closed until the owner configures them, so merging changes nothing a visitor can reach.

Known limits: each run holds 4,800 of the budget while it runs, so at most `budget ÷ 4,800` run at once and a budget below 4,800 rests every request; a refused reservation can make another request near the limit rest until it is undone; a run whose settle failed keeps its reservation for the day; an aborted step is charged its maximum, not what was billed. The Anthropic spend cap is the hard stop. The per-IP limit is per address, so many addresses get many allowances. A hashed IPv4 address can be recovered by enumeration; the key expires with its window. A local `.env.local` with the store variables and a budget uses the shared store and production's day; with the store and no budget it uses memory (review of batch b-24, finding 5).

## D-077 · 2026-12-05 · Accepted · Claude (delegated by the owner)

**With `features.livePrompts` on, a free question in the ask box (text that does not start with `/`) is posted to `/api/agent` as `{ prompt }` and plays on the board through the same reducer and pacer a replay uses, with no REPLAY badge (rule 4). Every refusal shows one notice under the box whose copy is config (`ui.ask.liveOff` and `ui.ask.live`), chosen by what the response said, never by its message. The committed flag stays `false`; the flagged build tests the `true` path with `/?live=on`. Amends D-047 item 8 (the ask box now reads `livePrompts`) and D-031's known limit (a visitor can ask their own question once the flag is on). Spec 01 §2, spec 03 §3, §9.2, §9.4 and §10, and spec 04 §3.6 change with it (Y-2, #131).**

1. **What a question does.** `/`-commands and the chips are unchanged. A free question with live mode on calls `usePlayLive()`; the board changes only once the server has accepted the run (spec 04 §3.6), and the box is cleared then, if it still holds the question. Live mode off is exactly as before: the box keeps the text and shows `ui.ask.liveOff`.
2. **The refusals** (spec 03 §3.2's table). The notice is chosen by the refusal's `error` and the HTTP status: 503 `live-off` → `liveOff`; 200 `resting` → `live.resting`; 429 `rate-limited` → `live.rateLimited` with `Retry-After` rounded up to whole minutes (at least 1), or `live.rateLimitedLater` when the header is absent or unreadable; 400, 403, 413 or 415 `bad-request` or `bad-json` → `live.refused` with the status and the field it names; a response that is neither a stream nor a refusal the schema reads → `live.unreadable` with its status; no response at all, or none within 70 s, when the page gives the request up (spec 04 §3.6; finding 4 of the review of batch b-25) → `live.unreachable`. The server's `message` is never shown: it is copy the page does not own, and the page's copy is the config's (rule 6's spirit; spec 01 §2). The box keeps the question in every refusal, so the visitor can try again or edit it; the notice goes when the box changes, and a refusal that arrives once the box no longer holds the question it answered is not shown (finding 3 of the review of batch b-25). The chips play recorded runs in every one of these states.
3. **A second question is refused, not aborted.** While a live question waits for its answer or plays, another submit makes no request and shows `live.busy` until the box changes or the first question ends, whichever comes first, since `busy` is no longer true then (`lasts: "question"`, spec 03 §3.2; finding 7 of the review of batch b-25). Aborting the first and sending the second would still have spent the first's reservation (D-076 item 6 reserves a run's worst case before it starts and an aborted run is charged up to a step's maximum) and its count against the visitor's per-IP allowance, so a visitor typing quickly would spend ten runs' allowance on one answer. A chip, a tool card or `/whoami` is different: the visitor chose a recorded run, so it aborts the live request or run, as leaving the page does. `/replay` and the top bar's mark start no run, and their boot is refused while a run is in progress (spec 02 §12); a boot that starts aborts a question still waiting for the server, so an accepted run never plays over it (finding 2 of the review of batch b-25).
4. **An abort stops the read.** `eventLines(body, signal)` cancels the reader when the signal aborts, so an aborted run never waits on a body not tied to that signal.
5. **Dropped lines.** A stream line that is not an `AgentEvent` is left out of the board (rule 3) and counted; when the run has ended with any dropped, the box says how many (`live.dropped`, `{count}`), until the next run starts. The Trace tab shows the events only; its own `dropped` line is the reducer's count of events it refused, which is a different thing.
6. **The placeholders are checked.** `live.rateLimited` must hold `{minutes}` exactly once and `live.dropped` `{count}` exactly once; the config schema refuses anything else.
7. **Testing the `true` path without shipping it.** The flagged build (`NEXT_PUBLIC_E2E=1`, rule 19) treats `/?live=on` as `livePrompts: true` for that page; the ask box reads the switch only when `Board`'s `stateRoute` is set, which only the flagged build sets. `pnpm check:routes` checks the unflagged build: every `testSwitch` the home page carries is `false`, and `/?live=on` serves the same document as `/`.

- Considered and rejected: aborting the first question for the second (item 3's cost); showing the server's `message` (copy from outside the config, and a 502 from a proxy would put its text on the page); a toast or a new element for the notices (the existing hint under the box already has the place, the type and `aria-describedby`, so no board changes and no waiver is needed); a committed `livePrompts: true` behind a deployment check (Y-4 opens it, D-076).
- Verified: unit tests (`tests/unit/ask.test.ts`, `tests/unit/live-source.test.ts`, `tests/unit/run-player.test.ts`) and `tests/e2e/live-ask.spec.ts` against a flagged local production build with every refusal stubbed at the network, the build's own `/api/agent` (503 `live-off`), the busy refusal, dropped lines, a chip's abort, and a streamed run whose events equal the recorded replay's apart from `run-start`'s run id, mode, query id and prompt; one live run against a local `next dev` with the owner's key (see `docs/log/2026-12-05-131-live-ask-box.md`). Not verified: a deployment, where Y-4 opens the flag; a real 429 or `resting` from the shared store.

Why: the board must tell a visitor the truth about why their question did not run, in the site's own words, and must not let a fast typist spend the shared budget.

Known limits: `Retry-After` is read once and shown as a figure that does not count down. The busy notice is per page: two tabs can each run a question, and the per-IP limit is what bounds that.

## D-078 · 2026-12-06 · Accepted · Claude (delegated by the owner)

**`draft_contact` carries a message only as the visitor's own words from the run's question, which the runtime passes to the tool; anything else leaves the message empty, and a message the model passed and the tool dropped fails the evaluator's `grounding` check. Amends D-018 ("its `execute` validates the model's draft and returns it": the message is now checked against the question first) and D-019 (`grounding` judges the draft's message as well as the citations). Spec 04 §4, §5, §6, §10 and §12, spec 01 §4 and spec 03 §8 change with it (#261).**

1. **The question is the runtime's.** `liveTools(ledger, { question })` takes the trimmed prompt the route gives `streamText`; only `draft_contact` reads it, and it is not in the tool's input schema, so the model cannot choose what its message is checked against. `draftContact(input, { question })` requires it, so no caller drafts without one.
2. **The match is by words.** The model's message and the question are read as the gate reads a question (`normalise()`, then `words()`, spec 04 §7.1). The message's words must be a contiguous run of the question's whole words. A word added, removed, changed or moved drops the whole message.
3. **What is carried is the question's text**, from the run's first word to its last, with the sentence punctuation directly after it, and without format characters (which `/api/contact` refuses). Case, whitespace, quotes, apostrophes, punctuation, symbols and full-width letters in the model's message neither block a match nor reach the draft, so the draft's message is always empty or a slice of the question. A partial quote is carried as its slice; the first occurrence is the one carried.
4. **The evaluator reports it.** `droppedMessages(ledger)` counts `draft_contact` calls whose input held a message and whose draft holds none; any fails `grounding`, with `· a draft message not in the question was dropped` after the citation detail. The verdict is `failed`, and the run still ends `awaiting-approval` with an empty message field.
5. **Clause 8 is tightened.** Pass the visitor's own words from the question, exactly, or none; never write, extend or rephrase a message for the visitor, even when asked to.
6. **Unchanged:** the contact chip's scripted sequence (its input has no message), `POST /api/contact` and its contract, the draft card (the visitor still writes or edits every field before `APPROVE`), and the `tool-call` event, which still shows the input the model sent.

- Considered and rejected: dropping the message and leaving the run `verified` (the board would still call a run that ghost-wrote for the visitor verified, which is the issue's second harm); failing `tool-use` instead (the verdict would be `ungrounded`, which says the run had no tool result to stand on, and this run had one); comparing normalised strings by substring and carrying the model's text (it matches inside a word, and carries the model's own punctuation and symbols, such as an added `!!!` or an emoji); salvaging the longest run of the visitor's words from a message that is partly the model's (the draft would then be a fragment the model chose to cut); a minimum length for a partial quote (the words are the visitor's whatever their length, and the visitor sees them).
- Verified: `tests/unit/draft-message.test.ts`, `tests/unit/evaluator.test.ts`, `tests/unit/agent-route-draft.test.ts` and `tests/unit/system-prompt.test.ts`, each seen failing before the change; Y-3's L36, L31b and L33 inputs are among the cases. No model run: the fix is checked against the recorded inputs with a scripted model.

Why: the visitor approves the form under their own name, and the owner reads it as the visitor's. A prompt clause the model can be talked out of is not a guarantee; the tool is the one place every draft passes through.

Known limits: the check proves the words are the visitor's, not that the visitor meant them as a message: a model that lifts "about hiring him" out of an instruction carries the visitor's own words, and the visitor sees them before anything is sent. A question whose words NFKC splits differently from a model's copy (some compatibility symbols) drops the message, so the visitor types it; a false match cannot occur, because what is carried is the question's own text. Homoglyphs are not folded, as in the gate.

## D-079 · 2026-12-06 · Accepted · Claude (delegated by the owner)

**A live run plays like a replay of the same events (#260). The drawer opens at the run's end and at nothing before it, and the answer line keeps its whole text's room while it types. Amends D-055 and the review of batch b-11, finding 1 (the answer's arrival opened the drawer), D-056 item 7, spec 02 §9.2 and §11.2, spec 03 §5.1, spec 07 §4.1 and spec 09 §7.2.**

The owner, 2026-12-06, after live runs on the local endpoint: the answer started before the board had finished, the drawer grew while the answer typed, the run timeline mostly showed plan and compose. Three real runs (`claude-haiku-5-5`, `next dev` with `LIVE_AGENT=on`) and the recorded traces played as live streams showed why: the boards' runs (`tests/fixtures/fit-run.json`) put their cards at the end, after the answer's text, but the model's cards come with its first step's tool results (spec 04 §3.1), seconds before its answer. The drawer opened on the first card (the answer ticket's landing, D-055), mid-run, and covered the board while the gate, the loop and the timeline still played; then the answer typed into the open drawer, which grew with each line it wrapped to (351 → 540 px for `projects` at 1440). A recorded trace played live at its measured pace was the same as its chip's replay, so the cause is the run's shape, not the live path.

1. **The drawer opens at the run's end.** A `run-start` closes it and `run-finish` (or `awaiting-approval`) opens it, as before; so does the run's own `run-error`, which ends it as surely (amended in place by finding 3 of batch b-26's review: as first written, a run that failed after its cards arrived, a provider failing on its second step or a stream cut short, never opened the drawer, where before this decision the answer's arrival had; the Answer tab shows the error's message and the suggestion chips, spec 03 §6, live as on replay). A query that cannot be loaded still moves nothing (D-049). Nothing between the start and the end opens it. The answer ticket still flies at the run's first card and lands on the closed drawer; it opens nothing, so it is never under an open drawer. The UI store's `answerArrival`, `arriveAnswer` and `useAnswerArrivals`, `drawerOnAnswer` and the ticket's `done` callback are gone. A visitor who opens the drawer mid-run still can.
2. **The answer line reserves its room.** `TypedText`'s `reserve` lays the untyped rest of the text out behind the typed part, `aria-hidden` and `visibility: hidden`, so the line is as tall from its first character as when whole, and the drawer's measured height does not change while it types. Only the Answer tab's line reserves; the agent card's think line is one line, cut, with a caret after the typed part. The accessible text is the whole text at once, as D-056 item 7 has it.

- Considered and rejected: deferring the cards to the end of the stream on the server (the events are the model's in their order, and a reorder is what rule 3 forbids); holding the drawer's height at its largest (it still jumps once the line wraps); opening the drawer when the model's last step starts (a step does not say it is the last).
- Verified: `tests/e2e/live-presentation.spec.ts` plays one real captured response (`tests/fixtures/live/fit-stream.json`) at the pace the browser read it, and the `roles` recording in bursts at its step boundaries three times slower, through the page's own `fetch`, at 1440, 820, 390 and under reduced motion, and checks every painted frame: the drawer closed while the run plays, one height while the answer types, every timeline lane at the end, the meta line never going back, and the live run's sequence of visible stages equal to the same recording's replay. Without item 1 the drawer was open for the last 2 to 11 s of the run (the earliest under reduced motion); without item 2 the open drawer grew in 24 px steps as the line wrapped (372 → 444 px, 420 → 468 px). Unit tests pin the drawer's moves over the captured run and `TypedText`.
- Not a difference after all: the meta line seemed to step back for one frame when a live clock was set again (`running · 200 ms` → `8 ms`). That was the sampler, which read the page in an animation frame callback before the stage's own; read after the frame has painted, the meta line never goes back, with or without a change to the stage, so nothing in the stage changes.

Why: the board is the agent's anatomy; a visitor who asks a question should see it work to the end, and the answer should stay still once it is in front of them.

Known limits: the answer types on after `run-finish` for as long as its text takes at `type-char` (5 to 7 s for the three real runs), in the open drawer. The timeline is unchanged: the model's tool calls take tens of milliseconds against seconds of planning and composing, so the tools lane and the context lane are slivers at the measured scale; #265 asks the owner how to show them.
