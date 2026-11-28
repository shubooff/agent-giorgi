# Decisions

Every decision that shapes the build, oldest first. A decision is changed by adding a new entry that supersedes it, never by editing the old one. Old entries keep their text and are not marked, so check the index before relying on one.

Each heading is `D-NNN · date · status · who decided`.

- **Owner** — the project owner said so in a session. Only the owner overturns it.
- **Claude** — the orchestrating session decided it and the owner has not objected. Status `Accepted (draft)` means exactly that: it is in force, and the owner can still overturn it at no cost until the code that depends on it exists.

## Index

Nothing here is superseded yet. `Supersedes` names what an entry replaces, usually a section of `docs/research/00-original-spec.md` (written `spec §N`).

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
| D-017 | The repository is private until launch | — | — |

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

Why: a hand-written trace is a claim about latency and token use that nobody measured. Recording turns the featured runs into evidence and keeps the numbers on screen honest. It also costs the owner four model calls rather than a public endpoint.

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

**The repository `shubooff/agent-giorgi` is private until launch. There is no branch protection. Because Actions minutes are metered on a private repository, per-push CI stays at the fast level until the repository is public.**

- Fast level per push: `pnpm check` (lint, format check, typecheck, unit tests) and `pnpm build`.
- The full pull request level — browser tests, design comparison, trace validation — runs per pull request once the repository is public (P-9).
- If the minutes run out, the fallback is the local check plus a `/code-review` pass in a separate session. Spec 10 owns the rule.
- Only the owner merges, enforced socially rather than by a branch rule.

Why: GitHub Actions minutes on standard runners are not metered for public repositories and are metered for private ones. Spending the owner's minutes on browser tests for a site with no visitors is the wrong trade; the same checks run locally in seconds.

Known limits: without branch protection nothing technically prevents a push to `main`. Every session is told not to, and the owner reviews every pull request, but the guarantee is a convention. A failing check cannot block a merge either.
