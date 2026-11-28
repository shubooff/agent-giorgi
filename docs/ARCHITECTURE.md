# Architecture

> Supersedes sections 2, 3 and 5 of `docs/research/00-original-spec.md` where they differ. Section 14 lists what is still open. Library facts were checked against current documentation on 2026-11-28; items not checked say so.

## 1. What the system is

One screen, two audiences.

- **Humans** see an agent run: a graph of the agent, its memory, its tools and its evaluator on the left, and the answer as structured blocks on the right. On a phone the graph is a vertical timeline.
- **Machines** get the same content without the screen: a remote MCP server, `/llms.txt`, and Markdown when they ask for it.

Three principles decide most questions below.

1. **Nothing on screen is invented.** If a node lights up, an event caused it. If a number is shown, something measured it. A recorded run is labelled as recorded.
2. **One content source.** The graph, the agent's tools, the MCP server, `/llms.txt`, the Markdown view and the plain résumé page all read the same validated content.
3. **One event contract.** A recorded run and a live run produce the same events, and the interface cannot tell them apart.

## 2. Overview

```
content/ + agent.config.ts ──(Zod)──► content registry ──► tools registry
                                           │                     │
        ┌──────────────────────────────────┼─────────────────────┼───────────────┐
        ▼                                  ▼                     ▼               ▼
  /resume (static HTML)        /llms.txt, /api/markdown     /api/agent      /api/mcp
                                                          (live, streamed)  (read-only)
                                                                 │
   traces/*.json (recorded runs) ──► replay player ──┐           │ live adapter
                                                     ▼           ▼
                                               AgentEvent stream (one union)
                                                     │
                              ┌──────────────────────┴──────────────────────┐
                              ▼                                             ▼
                     graph reducer → Zustand store               stage channel (text, blocks)
                              │                                             │
               desktop: graph view (HTML + SVG)                   Artifact Stage (drawer /
               mobile: execution timeline                          bottom sheet), trace view
```

## 3. Content model

- `agent.config.ts` holds identity, links, the node graph (memory clusters, tools, evaluator), the featured queries and feature switches. It is parsed by one Zod schema at build time; a bad config fails the build.
- `content/` holds the long-form material: ADRs, case studies, the stack matrix. Each file is validated by the same schemas. Every item has a stable `id`; ids are what the evaluator checks (section 7).
- Each graph node has a URI for display (`tool://adr-retriever`) and a slug for code (`adr_retriever`). AI SDK and MCP tool names must be plain identifiers, so the registry maps slug ↔ URI in one place.
- Client work is described without client names or internals unless the owner marks an item as publishable.

## 4. The event contract

`AgentEvent` is one Zod discriminated union. Everything the interface does during a run is a reaction to one of these.

| Event | Carries | Effect on the graph |
|---|---|---|
| `run-start` | run id, mode (`replay` or `live`), prompt | Agent → `PLANNING`; other nodes dim |
| `tool-call` | call id, node id, input | Agent → `ROUTING`; node → active; packet travels out |
| `tool-result` | call id, node id, summary, measured `durationMs` | Node → done; packet travels back |
| `tool-error` | call id, node id, message | Node → error |
| `approval-request` | call id, node id, the draft to approve | Node → awaiting approval |
| `approval-response` | call id, approved | Node → active or denied. Emitted by the browser (section 8) |
| `synthesis-start` | — | Agent → `SYNTHESIZING` |
| `text-delta`, `block` | text, or one typed UI block | **None.** Stage channel only |
| `eval-result` | list of checks with pass or fail, verdict | Evaluator → verified, failed or ungrounded |
| `run-finish` | token usage, step count, total ms | Agent → `VERIFIED` or `FAILED`, or `AWAITING_APPROVAL` when an approval is pending; stage opens |
| `run-error` | message | Agent → `ERROR` |

Every event also carries a sequence number and a time offset from the start of the run. Exact field names are in spec 01.

