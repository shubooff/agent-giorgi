# Architecture

> The design is `docs/design/concepts/agent-v18.html` (D-027). Section 14 lists what is still open. Library facts were checked against current documentation on 2026-11-28 and, for the AI SDK's step parts, on 2026-12-01; items not checked say so.

## 1. What the system is

One screen, two audiences.

- **Humans** see an agent answer one question about Giorgi. They see the context it was given, the gate that screened the question, its loop (Plan, Call, Read, Answer), every tool call on a timeline, and the answer as cards in a drawer.
- **Machines** get the same content without the screen: a remote MCP server, `/llms.txt`, and Markdown when they ask for it.

Three principles decide most questions below.

1. **Nothing on screen is invented.** If a card lights up, an event caused it. If a number is shown, something measured it, and a timing shown is measured run time, never animation time; only how fast a run plays is presentation (D-053). A recorded run is labelled as recorded.
2. **One content source.** The tools, the cards, the MCP server, `/llms.txt`, the Markdown view and the plain résumé page all read the same validated content.
3. **One event contract.** A recorded run and a live run produce the same events, and the interface cannot tell them apart. Only the REPLAY badge knows which one is playing.

## 2. Overview

```
content/ + agent.config.ts ──(Zod)──► content registry ──► tools registry (6 tools)
                                           │                     │
        ┌──────────────────────────────────┼─────────────────────┼───────────────┐
        ▼                                  ▼                     ▼               ▼
  /resume (static HTML)        /llms.txt, /api/markdown     /api/agent      /api/mcp
                                                       gate → streamText    (read-only)
                                                         → adapter
   traces/*.json (recorded runs) ──► replay player ──┐           │
                                                     ▼           ▼
                                               AgentEvent stream (one union)
                                                     │  (pacer: when, never what)
                              ┌──────────────────────┴──────────────────────┐
                              ▼                                             ▼
                     run reducer → Zustand run store            answer channel (text, blocks)
                              │                                             │
          gate · loop · context cards · tool cards · timeline     drawer: Answer, Trace tabs
```

The page itself (`/`) is rendered on the server from the config and the registry; the client parts above only run and animate a run.

## 3. Content model

- `agent.config.ts` holds identity, links, the model and its limits, the six tools with their descriptions and MCP exposure, the context cards, the gate's check lists, the featured queries (the suggestion chips and their follow-ups), the slash commands and the feature switches. One Zod schema parses it at build time; a bad config fails the build.
- `content/` holds five kinds (D-029): **about** (story, principles, contact), **skill** (area, level, proof), **project** (anonymised work), **role** (role, period, proof) and **lab** (side projects, after launch). Each item has a stable `id`; ids are what the evaluator's grounding check reads (section 7).
- Every item starts as a sample (`sample: true`, shown with a `SAMPLE` tag); a release gate fails while any remain (D-016).
- Client work is described without client names or internals unless the owner marks an item as publishable.

## 4. The event contract

`AgentEvent` is one Zod discriminated union (D-001, D-028). Every event carries `seq` (its position) and `atMs` (milliseconds from `run-start`), both recorded, never computed at play time. Exact field names are in spec 01.

| Event | Carries | What it drives |
|---|---|---|
| `run-start` | run id, mode (`replay`, `live`), source (`web`, `mcp`), prompt, query id | state → `running`; everything resets |
| `gate-result` | verdict, checks `{name, pass}` | gate card; gate lane |
| `context-ready` | prompt characters, tool count | context cards; context lane |
| `step-start` | step number | agent lane; Plan on step 1, end of Read after it |
| `tool-call` | call id, tool, input | Call; the tool card goes busy; its lane bar starts |
| `tool-result` | call id, tool, summary, `durationMs`, item count, `sourceIds` | the tool card goes done; its bar ends |
| `tool-error` | call id, tool, message, `durationMs` | the tool card goes error |
| `step-finish` | step number, finish reason, usage (with cached input tokens or null) | Read when the reason is tool calls; step counter; "cache hit" on the profile card only when cached tokens were reported |
| `approval-request` | call id, the draft | the `draft_contact` card awaits a human |
| `approval-response` | call id, approved | approve or deny; emitted by the browser (section 8) |
| `text-delta`, `block` | text, or one typed answer card | **answer channel only**; never run state |
| `eval-result` | checks with pass or fail, verdict | the drawer's status line |
| `run-finish` | usage, steps, total ms | state → `finished`, or `awaiting-approval` |
| `run-error` | message | state → `error` |

Rules:

- **The run reducer is a pure function `(RunState, AgentEvent) → RunState`.** It ignores `text-delta` and `block`. It counts and drops events that break the contract instead of throwing.
- **Derived, never stored:** the loop phase, each card's status, the counters (calls, sources, step N of 4) and the timeline's lanes are pure functions of run state. Plan runs from step 1's `step-start` to its first `tool-call`; Call from a `tool-call` to its result; Read from a `step-finish` with reason tool calls to the next `step-start`; Answer is the last step to `run-finish`.
- **The timeline** is `lanes(events)`: a gate lane (`run-start` → `gate-result`), a context lane (`gate-result` → `context-ready`), an agent lane (plan, read and compose segments) and one lane per concurrent tool call (call → result, matched by call id). The axis is measured run time.
- **Live adapter.** AI SDK 7 stream parts map one to one where they can: `start-step` → `step-start`, `tool-call`, `tool-result` and `tool-error` directly, `finish-step` → `step-finish` with its `usage`, a draft returned by `draft_contact` → `approval-request`, `finish` → evaluator, then `run-finish`. The gate and the context step run on the server before `streamText` and emit their own events. Tool durations are measured by a wrapper around each tool's `execute`. The endpoint awaits the adapter to its end.
- **Replay player.** Reads a recorded `AgentEvent[]` and emits it with the recorded gaps, each capped at about 1.2 s.

## 5. The page and run state

- **Regions** (v18): a top bar (squared-G mark, name, version tag, repository link, run state, REPLAY badge); seven context cards (who, profile, this question, rules, tools, format, limits); the ask box with suggestion chips and slash commands; the gate card; the agent card with the loop and its step counter; the run timeline; six tool cards; the drawer with Answer, Trace, MCP and Colophon tabs; the boot overlay.
- **Server.** `/` is a static Server Component. Every region's markup, text and idle state comes from the config and the registry, including the welcome answer in the drawer and the limits card. With JavaScript off the page is complete; the ask box points to `/resume`.
- **Client.** Small islands, each subscribing to one slice and setting `data-s` on its region; the look of each status is CSS: `GateState`, `LoopState`, `ContextCardState`, `ToolCardState`, `RunTimeline`, `AnswerPane`, `TracePane`, `AskBox`, `DrawerTabs`, `BootOverlay`, `Wires`.
- **Two stores.** The run store holds run state from the reducer (rule 2). A separate UI store holds what is not telemetry: drawer open, active tab, ask text, boot seen. The answer accumulator holds the answer channel.
- **Wires and packets.** An SVG layer behind the cards draws the wires from the rendered boxes after hydration; a ticket travels a wire with the Web Animations API on `offset-path` when an event names that edge (question to agent, call to tool, result back, answer to drawer). They are decoration and `aria-hidden`. Phones have no wires; under reduced motion the wires are drawn static, with no draw-in, no tickets and no heartbeat.
- **Breakpoints** are CSS only: desktop ≥ 1024 px (three columns, the board never scrolls, the drawer overlays the bottom); tablet 768–1023 px (centre and tools columns, context under the agent); phone < 768 px (one column, the drawer in the page flow at the end, full width and always open, no wires). Two phone behaviours read `matchMedia` after hydration: following the working card by scrolling, and turning packets off.
- **A pacer** sits between the event source and the reducer and releases each event no sooner than the previous event's transition has finished, so a replay reads as one gesture. It changes when things are shown, never what.

## 6. Live agent

- `POST /api/agent`, Node runtime on Vercel Functions. AI SDK 7 `streamText` with `@ai-sdk/anthropic`.
- The model is a config value. Default: the Haiku tier (`claude-haiku-5-5`); decide with current prices at implementation.
- Limits: prompt at most 300 characters, `stopWhen: isStepCount(4)`, `maxOutputTokens: 1200`. One prompt is one run: the endpoint accepts only `{ prompt }`. There is no chat history and no second request (D-007, D-018).
- The response is a stream of `AgentEvent`s and nothing else. The browser validates each one with Zod. No `useChat` and no client AI library.
- Tools (D-029): `get_about`, `get_skills`, `get_projects`, `get_roles`, `get_lab` (after launch) and `draft_contact` (drafts only, section 8).
- **Answer cards come from tool results, not from the model.** A registry maps each tool's typed output to a card; the model writes only the short line around them.
- System prompt: speaks about Giorgi in the third person, answers only from tool results and cites the id of each item it uses (for example `[project-002]`), declines anything else in one sentence.

## 7. Gate and evaluator

**Gate (D-030).** A deterministic function on the server, before any model call. Four checks, each able to fail: `length` (1–300), `injection` (a fixed phrase list), `on-topic` (a keyword list), `personal-data` (e-mail, phone and card-number patterns). A failed gate ends the run with `gate-result` and `run-finish`; the model is never called. The labels say what each check does.