Rules:

- The graph reducer is a pure function `(state, event) → state`. It ignores `text-delta` and `block`, which is what keeps the graph away from token-rate updates.
- Memory reads are tool calls (`read_memory` with a `cluster` argument, one node per cluster). That is the only way a memory node lighting up can be real.
- **Live adapter.** The agent phases are derived from AI SDK stream parts, not timers: `start` → `run-start`; `tool-call`, `tool-result`, `tool-error` map directly; a draft returned by the contact tool → `approval-request` (section 8); the first `text-start` after a tool result → `synthesis-start`; `finish` → evaluator, then `run-finish`. Tool durations are measured by a wrapper around each tool's `execute`. The endpoint awaits the adapter to its end, so the last two events are always written before the stream closes.
- **Replay player.** Reads a recorded `AgentEvent[]` and emits it with the recorded gaps, capped so no gap exceeds about 1.2 s.

## 5. Graph state and graph view

- A Zustand store holds: agent phase, a status per node, the last telemetry line per node, a packet counter per live edge, and — since D-026 — which item chips a result lit, each evaluator check's verdict, each tool's IN/OUT lines, the output node's block count, and `focus`, the list of slugs the current event touched. Statuses depend on the kind of node: memory `idle`, `active`, `done`, `error`; tool the same plus `awaiting-approval` and `denied`; evaluator `idle`, `verified`, `failed`, `ungrounded`; a check `idle`, `pass`, `fail`; the output node `idle`, `active`, `done`; an item chip is `idle` or `lit` and has no status, because it is not a call.
- Layout is computed by `layout.ts` from the config: fixed node sizes, absolute positions in the world, edge paths anchored on the node borders, and zone boxes computed from the nodes in each zone. The coordinates live there and in no document, because the layout is tuned to the camera's and the type's constraints (spec 11, section 2.2). It is a pure function with no browser APIs, so it runs on the server. **Spec 11 is the world** — twenty-eight nodes in seven zones, with the ten memory item chips derived from the content registry and the four check nodes from the evaluator's own check list, so neither can be decoration.
- **The graph is our own view, not React Flow (D-012).** Nodes are absolutely positioned HTML elements; edges are paths in one SVG layer behind them; both are rendered by Server Components from `layout.ts`. Each node has a small client part that subscribes to its own slice (`useNodeStatus(id)`) and sets `data-status`; the look of each status is CSS. **Every node is also a control**: clicking or pressing Enter on it inspects it on the stage (D-026).
- **A camera keeps the run on screen, and barely moves (D-026).** One `translate(…) scale(…)` on the single layer that holds the edge SVG, the zones, the packets and the nodes (D-020), so type, geometry and packet paths move together. **The agent is the fixed point**: during a run it stays at one screen position and the camera never translates on its own; the one automatic translation is the single shift when the stage opens or closes. What it does instead is zoom, outward only, at most three times in a run, and only when the run reaches something not comfortably in view — on a soft critically damped spring settling in about 1.4 to 1.8 seconds, which makes it the second exception after the stage spring to "choreography is CSS or the Web Animations API" (D-010). The world is laid out so a whole featured run fits in the agent-anchored view at zoom 0.8 or above on 1440 × 900, so the usual number of steps is none. Two modes, FOLLOW and STILL, in a small view control; manual pan or zoom pauses FOLLOW until the next run or RECENTER. Under reduced motion the camera does not move at all; below 768px there is no camera and the timeline is the view. The server writes the idle framing's transform inline, so the world is framed before any JavaScript runs. **Attention is carried by the run, not by the camera.**
- A **pacer** sits between the event source and the reducer and releases each event no sooner than the previous event's choreography has finished, so a featured run reads as one gesture over roughly eight to twelve seconds. It changes when things are shown, never what is shown.
- Approval never changes a size: the approve and deny panel fades in below the contact node, in space the layout always reserves — as do the agent's three-step rail and every tool's IN/OUT strip.
- Depth is opt-in and lives beside the stage: an **inspector** (the same drawer, in inspect mode), a **reading view** for one decision at length, a **command palette** on `⌘K` holding every run, node, decision, mode and camera setting, a **minimap**, and an **opening sequence** once per tab. Three blocks were added with them: a sequence diagram and a code comparison from an ADR's own fields, and the run waterfall from the run's own event offsets.
- Why not React Flow, still: the graph is not editable and nothing in it can be dragged or connected, so a library's drag, connect and selection machinery would be unused, while costing a client bundle, a hydration step before the graph is interactive, and a server-rendering setup of its own. D-026 added pan and zoom, which is the one thing a library would have given us — and it is one transform on one layer plus one spring, which is less code than the adapter would have been. Version 13 was released on 2026-11-16 with a rewritten store API and no indexed documentation yet. The view sits behind one component (`GraphView`, fed by `layout.ts` and the store), so a library can replace it if the graph ever becomes editable or large.

## 6. Live agent

- `POST /api/agent`, Node runtime on Vercel Functions. AI SDK 7 `streamText` with `@ai-sdk/anthropic`.
- Model is a config value. Default: the Haiku tier (`claude-haiku-5-5`), because the task is retrieval and summarising over a small corpus and the endpoint is public. Decide with current prices at implementation.
- Limits: prompt at most 300 characters, `stopWhen: isStepCount(4)`, `maxOutputTokens: 1200`. One prompt is one run: the endpoint accepts only `{ prompt }`. There is no chat history and no second request, which removes a class of abuse and keeps cost per run bounded (D-007, D-018).
- The response is a stream of `AgentEvent`s and nothing else. The browser validates each one with Zod. No `useChat` and no client AI library.
- Tools: `read_memory`, `get_stack`, `search_adrs`, `inspect_github` (GitHub API with a server token, cached for an hour by time-based fetch revalidation; `cacheComponents` stays off), `contact_dispatch` (drafts only, section 8).
- **Blocks come from tool results, not from the model.** A registry maps each tool's typed output to a UI block (`ADRCard`, `TopologyCard`, `StackMatrix`, `ContactCard`, `RepoCard`). The model writes only the short narrative around them. This keeps the stage typed and makes grounding checkable.
- System prompt: speaks about Giorgi in the third person, answers only from tool results and cites the id of each item it uses (for example `[adr-003]`), declines anything else in one sentence. A visitor can still make it say odd things; they cannot make it speak *as* Giorgi.

## 7. Evaluator

`eval://engineering-standards` is a deterministic function that runs on the server at the end of a run. No model call.

1. **Schema**: every tool output and every block is validated at run time.
2. **Grounding**: every id the model cites in its text was returned by a tool in this run, and if tools returned items the text cites at least one.
3. **Tool use**: the answer followed at least one tool result. A reply with no tool call is labelled `UNGROUNDED`, not verified.
4. **Completion**: the run ended with a normal stop, not on the token limit or the step limit.

Each check can fail on a real run (D-019). The first draft's checks could not: blocks are built from tool results, so checking them against tool results always passed. The interface shows a failure. It does not judge the prose; the node's label says what it checks so it does not claim more.

## 8. Replay and contact