**Evaluator (D-019).** `eval://engineering-standards`, deterministic, at the end of a run. No model call.

1. **Schema**: every tool output and every card is validated at run time.
2. **Grounding**: every id the model cites was returned by a tool in this run, and if tools returned items the text cites at least one.
3. **Tool use**: the answer followed at least one tool result; otherwise the verdict is `ungrounded`.
4. **Completion**: the run ended on a normal stop, not on the token or step limit.

The drawer's status line shows the verdict. "Grounded" appears only when the grounding check passed.

## 8. Replay, launch and contact

- **Recorded runs.** `pnpm trace:record <query-id>` runs a featured prompt against the local live endpoint and saves the `AgentEvent[]` with its real durations and token counts to `traces/`. CI validates every trace against the schema. The interface shows `REPLAY · recorded <date>`.
- **Launch (D-013, D-031).** The live endpoint is built before launch and switched off in production (`LIVE_AGENT=off`). With it off, the suggestion chips play recorded runs and the ask box accepts slash commands only, saying that live questions are off. Hand-written fixtures in `tests/fixtures/` drive development and never ship.
- **Slash commands** need no model: `/whoami` plays the recorded about run, `/stack` and `/rules` open the Colophon tab, `/replay` replays the boot sequence, `/help` lists the commands.
- **Contact is draft, then approve (D-018, D-029).** The agent never sends. On the live path `draft_contact` validates the model's draft and returns it; the run ends with its card awaiting approval and the Answer tab showing the draft. On the replay path the contact chip plays the same events with an empty form, because the message is the visitor's. `APPROVE` makes the browser post the form as the human left it to `POST /api/contact`, then emit `approval-response` and `tool-result` or `tool-error` with the duration it measured. `DENY` ends the run with the card denied.
- **One endpoint sends.** `dispatchContact()` is called only by `/api/contact`. It validates with Zod, sends to a recipient fixed in server configuration through Resend (or returns a labelled mock without a key), and the agent endpoint cannot reach it.
- **No domain is needed at first (D-015).** Resend's test sender delivers to the owner's own address; the visitor's address goes in `Reply-To`.
- **Test-only routes (D-032).** Only when `NEXT_PUBLIC_E2E=1`: `/?state=<name>&pause=<index|last>` opens one of the eight design states, and `/e2e/states` renders every component state. They never exist on a preview or production deployment.

## 9. Machine protocols

- **MCP**: `app/api/mcp/route.ts` with `mcp-handler` 2 (stateless Streamable HTTP, no Redis). Tools are generated from the same registry and are read-only. `draft_contact` is not exposed. The MCP tab shows the install command and which tools are exposed.
- **`/llms.txt`**: a static route generated from the content registry.
- **Markdown**: a `rewrites()` entry in `next.config.ts` that matches `/` when `Accept` contains `text/markdown` and serves `/api/markdown`, which sets `Vary: Accept`. No `proxy.ts` (D-009).
- **`/resume`**: a plain, static, crawlable page of the same content, linked from the top bar.

## 10. Rendering and performance

- `/` prerenders. The first paint needs no JavaScript.
- Budgets, lab mobile: LCP ≤ 2.0 s, CLS ≤ 0.05, and the JavaScript of `/` at most 760,000 bytes uncompressed and 240,000 transferred, set from the first measurements and only ever lowered (D-071). What each number is, and `node scripts/perf-budget.mjs`, which checks them, are spec 09 section 9.
- React Compiler is on. Islands subscribe to one slice each, so no manual memoisation is expected; add it only where a measurement shows a need.
- The version tag is the latest git tag, written at build time into a generated module (D-035).

## 11. Motion

- All durations and easings live in `src/lib/motion/tokens.ts`, generated from the pinned design system.
- **Choreography is inspectable**: CSS transitions or the Web Animations API, so a test can read `document.getAnimations()` and compare with the tokens. Tickets travel wires with `offset-path`, not `requestAnimationFrame` as in the prototype.
- Signal colours mark live states only: agent amber, context cyan, tool violet, evaluator green, human-in-the-loop rose. Each also carries a text label.
- Reduced motion: static wires, no tickets, no heartbeats, no boot sequence, no typewriter; states change at once and the run ends in the same final state with the same measured timings.

## 12. Accessibility