- **Recorded runs.** `pnpm trace:record <query-id>` runs the featured prompt against the local live endpoint and saves the `AgentEvent[]` with its real durations and token counts to `traces/`. CI validates every trace against the schema, so a contract change that breaks a trace fails the build. The interface shows `REPLAY · recorded <date>`.
- **Launch order (D-013).** The live endpoint is built before launch but is switched off in production (`LIVE_AGENT=off`); it exists so the owner can record the featured traces locally with their own key. The public site launches with recorded runs and contact only. Opening live prompts to visitors is a later milestone with its own protections (section 13). While the graph and stage are being built, hand-written fixture traces in `tests/fixtures/` drive them; fixtures never ship.
- **Contact is draft, then approve (D-018).** The agent never sends. On the live path the `contact_dispatch` tool validates the model's draft and returns it, and the run ends with the contact node awaiting approval and the stage open on the `ContactCard`, filled with the draft. On the replay path the contact chip plays the same events from a short script, with an empty form, because the message is the visitor's. In both, `APPROVE` makes the browser post the form as the human left it to `POST /api/contact`, and the browser emits `approval-response` and then `tool-result` or `tool-error` with the duration it measured. `DENY` ends the run with the node denied.
- **One endpoint sends.** `dispatchContact()` is called only by `/api/contact`. It validates with Zod, sends to a recipient fixed in server configuration, and uses Resend when a key is present or returns a clearly labelled mock when not. The agent endpoint cannot reach it, so the bot check and the one rate-limit rule protect every send.
- **No domain is needed at first (D-015).** Without a verified domain Resend sends from `onboarding@resend.dev` only to the account owner's own address, which is exactly this case: the only recipient is the owner. The visitor's address goes in `Reply-To`. A verified domain later changes only the sender address.
- Approval is a step for the human, not a security control: anyone can post to `/api/contact` directly. The bot check, the rate limit, the length caps and the fixed recipient are the protection.
- **Test-only routes (D-021).** Only when `NEXT_PUBLIC_E2E=1`: `/?fixture=<name>&pause=<index|last>` replays a fixture and stops at that event, and `/e2e/states` renders every node, block, top strip and dock state. They never exist on a preview or production deployment.

## 9. Machine protocols

- **MCP**: `app/api/mcp/route.ts` with `mcp-handler` 2 (stateless Streamable HTTP, no Redis). Tools are generated from the same registry and are read-only: memory, stack, ADRs. Contact is not exposed.
- **`/llms.txt`**: a static route generated from the content registry.
- **Markdown**: a `rewrites()` entry in `next.config.ts` that matches `/` when `Accept` contains `text/markdown` and serves `/api/markdown`, which sets `Vary: Accept`. No `proxy.ts`, so the HTML page stays static.
- **`/resume`**: a plain, static, crawlable page of the same content, linked from the top strip. It is the 30-second path for a recruiter and the fallback for anything without JavaScript.

## 10. Rendering and performance

- `/` is a static Server Component: top strip, command dock, JSON-LD, and the whole graph (nodes and edges) already in the HTML. The first paint needs no JavaScript; the client code that arrives later only animates state.
- The mobile timeline is semantic HTML rendered on the server from the same config. Desktop and mobile are switched by CSS, so there is no hydration mismatch and no viewport check in JavaScript.
- Budgets, lab mobile: LCP ≤ 2.0 s, CLS ≤ 0.05, and a JavaScript byte budget for `/` set after the first build and only ever lowered.
- React Compiler is on. Node client parts are small and subscribe to one slice each, so no manual memoisation is expected; add it only where a measurement shows a need.

## 11. Motion

- All durations, easings and the one spring live in `src/lib/motion/tokens.ts`, generated from the design system (step 5).
- **Choreography must be inspectable.** State changes use CSS transitions or the Web Animations API, so a test can read `document.getAnimations()` and compare with the tokens. The signal packet is an element animated along the edge path with `offset-path`, not SMIL `<animateMotion>`, which tests cannot read and `prefers-reduced-motion` cannot switch off in CSS.
- The drawer is the one spring (`motion`). It is tested by its end state and by time to settle.
- Coral is one signal, "needs a human": approval pulses, an error is static, and each also carries a text label and an icon. Revisited when the design is made.
- Reduced motion: no packets, no heartbeat, no spring; states change at once and the run ends in the same final state.

## 12. Accessibility

- The mobile timeline doubles as the accessible view of a run: an ordered list of steps, also present for screen readers on desktop.
- An `aria-live="polite"` region announces phase changes and the approval request.
- Keyboard: `Cmd+K` opens the command palette (D-026), `Esc` closes the reading view and then the stage, every node of the world is reachable by Tab and inspectable by Enter, chips and `APPROVE` / `DENY` are buttons in tab order, and focus moves to `APPROVE` when an approval is pending.
- The desktop stage is not a modal and never traps focus. While an approval is pending, `Esc` neither closes the stage nor denies; `DENY` is the way out. The mobile bottom sheet traps focus while open, because it covers the page.

## 13. Abuse, cost and privacy

What the Hobby plan gives, read from Vercel's documentation on 2026-11-28:

- **BotID** Basic is free on every plan. Deep Analysis is Pro and above, charged per call.
- **WAF rate limiting** is on every plan. Hobby has one rate-limit rule per project (inside three custom firewall rules), keyed by IP or JA4, fixed window of 10 s to 10 min, with 1,000,000 allowed requests included.
- The rate-limit SDK (`@vercel/firewall`, `checkRateLimit`) needs a dashboard rule with a rate-limit id, and that rule counts as the project's one rule on Hobby. So launch uses one dashboard rule and no SDK call.
- Functions: up to 300 s, 1,000,000 invocations a month. Over a Hobby limit, the feature stops for 30 days.

**At launch (D-014)** only `/api/contact` can cost anything or be abused:

1. BotID Basic check in the handler.
2. The one WAF rate-limit rule on `/api/contact`, by IP, for example 3 requests in 10 minutes.
3. Zod validation, length caps, fixed recipient.
4. No shared store and no paid service.

**When live prompts open to visitors** (later milestone), add, cheapest first:

1. Recorded runs stay the default path.
2. Input caps and the step and token limits bound one run.
3. A shared store (Upstash Redis through the Vercel Marketplace) for a per-IP limit on `/api/agent` and a global daily token budget. When the budget is spent, the dock says live mode is resting and only recorded runs play.
4. A spend cap on the Anthropic key, and `LIVE_AGENT=off` as the switch.

Without a store configured (local development, a fork), the limiter is in memory and live mode needs an explicit opt-in.

Privacy: prompts and contact messages are not stored. Logs carry run id, token counts and durations only. The runtime label in the top strip is read from the environment (for example the function region), never hard-coded.

## 14. Decisions taken, and open

Taken (each has a full entry in `docs/DECISIONS.md`):