- The Trace tab's event list is the accessible run log, present for screen readers at every width. One `aria-live="polite"` region announces phase changes, the answer and an approval request.
- The drawer's tabs are a proper tablist (`aria-controls`, panels, arrow keys).
- Keyboard: `/` focuses the ask box without swallowing the character; `Esc` leaves the ask box, then closes the drawer; chips, tool cards, tabs, `APPROVE` and `DENY` are buttons in tab order; tool contracts shown on hover are also shown on focus. The run timeline's lanes, where a run outgrows their card and they scroll, are a tab stop between the ask box and the tool cards, so the keyboard can scroll them (D-061).
- While an approval is pending, focus moves to the first empty field of the draft, or to `APPROVE` when the draft is valid; `Esc` neither closes nor denies. The drawer never traps focus: on desktop and tablet it overlays the board's bottom, and on phones it is part of the page flow.

## 13. Abuse, cost and privacy

What the Hobby plan gives, read from Vercel's documentation on 2026-11-28:

- **BotID** Basic is free on every plan. Deep Analysis is Pro and above.
- **WAF rate limiting**: one rate-limit rule per project on Hobby, keyed by IP or JA4, fixed window of 10 s to 10 min.
- The rate-limit SDK needs a dashboard rule that counts as that one rule, so launch uses a dashboard rule and no SDK call.
- Functions: up to 300 s, 1,000,000 invocations a month.

**At launch (D-014)** only `/api/contact` can cost anything or be abused:

1. BotID Basic check in the handler.
2. The one WAF rate-limit rule on `/api/contact`, by IP.
3. Zod validation, length caps, fixed recipient.

**Before live prompts open to visitors** (milestone Y), `/api/agent` gets its own BotID check, a per-IP limit and a global daily token budget in a shared store (Upstash Redis through the Vercel Marketplace), a spend cap on the Anthropic key, and `LIVE_AGENT=off` stays the switch. When the budget is spent, the ask box says live mode is resting and the chips still play recorded runs.

Privacy: prompts and contact messages are not stored. Logs carry run id, token counts and durations only.

## 14. Decisions taken, and open

Every decision has a full entry in `docs/DECISIONS.md`, with an index of what supersedes what. In force for this design: D-001 (amended by D-028), D-003 (amended by D-029), D-004 and D-019, D-005, D-006 and D-018 (amended by D-029), D-007, D-008, D-009, D-010 (amended by D-027), D-011, D-013 (amended by D-031), D-014, D-015, D-016, D-021 and D-022 (amended by D-032), D-023, D-024, D-025 (amended by D-034), D-027 to D-035.

Open, for the owner:

1. **Real content** in place of the samples (W-6), including whether the samples may draw on the `M2 Next.js` decisions.
2. **The gate's lists**: the injection phrases, topic keywords and personal-data patterns are proposed in spec 04 and reviewed by the owner before S-4 merges.

## 15. Repository layout

```text
agent.config.ts            identity, model and limits, tools, context cards, gate lists, chips, switches
content/                   about, skills, projects, roles, lab (validated)
traces/                    recorded runs (AgentEvent[] per featured query)
scripts/                   check and build scripts (rules, content, tokens, version, trace recording)
design/                    pinned v18 design system and boards, board manifest
docs/                      ARCHITECTURE, HARNESS, DECISIONS, STATUS, ROADMAP, specs/, log/, design/concepts/
src/
  env.ts                   the only reader of process.env
  app/
    page.tsx               the board, server-rendered
    resume/page.tsx        plain résumé
    llms.txt/route.ts
    api/agent/route.ts     live run (gate, streamText, adapter)
    api/contact/route.ts   contact dispatch
    api/mcp/route.ts       MCP server
    api/markdown/route.ts  Markdown view
    e2e/states/page.tsx    every component state (test builds only)
  lib/
    schema/                Zod: config, content, AgentEvent, answer cards, requests
    content/               registry over agent.config.ts and content/
    agent/                 tools, gate, live adapter, evaluator, dispatch, prompt
    run/                   reducer, store, selectors, lanes()
    replay/                player, pacer, fixture states
    contact/               the approval module and the one browser sender, postContact (D-057)
    motion/                tokens (generated)
    version.ts             generated at build (D-035)
  components/
    board/                 context cards, gate, agent loop, timeline, tool cards, wires
    ask/                   ask box, chips, slash commands
    drawer/                tabs, answer cards, trace, MCP, colophon
    shell/                 top bar, boot overlay, REPLAY badge
tests/
  fixtures/                hand-written traces for development and tests
  unit/                    reducer, lanes, gate, evaluator, schemas, adapter
  e2e/                     states, replay, approval, keyboard, reduced motion
  design/                  the design suite against the pinned boards (spec 08, D-058)
```