- D-001 One `AgentEvent` union for replay and live; pure reducer.
- D-002 Memory reads are tool calls.
- D-003 Blocks are produced from tool results by a registry, not by the model.
- D-004 The evaluator is deterministic and can fail.
- D-005 Traces are recorded from real runs and labelled.
- D-006 Contact goes through one dispatch function; approval is not a security control.
- D-007 Single-turn runs, no chat history.
- D-008 The agent speaks in the third person.
- D-009 Markdown negotiation by `rewrites()`, no proxy file.
- D-010 Choreography in CSS or WAAPI; no SMIL.
- D-011 A plain `/resume` page exists.
- D-012 The graph is a server-rendered HTML and SVG view of our own; React Flow is not used (section 5).
- D-013 Launch is recorded runs plus contact. The live endpoint exists before launch for recording only; public live prompts are a later milestone (owner, 2026-11-28).
- D-014 Launch protection is BotID Basic and one WAF rate-limit rule on `/api/contact`; a shared store arrives with public live prompts.
- D-015 Contact sends through Resend's test sender to the owner's own address until a domain exists (owner: no domain yet, 2026-11-28).
- D-016 Content starts as samples. Every sample item carries `sample: true` and shows a `SAMPLE` tag; a check blocks the public launch while any sample remains (owner: "come up with something, later we add mine", 2026-11-28). The samples are reworded from the owner's own decisions in `M2 Next.js`, so replacing them is an edit, not a rewrite.
- D-017 The repository `shubooff/agent-giorgi` is private until launch. Actions minutes are metered while it is private, so per-push CI stays at the fast level until then.
- D-023 The repository is public from 2026-11-28 and GitHub Actions is the gate for every pull request (owner). Commit author addresses were rewritten to the owner's noreply address first. Supersedes D-017.
- D-024 A ruleset protects `main` (pull request required, `static` and `test` required, no force push), and GitHub Copilot reviews every pull request alongside the Claude review (owner).
- D-018 Contact is draft, then approve. The agent endpoint takes only a prompt, streams only `AgentEvent`s and cannot send; `/api/contact` is the one endpoint that sends. Replaces the AI SDK's pause-and-resume tool approval, which needed the browser to send back message history that a visitor could forge. Amends D-006 and D-007.
- D-019 The evaluator's checks are schema, grounding by cited ids, tool use and completion, each able to fail on a real run. Amends D-004.
- D-020 The graph scales by one transform on the layer holding edges and nodes, and approval never changes a size.
- D-021 Two test-only routes reach any state; they exist only in test builds.
- D-022 Design checks on a pull request cover the boards it touches. The author runs them, and the reviewing session runs them again when a region is marked built. The whole suite runs at the end of a milestone.
- D-025 Tasks are grouped into batches; a task merges into its batch branch on CI alone, and each batch is reviewed once as one pull request into `main` (owner: "do multiple prs and then review once to work fast and cost less"). Amends D-022.
- D-026 **Design version 2**: a world of twenty-eight nodes in seven zones, a camera that keeps the agent fixed and only zooms outward, a pacer, an explorable graph, three more blocks, an opening sequence, a command palette and a reading view (owner: "more complex in general, and canvas style where the view follows the request from the agent to nodes and back", then three verdicts on the camera, the last "the camera moves left and right and also crazy fast and it's kinda hard to follow"). Amends D-012 (pan and zoom now exist), D-020 (the single scaled layer is the camera's) and D-010 (the camera is a second exception to CSS and WAAPI). Spec 11 is the design; section 5 above is the summary.

Open, for the owner:

1. **Template goal**: is "forkable by others" a requirement for launch, or a nice outcome of keeping content in config? Assumed for now: an outcome, not a requirement.
2. **Sample content source**: may the samples be drawn from `M2 Next.js` decisions (caching rules, checkout retries, design-to-code checks, review cost), or is that project off limits for public text?

## 15. Repository layout

```text
agent.config.ts            identity, graph, featured queries, switches
content/                   ADRs, case studies, stack (validated)
traces/                    recorded runs (AgentEvent[] per featured query)
scripts/                   check and build scripts (rules, content, tokens, trace recording)
qa/                        deep-pass artefacts (git-ignored)
design/                    pinned design source, boards manifest, motion spec (step 5)
docs/                      ARCHITECTURE, HARNESS, DECISIONS, STATUS, ROADMAP, specs/, log/
src/
  env.ts                   the only reader of process.env
  app/
    page.tsx               static shell + server-rendered graph (GraphView)
    resume/page.tsx        plain résumé
    llms.txt/route.ts
    api/agent/route.ts     live run
    api/contact/route.ts   contact dispatch
    api/mcp/route.ts       MCP server
    api/markdown/route.ts  Markdown view
    e2e/states/page.tsx    every component state (test builds only)
  lib/
    schema/                Zod: config, content, AgentEvent, UI blocks
    content/               registry over agent.config.ts and content/
    agent/                 tools, live adapter, evaluator, dispatch, limits
    replay/                player
    graph/                 layout, reducer, store
    motion/                tokens
  components/
    graph/                 GraphView, nodes/, edges/, MobileTimeline
    dock/  telemetry/  stage/ (+ blocks/)
tests/
  fixtures/                hand-written traces for development and tests
  unit/                    reducer, evaluator, schemas, adapter
  e2e/                     replay, approval, keyboard, reduced motion
  design/                  boards and interactions (step 6)
```
