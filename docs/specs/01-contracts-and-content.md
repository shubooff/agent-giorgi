# 01 — Contracts and content

This spec fixes every shape that crosses a boundary: the primitives and the statuses, `agent.config.ts`, the five content kinds, the `AgentEvent` union v2, the trace file, the answer cards, the request bodies and the six tools' inputs and outputs. It also specifies the content registry that reads them, the sample content, the release gate that refuses to ship samples, and the owner's real content. Every other spec uses these names and declares no shape of its own.

Serves: **B-3** contracts v2, **B-4** content registry and sample content, **B-5** tools and the answer-card registry (with spec 04), the trace half of **S-6** (with spec 04), **W-6** owner's real content.
Relies on: **D-001** with **D-028** (one event union, gate, context and step events, derived run state), **D-003** with **D-029** (answer cards from tool results; six tools, five content kinds), **D-004** with **D-019** (the evaluator's four checks), **D-005** (recorded traces), **D-007** (single-turn runs and their limits), **D-016** (flagged samples), **D-018** with **D-029** (`draft_contact` drafts, `/api/contact` sends), **D-030** (the input gate), **D-031** (slash commands while live mode is off).

Everything here lives in `src/lib/schema/` and `src/lib/content/`. Nothing else in the repository declares these shapes (spec 00, rule 12). Every object below is `z.strictObject` unless this spec says otherwise (rule 13). **Library facts**, read from the Zod 4 documentation on 2026-11-28 and not re-read for this rewrite: `z.discriminatedUnion`, `z.strictObject`, `z.literal`, `z.enum`, `z.iso.date()`, `z.infer`, `z.prettifyError`, `z.treeifyError`, `.readonly()`, `.superRefine`, and the top-level formats `z.email()` and `z.url()` (in Zod 4 these are not `z.string().email()` and `z.string().url()`, which are the deprecated spelling). `z.record` with a value union (section 1.3, featured MCP queries) and a `.superRefine` on a member of `z.discriminatedUnion` (the gate and evaluator events, three cards) were run against the installed `zod@4.6.7` by B-3 on 2026-12-01, and `tests/unit/schema.test.ts` exercises both.

## 1. B-3 · Schemas

Files: `src/lib/schema/{shared,config,content,event,card,request,tool}.ts` and `index.ts` re-exporting them. `shared.ts` holds sections 1.1 and 1.2, which every other file imports. The trace envelope (section 1.6) lives in `event.ts` beside the union it wraps. Unit tests in `tests/unit/schema.test.ts`: a valid and an invalid case for every schema, and a failing case for every cross-field check.

### 1.1 Primitives

```
IdSchema          = z.string().min(1).max(64).regex(/^[a-z][a-z0-9-]*$/)   // content ids, kebab-case
QueryIdSchema     = IdSchema                                               // featured query ids
CallIdSchema      = z.string().min(1).max(64)                              // a tool call's id, from the SDK or the recorder
ToolNameSchema    = z.enum(['get_about', 'get_skills', 'get_projects', 'get_roles', 'get_lab', 'draft_contact'])
UriSchema         = z.string().regex(/^(agent|eval):\/\/[a-z][a-z0-9-]*$/) // shown on screen; config only (rule 15)
StepSchema        = z.number().int().min(1).max(4)                         // D-007: at most four steps
TokenCountSchema  = z.number().int().nonnegative().nullable()              // see section 1.5
FinishReasonSchema = z.enum(['stop', 'length', 'content-filter', 'tool-calls', 'error', 'other'])
DraftIntentSchema = z.enum(['role', 'project', 'question', 'other'])
SampleSchema      = z.boolean()                                            // D-016, required on every content item
ContextCardIdSchema = z.enum(['who', 'profile', 'question', 'rules', 'tools', 'format', 'limits'])
```

**Ids carry their kind.** Each content kind's id has a fixed prefix, checked by that kind's schema: the one about item is `about`, its principles `principle-<slug>`, its contact block `contact`, then `skill-<slug>`, `project-<slug>`, `role-<slug>` and `lab-<slug>`. A citation such as `[project-checkout]` therefore says what it points at, and two kinds cannot collide on an id. The v18 prototype's `pr-checkout`, `s-arch` and `r-lead` become `project-checkout`, `skill-architecture` and `role-tech-lead`.

`FinishReasonSchema` holds the six values AI SDK 7 documents (read from Context7, `/vercel/ai` at `ai@7.0.0`, on 2026-12-01). The adapter maps any other value the SDK might send to `other` rather than failing the event (spec 04 §3.2).

### 1.2 Statuses

Defined here once (issue #145). Each list is the one set of values for its status: spec 02 §2 writes the same values as `data-run` and `data-s`, spec 02 §5 and §7 produce them, and spec 07 §3 draws them. A status outside its list is a type error, not a styling gap, and the selectors' return types are these schemas' `z.infer` (rule 12).

**Stored.** The reducer sets these in run state from events (spec 02 §5, §6); no selector and no component does.

```
RunStatusSchema      = z.enum(['idle', 'running', 'awaiting-approval', 'finished', 'error'])        // RunState.status; data-run on the board
CallStatusSchema     = z.enum(['open', 'done', 'error', 'awaiting-approval', 'sending', 'denied'])  // CallState.status, one per call
ApprovalStatusSchema = z.enum(['pending', 'sending', 'sent', 'failed', 'denied'])                   // RunState.approval.state
```

**Derived.** Spec 02 §7's selectors compute these from run state, and from the config or the ask text where named. **None is stored and none is carried by an event**, except the verdict (D-028). Each is a `data-s` value.

```
RunLabelStatusSchema    = z.enum(['idle', 'busy', 'done', 'error'])                                  // the top bar's run state, spec 02 §7.6
GateStatusSchema        = z.enum(['idle', 'listen', 'active', 'pass', 'refuse', 'quiet'])           // spec 02 §7.3
ContextCardStatusSchema = z.enum(['idle', 'active', 'done', 'quiet'])                               // spec 02 §7.5
LoopStepSchema          = z.enum(['plan', 'call', 'read', 'answer'])
LoopStepStatusSchema    = z.enum(['idle', 'active', 'done'])                                        // spec 02 §7.1
ToolCardStatusSchema    = z.enum(['idle', 'quiet', 'active', 'done', 'error', 'awaiting', 'sending', 'denied', 'later'])   // spec 02 §7.4
VerdictSchema           = z.enum(['verified', 'failed', 'ungrounded'])
```

- **A call's status is not its tool card's.** A tool may be called more than once, so the card is derived from all of its calls (spec 02 §7.4), and the two lists differ on purpose: a call is `open` while its card is `active`; a call `awaiting-approval` shows `awaiting`; `idle`, `quiet` and `later` belong to the card alone, which has no call yet or is marked by the config. Likewise the top bar's label is derived from the run's status: `running` and `awaiting-approval` both read `busy`, with their own words, and `finished` reads `done` or `error` by the verdict (spec 02 §7.6).
- `later` comes from the config, not from an event: a tool whose `status` is `later` (section 1.3) shows it at all times, and the reducer never moves it.
- Only `draft_contact` reaches `awaiting`, `sending` and `denied` (D-018). `active` is a call open between its `tool-call` and its result.
- `listen` is the gate's one value that comes from UI state: the visitor typing into the ask box before any run (spec 02 §7.3). It is not telemetry and takes no signal colour (spec 07 §3.4).
- `quiet` is what a run has not used: a card no call has reached yet, and the gate and context cards of an MCP run.
- The loop steps are derived exactly as ARCHITECTURE §4 says: Plan from step 1's `step-start` to its first `tool-call`; Call from a `tool-call` to its result; Read from a `step-finish` whose reason is `tool-calls` to the next `step-start`; Answer from the last step's start to `run-finish`. An MCP replay has no `step-start`, so only Call is ever active.
- `VerdictSchema` is the evaluator's verdict and also the `eval-result` event's field (section 1.5); it is the one value here that an event carries.
- `tests/unit/status-values.test.ts` replays the stand-in runs through the reducer and the selectors and fails if any list holds a value nothing produces, if anything produces a value outside its list, or if a pinned v19 board shows or styles a status its list does not hold.

### 1.3 Config — `agent.config.ts`

```
AgentConfigSchema = z.strictObject({
  identity: z.strictObject({
    uri:      UriSchema,                     // 'agent://giorgi-shubitidze'
    name:     z.string().min(1).max(60),
    role:     z.string().min(1).max(60),     // 'Solutions architect'
    summary:  z.string().min(1).max(280),
    location: z.string().min(1).max(60),
    sample:   SampleSchema,
  }),
  evaluator: z.strictObject({
    uri:   UriSchema,                        // 'eval://engineering-standards'
    label: z.string().min(1).max(40),
  }),
  repository: z.url(),                       // the top bar's source link; the version tag links to its releases (D-035)
  mcp: z.strictObject({
    name: z.string().regex(/^[a-z][a-z0-9-]{1,39}$/),  // the MCP server's name in the install command, 'agent-giorgi' (D-052)
  }),
  links: z.array(z.strictObject({
    label: z.string().min(1).max(40),
    href:  z.url(),
    kind:  z.enum(['github', 'linkedin', 'email', 'other']),
  })).min(1),
  model: z.strictObject({
    id:              z.string().min(1),      // 'claude-haiku-5-5' (ARCHITECTURE §6)
    maxOutputTokens: z.number().int().positive(),   // 1200
    maxSteps:        z.number().int().positive(),   // 4
    maxPromptChars:  z.number().int().positive(),   // 300
  }),
  tools:           z.array(ToolConfigSchema).length(6),
  contextCards:    z.array(ContextCardSchema).length(7),
  gate: z.strictObject({
    label:            z.string().min(1).max(24),   // the gate card's label, 'Input gate'
    checks:           z.array(z.strictObject({     // the four checks in the card's order (spec 02 §1)
                        name:  GateCheckNameSchema,  // 'length' | 'injection' | 'on-topic' | 'personal-data'
                        label: z.string().min(1).max(24),
                      })).length(4),
    injectionPhrases: z.array(z.string().min(4).max(80)).min(1),
    topicKeywords:    z.array(z.string().min(2).max(40)).min(1),
  }),
  featuredQueries: z.array(FeaturedQuerySchema).min(1),
  commands:        z.array(CommandSchema).min(1),
  features: z.strictObject({
    livePrompts:   z.boolean(),              // D-013, D-031: false until Y-4
    mcp:           z.boolean(),              // the MCP route serves tools
    idleHeartbeat: z.boolean(),              // the idle pulse on the agent card (spec 02)
  }),
  ui:              UiSchema,                 // the page's own words (U-2), below
})

ToolConfigSchema = z.strictObject({
  name:        ToolNameSchema,
  title:       z.string().min(1).max(32),    // the card's title
  description: z.string().min(1).max(240),   // the model's tool description and MCP's
  caption:     z.string().min(1).max(32),    // the card's short line, 'story · how he works' (the board's words)
  returns:     z.string().min(1).max(40),    // what it returns, the MCP tab's row: 'story, principles, contact' (D-052)
  status:      z.enum(['built', 'later']),   // 'later': no implementation yet; the card is disabled (D-029)
  mcp:         z.enum(['exposed', 'later', 'never']),
  query:       QueryIdSchema.nullable(),     // the featured query its card plays (spec 03 §4, v18's data-run); null plays nothing (D-047)
})

ContextCardSchema = z.strictObject({
  id:      ContextCardIdSchema,
  title:   z.string().min(1).max(32),        // 'This question'
  caption: z.string().min(1).max(60),        // the idle line, '≤ 300 chars · no history'
  shows:   z.enum(['none', 'prompt-chars', 'tool-count', 'step']),  // which event field replaces the caption during a run
})

FeaturedQuerySchema = z.strictObject({
  id:        QueryIdSchema,
  chip:      z.string().min(1).max(48),      // the suggestion chip's label
  prompt:    z.string().min(1).max(300),     // for an MCP query, the line shown as the request, 'tools/call get_skills'
  source:    z.enum(['web', 'mcp']),
  mcp:       z.strictObject({                // present exactly when source is 'mcp': the one call the recorder makes
    tool:  ToolNameSchema,
    input: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.array(z.string())])),
  }).optional(),
  followUps: z.array(QueryIdSchema).max(3),  // the "next" chips after this run's answer
})

CommandSchema = z.strictObject({
  name:        z.string().regex(/^[a-z]{2,16}$/),   // typed after '/'
  description: z.string().min(1).max(60),
  action: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('replay'), queryId: QueryIdSchema }),
    z.strictObject({ kind: z.literal('tab'), tab: z.enum(['answer', 'trace', 'mcp', 'colophon']), anchor: IdSchema.nullable() }),
    z.strictObject({ kind: z.literal('boot') }),
    z.strictObject({ kind: z.literal('help') }),
  ]),
})
```

UiSchema = z.strictObject({                // every word the page shows that is not content (rule 15, spec 02 §1)
  top:      { replayTitle, sourceLabel, badge, badgeTitle, versionTitle, untagged, resume },  // resume: the top bar's link to /resume (W-3, D-070)
  boot:     { skipKey, skipTap, identity, content, items, sample, tools, gate, checks, mcp, exposed, model, limits, chars, steps, tokens, release },  // spec 02 §12's labels and units (U-11, D-048)
  context:  { label, title, note },          // the region's accessible name and the column heading
  ask:      { region, label, placeholder, submit, chips: QueryId[1..5], noScript, noScriptLink, liveOff,  // liveOff: the hint under a question while live mode is off, and on a live-off answer (spec 03 §3.2, D-047)
              live: { busy, resting, rateLimited, rateLimitedLater, refused, unreachable, unreadable, dropped } },  // live mode's notices (spec 03 §3.2, Y-2, D-077); rateLimited holds {minutes} once, dropped {count} once
  agent:    { label, name, idle, loop: [{ step: LoopStep, name, caption }] × 4 },
  timeline: { title, idle, empty },
  tools:    { label, title, note },
  tickets:  { question, answer, call, result },  // the tickets' words (spec 02 §11.2): the question and answer labels, the CALL and RESULT tags (U-10, D-055)
  drawer:   { label, tabsLabel, tabs: [{ tab: DrawerTab, label }] × 4, status, toggle },
  welcome:  { kicker, title, line, cards: [{ kicker, title, text }] ≤ 3, startLabel, start: QueryId[≤ 3] },
  answer:   { kicker, composing, refused, error, sources, next, sample, proof, present },
  trace:    { empty, views: { label, events, json }, totals, dropped },  // spec 03 §7.1 (U-8, D-051)
  live:     { approval },                    // the live region's approval sentence, spec 03 §7.2 (U-8, D-051)
  contact:  { kicker, draft, sent, title, fields: { name, email, message }, errors: { name, email, message },
              approve, deny, again, sending, notSent, denied, mock, noReason },  // the draft card, spec 03 §8 (U-13, D-057)
  mcp:      { kicker, title, line, tag, exposure: { exposed, later, never }, copy, copied, noOrigin, notServed, replay, request, response, method },  // spec 03 §5.4 (D-052)
  colophon: { kicker, title, line, sourceLabel, versionLabel, versionNote,
              stack: [{ label, package: StackPackage | null, text }] ≤ 8,   // text holds `{major}` exactly when package is set
              rulesTitle, rules: [{ rule: 1..99, text }] 1..12, signature },  // spec 03 §5.5 (D-052)
  resume:   { title, back, links, about, principles, now, availability, roles, projects, skills, lab,
              columns: { area, skill, level }, proof, present, sample },  // /resume's words, spec 05 §3 (W-3, D-070)
})                                          // every leaf a trimmed string with a length cap; src/lib/schema/config.ts is exact

There is no graph, no layout and no node list (D-027). The order of `tools`, `contextCards` and `featuredQueries` is the order on screen.

The config ships, at B-4: the six tools with `get_lab` as `status: 'later', mcp: 'later'` and `draft_contact` as `mcp: 'never'`; the seven context cards in the v18 order (who, profile, question, rules, tools, format, limits), with `question` showing `prompt-chars`, `tools` showing `tool-count` and `limits` showing `step`; each built tool's card query (`get_about` → `about`, `get_skills` → `skills`, `get_projects` → `projects`, `get_roles` → `roles`, `draft_contact` → `contact`; `get_lab` none, D-047); the five commands of D-031 (`whoami` → replay of the about query, `stack` → the Colophon tab, `rules` → the Colophon tab at its rules anchor, `replay` → boot, `help` → help); the gate lists proposed in spec 04 §7.3; and the featured queries of section 3.

**`livePrompts` is content, not an environment variable**: switching it travels with a pull request and a review (spec 06 §8). The ask box reads it; `LIVE_AGENT` (spec 06 §1) is the server's switch, and both must be on for a visitor's free question to run.

Cross-field checks, as `.superRefine` on `AgentConfigSchema`:

1. `tools` names every `ToolName` exactly once.
2. `draft_contact` has `mcp: 'never'` (D-029: MCP never exposes it). A tool with `status: 'later'` has `mcp: 'later'`, so a tool with no implementation cannot be served.
3. `contextCards` names every `ContextCardId` exactly once.
4. `featuredQueries` ids are unique; `mcp` is present exactly when `source` is `'mcp'`; an MCP query's tool is `built` and `exposed`; every `followUps` id names another featured query.
5. `commands` names are unique, and a `replay` command's `queryId` names a featured query.
   5b. A tool's `query` names a featured query, and a `later` tool's is `null` (D-047).
6. `model.maxPromptChars` ≤ 300 and `model.maxSteps` ≤ 4 (D-007). The schema caps are the contract's; the config may lower them, never raise them. This one is a `.max()` on each field rather than a `.superRefine`; it fails the same way.
7. Every gate phrase and keyword is lower case, trimmed and unique within its list, and every topic keyword is one word that equals its own normalised form (`words(normalise(k))` is `[k]`, spec 04 §7.1; correctness 7 of batch b-20's review).
8. `gate.checks`, `ui.agent.loop` and `ui.drawer.tabs` each name every check, loop step and tab exactly once, and every id in `ui.ask.chips` and `ui.welcome.start` names a featured query (U-2).
9. The Colophon's `stack` gives each row its own `label` (the page keys the row by it), names each package at most once, a row's `text` holds `{major}` exactly when it names a package, and `rules` gives each rule number once (U-12, D-052). `StackPackage` is the enum of `src/lib/stack-packages.mjs` (`next`, `ai`, `mcp-handler`, `zod`, `zustand`), the packages whose installed major the build writes into the version module (spec 00 §3).

An MCP query's `input` is re-parsed by that tool's input schema when the registry is built (section 2), so a query that the tool would refuse fails the build rather than the recording.

### 1.4 Content kinds

Five kinds (D-029), one module per item under `content/about.ts`, `content/skills/`, `content/projects/`, `content/roles/` and `content/lab/`. Each module default-exports one object with a `kind` discriminator, so one union parses the whole directory.

```
AboutSchema = z.strictObject({
  kind:       z.literal('about'),
  id:         z.literal('about'),
  story:      z.string().min(1).max(600),
  principles: z.array(z.strictObject({
    id:   IdSchema.regex(/^principle-/),
    text: z.string().min(1).max(140),
  })).min(1).max(5),
  now:        z.string().min(1).max(140),    // what he is working on this month
  contact:    z.strictObject({
    id:           z.literal('contact'),
    email:        z.email().max(160).nullable(),  // null: the contact card shows no address, only the form
    availability: z.string().min(1).max(160),
  }),
  sample:     SampleSchema,
})

SkillSchema = z.strictObject({
  kind:   z.literal('skill'),
  id:     IdSchema.regex(/^skill-/),
  area:   z.string().min(1).max(40),         // 'Architecture'
  items:  z.array(z.strictObject({
    name:  z.string().min(1).max(40),
    level: z.enum(['expert', 'strong', 'working', 'learning']),
  })).min(1).max(8),
  proof:  z.array(IdSchema.regex(/^project-/)).max(4),
  sample: SampleSchema,
})

ProjectSchema = z.strictObject({
  kind:    z.literal('project'),
  id:      IdSchema.regex(/^project-/),
  title:   z.string().min(1).max(60),
  where:   z.string().min(1).max(80),        // industry and scale, anonymised: 'European retailer · e-commerce'
  client:  z.string().min(1).max(60).nullable(),  // null unless the owner marked it publishable
  role:    z.string().min(1).max(60),
  year:    z.string().regex(/^\d{4}$/),
  summary: z.string().min(1).max(280),
  detail:  z.string().min(1).max(400),
  figures: z.array(z.strictObject({
    value: z.string().min(1).max(12),        // a string: no number is shown unless the content states it
    label: z.string().min(1).max(40),
  })).max(3),
  tags:    z.array(z.string().min(1).max(24)).max(8),
  sample:  SampleSchema,
})

RoleSchema = z.strictObject({
  kind:   z.literal('role'),
  id:     IdSchema.regex(/^role-/),
  title:  z.string().min(1).max(60),
  period: z.strictObject({ from: z.string().regex(/^\d{4}$/), to: z.string().regex(/^\d{4}$/).nullable() }),
  scope:  z.string().min(1).max(80),         // 'e-commerce, teams of 4–8'
  proof:  z.array(IdSchema.regex(/^project-/)).max(4),
  sample: SampleSchema,
})

LabSchema = z.strictObject({
  kind:    z.literal('lab'),
  id:      IdSchema.regex(/^lab-/),
  title:   z.string().min(1).max(60),
  summary: z.string().min(1).max(280),
  status:  z.enum(['idea', 'building', 'shipped']),
  href:    z.url().nullable(),
  sample:  SampleSchema,
})

ContentItemSchema = z.discriminatedUnion('kind', [AboutSchema, SkillSchema, ProjectSchema, RoleSchema, LabSchema])
```

Notes on the shapes:

- **About is one item with nested ids.** The principles and the contact block have ids of their own because the answer cards cite them separately (`principles` and `contact`, section 1.7), and the grounding check reads ids (D-019). The registry indexes them with the top-level ids (section 2).
- **The contact links are not content.** GitHub and LinkedIn are `config.links`; the about item holds only the e-mail address and the availability line. `get_about` combines them (section 1.9).
- **A skill's level and a project's figures are the content's words.** The v18 prototype's `skillMatch` card ("6 of 7 the role asks for", a gap no content records) has no schema here and cannot be built (v18 notes, rule 3).
- **A role's period is two years**, not "3 yrs": the card prints the years as written (spec 02 owns the format), so nothing on screen is computed from a date.
- **Lab** exists as a kind at launch with no items; `get_lab` is `later` (D-029).

### 1.5 `AgentEvent` — the union v2

One discriminated union on `type`, matching ARCHITECTURE §4. Every variant carries the base:

```
EventBase = { seq: z.number().int().nonnegative(), atMs: z.number().int().nonnegative() }
```

`seq` is the event's position in the run, `atMs` its offset in milliseconds from `run-start`, measured when the event was produced. Both are recorded and never computed at play time, so the timeline's axis is measured run time even when a replay is paced (D-028, rule 3).

| `type` | Fields beyond the base |
|---|---|
| `run-start` | `runId: z.string().min(1).max(64)`, `mode: z.enum(['replay','live'])`, `source: z.enum(['web','mcp'])`, `prompt: z.string().max(300)` — may be empty or whitespace only, because the gate's `length` check, not the schema, refuses such a prompt and the run that refused it must be able to say what it was given (spec 04 §7.2), `queryId: QueryIdSchema.nullable()` |
| `gate-result` | `verdict: z.enum(['pass','refuse'])`, `checks: z.array(GateCheckSchema).length(4)` |
| `context-ready` | `promptChars: z.number().int().min(0).max(300)`, `toolCount: z.number().int().min(0).max(6)` |
| `step-start` | `step: StepSchema` |
| `tool-call` | `callId: CallIdSchema`, `step: StepSchema.nullable()` — null on an MCP call, which has no model and so no step; a number there would claim a step that never ran, `tool: ToolNameSchema`, `input: z.unknown()` — the one `unknown` in the union, capped below |
| `tool-result` | `callId`, `tool: ToolNameSchema`, `summary: z.string().min(1).max(160)`, `durationMs: z.number().int().nonnegative()`, `itemCount: z.number().int().nonnegative()`, `sourceIds: z.array(IdSchema).max(50)` |
| `tool-error` | `callId`, `tool: ToolNameSchema`, `message: z.string().min(1).max(300)`, `durationMs: z.number().int().nonnegative()` |
| `step-finish` | `step: StepSchema`, `finishReason: FinishReasonSchema`, `usage: StepUsageSchema` |
| `approval-request` | `callId`, `tool: z.literal('draft_contact')`, `draft: ContactDraftSchema` |
| `approval-response` | `callId`, `approved: z.boolean()` |
| `text-delta` | `text: z.string().min(1).max(1000)` |
| `block` | `block: AnswerCardSchema` |
| `eval-result` | `checks: z.array(EvalCheckSchema).length(4)`, `verdict: VerdictSchema` |
| `run-finish` | `usage: RunUsageSchema`, `totalMs: z.number().int().nonnegative()` |
| `run-error` | `message: z.string().min(1).max(300)`, `runId: z.string().min(1).max(64).optional()` — set only on a failure that is a run of its own, the loader's when a query's trace cannot be loaded (D-049, spec 03 §2); a run's source never sets it, and `TraceSchema` refuses it |

```
GateCheckSchema = z.strictObject({
  name:   z.enum(['length', 'injection', 'on-topic', 'personal-data']),   // D-030
  pass:   z.boolean(),
  detail: z.string().min(1).max(160),        // what it compared; never echoes personal data (spec 04 §7)
})

EvalCheckSchema = z.strictObject({
  name:   z.enum(['schema', 'grounding', 'tool-use', 'completion']),      // D-019
  pass:   z.boolean(),
  detail: z.string().min(1).max(300),
})

StepUsageSchema = z.strictObject({
  inputTokens:       TokenCountSchema,
  outputTokens:      TokenCountSchema,
  cachedInputTokens: TokenCountSchema,      // cache reads in this step's input; the context cards' only cache signal
})

RunUsageSchema = z.strictObject({
  inputTokens:  TokenCountSchema,
  outputTokens: TokenCountSchema,
  steps:        z.number().int().min(0).max(4),
  finishReason: FinishReasonSchema.nullable(),   // null when no model step ran: a refused gate, an MCP call
})

AgentEventSchema = z.discriminatedUnion('type', [ ...the fifteen above... ])
```

Refinements on the variants: a `gate-result` and an `eval-result` name each of their four checks exactly once; a `gate-result`'s verdict is `refuse` exactly when a check fails; an `eval-result`'s verdict is `ungrounded` when `tool-use` fails, otherwise `failed` when any check fails, otherwise `verified` (spec 04 §6).

**Which fields are nullable, and why.** Each `null` means "nothing measured this", and the interface shows an empty cell for it, never a zero (rule 3).

| Field | Null when | Why not required |
|---|---|---|
| `run-start.queryId` | a visitor's own question (live mode, milestone Y) | only featured queries have ids |
| `step-finish.usage.cachedInputTokens` | the provider reported no cache figure for that step | it is read from the `finish-step` part's `usage.inputTokenDetails.cacheReadTokens`, which AI SDK 7 documents as "number of cached input tokens read", typed `number \| undefined` (Context7, `ai@7.0.0`, 2026-12-01). It lives on the step, not on `context-ready`, because the figure only exists once a step has finished. The context card shows it only when it is a number; never "cache hit" without one (the v18 prototype's invented value) |
| `tool-call.step` | an MCP call | an MCP run has no model and no steps (D-030); a step number there would claim one |
| `StepUsage` and `RunUsage` token counts | the provider omitted a count, a refused gate, an MCP call | AI SDK 7 types `inputTokens` and `outputTokens` as `number \| undefined`; a missing count must not take the whole event with it. The adapter maps `undefined` to `null` |
| `run-finish.usage.finishReason` | a refused gate or an MCP call | no model step ran, so there is no model finish reason; the events before it say why the run ended |

**The `z.unknown()` carve-out, and its cap.** `tool-call.input` is the only `unknown` in the union. The trace must keep what the model actually sent, including a malformed value, and nothing reads it without parsing it through the tool's own input schema first, so rule 1 is satisfied at that parse and rule 13 names this field as its one exception. It is capped, as the named schema `ToolCallInputSchema` (the name rule 13's script knows): the value must serialise with `JSON.stringify` to at most 4,096 characters. A value that does not serialise — `undefined`, which also means a missing `input`, or a cycle — fails rather than throwing, because `JSON.stringify(undefined)` returns `undefined` and a bare `.length` on it throws inside the refinement (found by B-3). The largest valid input, a `draft_contact` message of 1,200 characters, stays far inside it. A larger input is echoed as `null`, which no tool's input can be, and the trace view prints "input omitted: over 4,096 characters" for it (spec 04 §3.5). This cap and the 1,000-character cap on `text-delta` close a finding of the old runtime review (spec 04 §11, finding L2).

**Who emits what.** Every event up to and including `run-finish` or `run-error` comes from the run's source: the live handler and adapter on the server, the recorder for an MCP recording, or the replay player. Three events are emitted by the **browser**, only for a `draft_contact` call and only after `run-finish` (D-018): `approval-response`, then, after an approval, `tool-result` or `tool-error` for that call with the duration the browser measured for its request to `/api/contact`. A denial emits `approval-response` alone.

**Order.** The reducer counts and drops events that break this order (spec 02); the trace schema rejects them (section 1.6):

- `run-start` is first. `run-finish` or `run-error` is the source's last event; nothing from the source follows it.
- A `web` run: `gate-result` once, next after `run-start`. A refused gate is followed only by `run-finish` with `steps: 0`. A passed gate is followed by `context-ready` once, then steps.
- Steps start at 1 and count up by one; each `step-start` is closed by its `step-finish` before the next opens. A `tool-call`'s `step` is the open step. `eval-result` comes after the last `step-finish` and immediately before `run-finish`.
- An `mcp` run is exactly `run-start`, `tool-call` (`step: null`), `tool-result` or `tool-error`, `run-finish` (`steps: 0`, token counts and finish reason null).
- A `tool-result`, `tool-error` or `approval-request` names a `callId` from an earlier `tool-call`, with the same `tool`. `block` events follow the result they were built from.

### 1.6 Traces

A trace is one recorded run, stored as `traces/<queryId>.json`: formatted JSON, two-space indent, trailing newline, so a re-recording is a readable diff (D-005).

```
TraceSchema = z.strictObject({
  queryId:    QueryIdSchema,
  recordedAt: z.iso.date(),
  model:      z.string().min(1).nullable(),  // the config's model id; null for an MCP recording, where no model ran
  prompt:     z.string().max(300),           // as run-start's: a fixture of a refused-length run holds a whitespace-only prompt
  sample:     SampleSchema.optional(),       // true: written by hand, not recorded
  events:     z.array(AgentEventSchema).min(3),
})
```

`.superRefine`, everything section 1.5's order says, plus: `model` is null exactly when `run-start.source` is `'mcp'`; a web run that passed its gate ends `eval-result`, `run-finish`, and that `run-finish`'s `usage.steps` is the number of `step-finish` events (spec 04 §3.2); a refused gate's and an MCP run's `run-finish` has `steps: 0` and null token counts and finish reason; a call has at most one `tool-result`, `tool-error` or `approval-request`, so a `draft_contact` call with an `approval-request` has no recorded result (the result is the human's, D-018); a `block` follows its result, read from the card id's `<callId>-` prefix (for a `draft` card, its `callId` has an `approval-request`); `events[0]` is a `run-start` whose `mode` is `'replay'`, whose `prompt` equals the envelope's and whose `queryId` equals the envelope's; `seq` is 0, 1, 2, … with no gap; `atMs` never decreases; the last event is `run-finish` or `run-error`, and that `run-error` carries no `runId` (D-049); no `approval-response` appears, because the events a human adds after `run-finish` are never recorded (D-018).

**The badge.** `REPLAY · recorded <recordedAt>` is built from the envelope (rule 3). A trace with `sample: true` was written by hand and says `REPLAY · sample run` instead, because a date on a hand-written run would claim it happened. `pnpm trace:record` (spec 04 §9) never writes `sample`; hand-written traces live in `tests/fixtures/` and never ship (D-005). Since S-6, `traces/` holds only recordings (D-074), and `tests/unit/traces.test.ts` fails on a file with `sample` set.

**Registry-aware checks**, which `TraceSchema` cannot make because `src/lib/schema/` must not import the config: the trace's `queryId` names a featured query, its `prompt` is that query's prompt and its `run-start.source` is that query's source (D-074), so a trace recorded before the config changed the query is reported until it is re-recorded; every tool in it is configured with `status: 'built'`, because a tool with no implementation cannot have been called; every id in a `sourceIds`, a `tool-result`'s or a `block` card's, names an entry in the current registry (`byId`). The last one catches a trace gone stale after a content change. They are `traceProblems(trace, registry)` in `src/lib/content/traces.ts` (section 2), which returns one line per problem, and they run in `tests/unit/traces.test.ts` (so CI's `test` job runs them on every push, D-005), which also checks that each file is named `<queryId>.json`, and in `pnpm check:content` (section 5).

### 1.7 Answer cards

One discriminated union on `card`. Each kind is derived from one of the v18 prototype's card builders, keeps only what a tool returns, and carries where it came from (rule 14):

```
CardBase = {
  id:        z.string().min(1).max(72),      // unique within a run: '<callId>-<n>'; a call id is up to 64
  sourceIds: z.array(IdSchema).min(1).max(50).readonly(),   // the content ids the card shows (D-003, rule 14)
  sample:    z.boolean(),                    // true when any source item is a sample (D-016)
}
```

| `card` | Fields | Built from | v18 origin |
|---|---|---|---|
| `story` | `story` | `get_about` with `story` | the about answer's line, which the prototype hard-coded as prose |
| `principles` | `principles: [{ id, text }]` (1–5) | `get_about` with `principles` | `principlesCard` |
| `now` | `now` | `get_about` with `now` | `nowCard` |
| `contact` | `email` (nullable), `availability`, `links: [{ label, href, kind }]` | `get_about` with `contact` | `contactCard` |
| `skill` | `area`, `items: [{ name, level }]`, `proof: [{ id, title, sample }]` | `get_skills`, one card per area | `skillCard` |
| `project` | `title`, `where`, `role`, `year`, `text`, `figures`, `tags` | `get_projects`, one card per project | `projectCard`; `text` is the detail when the call asked for it |
| `role` | `title`, `period`, `scope`, `proof: [{ id, title, sample }]` | `get_roles`, one card per role | `roleCard` |
| `lab` | `title`, `summary`, `status`, `href` | `get_lab`, one per item, once built | — |
| `draft` | `callId`, `draft: ContactDraftSchema` (visitor fields empty) | `draft_contact` | `draftCard`, without its pre-written message (spec 04 §5) |

`AnswerCardSchema = z.discriminatedUnion('card', [ the nine above ])`.

- `sourceIds` is the item's own id plus every id the card names: a `skill` card's `sourceIds` are the skill and its proof projects, because the tool returned their titles.
- `sourceIds` names at least the card's own item, so a content card can never cite nothing. The `principles`, `skill` and `role` cards check by `.superRefine` that every id they name (a principle's or a proof's) is in their `sourceIds`.
- A proof row carries its project's own `sample` flag, because the card shows that project's title. The `skill` and `role` cards check by `.superRefine` that a card citing a sample project has `sample: true`, whatever its own row says.
- `draft` always has empty `sourceIds` and `sample: false`, enforced by the schema (`.length(0)` and `z.literal(false)`): a visitor's draft is not a content item.
- **The `draft` card has no state field.** Whether it is awaiting a human, sent, denied or failed is derived from `approval-response`, `tool-result` and `tool-error` (section 1.2), not stored on the card (rule 2).
- **Not here:** `skillMatch`. It showed a match count and a gap that no content records, and a tool cannot return them (v18 notes, rule 3).

### 1.8 Request and response bodies

```
AgentRequestSchema = z.strictObject({ prompt: z.string().max(300) })   // the whole body of POST /api/agent (D-018); emptiness is the gate's to decide

AgentRefusalSchema = z.strictObject({                                         // a non-stream answer from /api/agent
  error:   z.enum(['live-off', 'bad-json', 'bad-request', 'resting', 'rate-limited']),
  field:   z.string().max(40).optional(),
  message: z.string().min(1).max(200),
})

ContactDraftSchema = z.strictObject({        // the draft as proposed: what draft_contact returns and approval-request carries
  intent:  DraftIntentSchema,
  name:    z.string().max(80),               // the visitor fields may all be empty, and are on every draft the tool makes:
  email:   z.string().max(160),              //   not validated as an address here, because nobody has typed one yet
  message: z.string().max(1200),             //   the message is the visitor's (spec 04 §5)
})

ContactRequestSchema = z.strictObject({      // the form as the human sent it: the whole body of POST /api/contact, validated strictly
  name:    z.string().regex(/^[^\p{Cc}\p{Cf}]*$/u).trim().min(1).max(80),  // one line: no control or format character (security L2, batch b-20)
  email:   z.email().max(160),
  message: z.string().regex(/^\P{Cf}*$/u).trim().min(10).max(1200),      // line breaks kept; no format character
  intent:  DraftIntentSchema.nullable(),
})

ContactResponseSchema = z.strictObject({
  state:   z.enum(['sent', 'mocked', 'refused']),
  message: z.string().min(1).max(200),
})
```

**Two schemas for one message, on purpose.** `ContactDraftSchema` is the draft as proposed, on the replay path and the live path alike: its visitor fields — name, address, message — may be empty, and `draft_contact` always leaves name and address empty, because the model cannot know the visitor's identity and the gate refuses a prompt that holds an address (D-030). `ContactRequestSchema` is what `/api/contact` accepts: every visitor field required and capped, the address a real address. The form starts from the first and must satisfy the second before `APPROVE` is enabled (spec 03).

**The recipient is in neither.** It is server configuration only (D-006, rule 5), and a strict schema rejects a body that carries a `to` field.

The browser parses every response it reads with these schemas, and each NDJSON line of the agent stream with `AgentEventSchema` (spec 04 §3.6).

### 1.9 Tool inputs and outputs

In `src/lib/schema/tool.ts`, one `…InputSchema` and one `…OutputSchema` per tool, collected in `toolSchemas` keyed by `ToolName`. Every read tool's output carries `itemCount`, checked by `.superRefine` against what came back, and every row a tool returns carries `sample` so the pure card builder can set the card's own flag (section 4). So does every proof row: `get_skills` and `get_roles` copy each cited project's `sample` into its `{ id, title, sample }`, since a skill or role that is not a sample may still cite a project that is. `draft_contact` returns a draft and no count.

```
get_about
  input  { fields: z.array(z.enum(['story', 'principles', 'now', 'contact'])).min(1).max(4).optional() }   // absent: all four
  output { id: 'about' | null,                                   // 'about' exactly when story, principles or now came back
           story: string | null, principles: [{ id, text }] | null, now: string | null,
           contact: { id: 'contact', email: string | null, availability, links: [{ label, href, kind }] } | null,
           sample, itemCount }                                    // null: not asked for

get_skills
  input  { area: z.string().min(1).max(40).optional() }          // case-insensitive exact match on the area
  output { skills: [{ id, area, items, proof: [{ id, title, sample }], sample }], itemCount }

get_projects
  input  { id: IdSchema.regex(/^project-/).optional(), role: z.string().min(2).max(40).optional(), detail: z.boolean().default(false) }
  output { projects: [{ id, title, where, role, year, text, figures, tags, sample }], itemCount }

get_roles
  input  { role: z.string().min(2).max(40).optional() }          // case-insensitive substring of the title
  output { roles: [{ id, title, period, scope, proof: [{ id, title, sample }], sample }], itemCount }

get_lab                                                           // declared; no implementation while 'later' (D-029)
  input  {}
  output { items: [{ id, title, summary, status, href, sample }], itemCount }

draft_contact
  input  { intent: DraftIntentSchema, message: z.string().min(1).max(1200).optional() }
  output { draft: ContactDraftSchema }                            // never sends (D-018)
```

`get_about` shows every id `resultFacts` reports for it (D-075): the about item's `id` beside its sections, `contact` on the contact block, each principle's own; so the model can cite what the grounding check counts (spec 04 §6, #248). A `.superRefine` refuses an `id` that does not match the sections returned. There is no `for` filter on `get_skills`: matching skills to a role the content never mentions is what the prototype's `skillMatch` invented. `itemCount` for `get_about` is the number of sections returned; for the others, the number of rows.

## 2. B-4 · Config and content registry

`src/lib/content/registry.ts`. One import gives everything, already validated:

```
export const registry: {
  config:        AgentConfig
  about:         About
  skills:        readonly Skill[]
  projects:      readonly Project[]
  roles:         readonly Role[]
  lab:           readonly Lab[]
  items:         readonly ContentItem[]              // stable order, below
  byId:          (id: string) => ContentEntry | undefined   // top-level items, principles and the contact block
  tools:         readonly ToolConfig[]               // config order
  modelTools:    readonly ToolName[]                 // status 'built': what the live model is given (spec 04 §4)
  mcpTools:      readonly ToolName[]                 // built, exposed, and features.mcp on (spec 05 §1)
  featured:      readonly FeaturedQuery[]
  commands:      readonly Command[]
  topicKeywords: readonly string[]                   // the gate's list: config plus derived (spec 04 §7.3)
  hasSamples:    boolean
}
```

- **Files**, as in the archived registry (`archive/batch-m1`): `load.ts` (`parseOrThrow`, `parseContentEntries`, both pure; a loaded file is a `ContentFile`, `{ path, item }`), `modules.ts` (the glob, and nothing else), `build.ts` (`buildRegistry`, pure over a config and a list of `ContentFile`s), `traces.ts` (`traceProblems`, section 1.6's registry-aware checks, pure) and `registry.ts`, which puts them together and re-exports `buildRegistry`. `buildRegistry` and `traceProblems` have their own files because `scripts/check-content.mjs` runs them under plain Node, which has no `import.meta.glob`.
- **`ContentEntry`** is what `byId` returns: `{ kind: 'item', id, item }` for a top-level item, `{ kind: 'principle', id, principle, about }` for a principle and `{ kind: 'contact', id, contact, about }` for the contact block, so a nested id still leads to the item that holds it and its `sample` flag. It is an in-memory type of the registry, not a boundary shape, so it has no schema.
- **Loading.** `import.meta.glob('/content/**/*.ts', { eager: true })`; the loader reads each module's `default`, parses it with `ContentItemSchema` and throws on the first failure with the file path and `z.prettifyError` output. The registry is a module-level constant, and the root layout reads its metadata (title and description) from it, so every route imports it and a bad file fails `pnpm build` (rule 20). The glob's `{ import: 'default' }` option returns `undefined` for every key under Turbopack 16.4.6: found by the archived loader and re-checked by B-4 on 2026-12-01 with `pnpm build`, which failed on `/content/about.ts` with "expected object, received undefined". That is why the namespace is globbed.
- **Cross-references**, each a load error naming the file, never a silent empty list: ids are unique across every kind, the principles and the contact block included; there is exactly one about item; every `proof` id names a project; every featured MCP query's `input` parses against its tool's input schema.
- **Order.** `items` is sorted by kind (about, skill, project, role, lab), then projects by `year` descending, roles by `period.from` descending, then by `id`. The order is stable so `/llms.txt`, `/resume` and the Markdown view are byte-identical across builds (spec 05).
- **Topic keywords** are `config.gate.topicKeywords` plus words derived from the content: each skill's area and item names, each project's title and tags, each role's title, normalised as the gate normalises a question (NFKC, invisible characters dropped, lower case; spec 04 §7.1) and split on anything that is not a letter or digit, keeping words of three characters or more that are not function words. The function words, which carry no topic and would let an off-topic question through, are dropped: and, the, for, with, use, using, from, into, onto, via, per, are, was, has, had, its, our, your, you, all, any, not, but, how, what, who, why, when, where, can, out, off, one, new (`STOP_WORDS` in `src/lib/content/build.ts`). A content edit therefore widens the on-topic check without a config change, and the owner reviews only the hand-written base list (spec 04 §7.3).
- **`hasSamples`** is true when `config.identity.sample` is true or any item is a sample, so one flag answers "is anything here a sample" for the release gate and the `SAMPLE` tag.

URIs (`agent://`, `eval://`) appear only in `agent.config.ts` and the registry (rule 15). Code uses tool names and content ids.

## 3. B-4 · Sample content

Every item `sample: true` (D-016), reworded from the v18 prototype's placeholder profile, with the ids renamed to section 1.1's prefixes:

| Kind | Items |
|---|---|
| about | one: story, three principles (`principle-contract`, `principle-small`, `principle-sources`), now, contact with `hello@example.com` and the availability line |
| skill | five areas: `skill-architecture`, `skill-backend`, `skill-frontend`, `skill-ai-systems`, `skill-platform`, each with proof projects |
| project | three: `project-checkout`, `project-migration`, `project-harness` |
| role | four: `role-solutions-architect`, `role-tech-lead`, `role-full-stack`, `role-ai-engineer` |
| lab | none: `get_lab` is `later` |

The featured queries the config ships with, each recorded by S-6: `fit` ("Is he a fit for a tech lead role?"), `projects`, `skills`, `about`, `roles`, `contact` ("How do I contact him?") and one MCP query, `mcp-skills` (`get_skills` with `{ area: 'AI systems' }`). The chips show them in that order (spec 02 decides how many fit at each width).

- Project figures such as `10×` are content strings and are shown only because the content states them; they are `SAMPLE` like the rest.
- Every surface that shows an item shows the `SAMPLE` tag: `/`, `/resume`, `/api/markdown`, `/llms.txt` and the MCP tool output (D-016).
- Whether the samples may draw on the owner's `M2 Next.js` decisions is still open (ARCHITECTURE §14, question 1).

Edge cases: an item with `sample: false` among samples is allowed and shows no tag; the release gate counts only the true ones. A card built from a mix sets `sample: true`.

## 4. B-5 · Tools and the answer-card registry

The read tools are pure functions over the registry: no model, no network, no clock. Spec 04 §4 wires them into the live endpoint and spec 05 §1 into MCP.

- `src/lib/agent/tools.ts` exports `getAbout`, `getSkills`, `getProjects`, `getRoles` and `draftContact`, each `(input: ToolInput<K>) => Promise<ToolOutput<K>>`. The output is parsed with its schema before it is returned, so no tool leaks an unvalidated shape (rule 1). `get_lab` has a schema and no function until it is built (D-029); the snake_case name is what the SDK and MCP see, the camelCase function is the code's.
- `src/lib/agent/results.ts` exports `resultFacts(tool: ToolName, output: unknown) → { summary, itemCount, sourceIds } | null`, the one place a tool output becomes the fields of a `tool-result` event. The output is `unknown` because the adapter's stream part and the recorder's MCP response are where the type ends; `resultFacts` parses it with the tool's output schema and returns `null` when that fails, which the evaluator's `schema` check reports. The summary is a count of what came back, in words: `3 projects`, `1 area · 3 skills`, `story · 3 principles`, `draft · waits for you`. `sourceIds` are, per tool: for `get_about`, the output's `id` (`about` when the story, the principles or the now line came back), each principle's id, and the contact block's `id` (`contact`) when it came back, all read from the output that shows them (D-075); for `get_skills` and `get_roles`, each row's id and its proof projects' ids; for `get_projects` and `get_lab`, each row's id; for `draft_contact`, none, with `itemCount` 0, because a draft is not a content item. Ported from `archive/a-agent-runtime`.
- `src/lib/agent/cards.ts` exports `cardsFor`:

```
export interface CardContext { readonly callId: string }

export function cardsFor<K extends ToolName>(tool: K, output: ToolOutput<K>, context: CardContext): readonly AnswerCard[]
```

The card's `id` is `<callId>-<n>`, unique within a run because call ids are. Rules the builders keep:

- A builder is pure: it reads only its arguments, never the registry, so a card cannot contain anything the tool did not return (D-003).
- `sourceIds` are exactly ids that `resultFacts` reports for the same output, so a card can never cite what the `tool-result` event did not carry.
- An empty result produces no card. The evaluator's `tool-use` check still passes, and `grounding` does not require a citation when nothing came back (spec 04 §6).
- `sample` is true when any row the card shows has `sample: true`, proof rows included: a `skill` or `role` card is a sample when its row or any proof project it cites is one (`skill.sample || skill.proof.some((p) => p.sample)`).
- Adding a tool means adding a builder, or deciding in review that it has none. The builders are one map keyed by `ToolName`, so a missing one is a type error. `get_lab` has a builder and a `resultFacts` reader already, because its card kind and output schema exist; nothing calls them while the tool is `later` (D-029).
- The about cards cite: `story` and `now` the about item; `principles` the about item and each principle; `contact` the contact block.
- `cardsFor` does not parse the cards it builds: the evaluator re-parses them and reports a failure as its `schema` check rather than as a thrown run (spec 04 §6).

Behaviour and edge cases:

- `get_about` with no `fields` returns all four sections. `principles` returns every principle; there is no filter.
- `get_skills` with an unknown area returns no skills and `itemCount: 0`; it is not an error.
- `get_projects` with `id` returns that project or nothing; `role` is a case-insensitive substring of the project's role; both given, both apply. `detail: true` puts the detail in `text`, otherwise the summary.
- `get_roles` with no `role` returns every role.
- `draft_contact` **never sends** (D-018). It parses its input, returns `{ draft: { intent, name: '', email: '', message: visitorWords(message, question) } }` and touches nothing else: the message is kept only as the visitor's own words from the run's question, which the runtime passes (`draftContact(input, { question })`), and is empty otherwise (spec 04 §5, D-078). It has no recipient to set, and its input has no name or address field to fill. It is never exposed over MCP (spec 05 §1).

Unit tests (`tests/unit/tools.test.ts`, `tests/unit/cards.test.ts`): each tool with a valid input returns an output that parses and cards that parse against `AnswerCardSchema`; a skill or role row that is not a sample but cites a sample project builds a sample card; each input schema rejects an invalid input; every card's `sourceIds` is a subset of `resultFacts(…).sourceIds`; an empty result gives no card; `draftContact` returns a draft and imports nothing from `dispatch.ts`.

## 5. Release gate for sample content

`scripts/check-content.mjs`, run as `pnpm check:content`. Carried from the archived script with the new kinds.

1. Parse `agent.config.ts`, every `content/**/*.ts` and every file in `traces/`, and make the registry-aware trace checks of section 1.6 by calling `traceProblems`. Print the file path and `z.prettifyError` output on failure. A featured query with no file is not a failure here (the contact query has none, spec 03 §9.1); `traces/` holds S-6's recordings, and that every other featured query has one is checked by `tests/unit/traces.test.ts`.
2. Count items with `sample: true`, and `config.identity.sample`. Above zero, print each id and exit non-zero.
3. Check the cross-references by calling `buildRegistry` itself rather than restating them (rule 12).

`--allow-samples` runs steps 1 and 3 only. An unknown argument exits 2, so a mistyped flag cannot look like a pass. The script imports the TypeScript modules directly: Node 24 strips the types, and a `module.registerHooks` resolve hook maps the extensionless and `@/` specifiers to files, which is what lets it use the real schemas rather than a copy.

It runs at release (W-7, W-8), not on each push, because it is designed to fail until W-6 (D-016). It is in no composed script and no CI job; `tests/unit/content-gate.test.ts` asserts both that it fails today, naming every sample id, and that `package.json` keeps it out of `check`.

## 6. W-6 · Owner: real content

The owner replaces each sample in place: same `id` where the subject is the same, `sample: false`, real years, `client` only where publishable, `identity.sample: false`. Nothing else changes, because every surface reads the registry. A changed id or removed item makes the traces that cite it stale, which `tests/unit/traces.test.ts` reports; S-6's recorder re-records them (spec 04 §9). Done when `pnpm check:content` passes with no flag.

## 7. How this is verified

| Claim | How |
|---|---|
| Every schema accepts a valid value and rejects an invalid one | `tests/unit/schema.test.ts`, one pair per schema, each event variant and each card kind included. |
| The config's cross-field checks fire | the same suite: a missing tool, `draft_contact` exposed over MCP, a `later` tool exposed, a duplicate context card, an MCP query without `mcp`, an unknown follow-up, a replay command naming no query, `maxSteps: 5`, an upper-case gate phrase — each a failing case. |
| Ids carry their kind | the same suite: a skill with id `project-x` and a principle without the prefix both fail. |
| The gate and evaluator verdicts agree with their checks | the same suite: a `gate-result` with a failing check and verdict `pass`, and an `eval-result` with `tool-use` failing and verdict `failed`, are both rejected. |
| A missing count does not break an event | the same suite parses a `step-finish` and a `run-finish` with null counts, and a `run-finish` with a null finish reason. |
| An empty prompt reaches the gate; a draft may be empty, a contact request may not | the same suite: `AgentRequestSchema` and `run-start` accept `''` and `'   '`; `ContactDraftSchema` accepts empty name, address and message; `ContactRequestSchema` rejects each of them empty and rejects an invalid address. |
| The size caps hold | the same suite: a 1,001-character `text-delta` and a `tool-call` whose input serialises to 4,097 characters are rejected; `input: null` is accepted. |
| A trace that breaks the order is rejected | the same suite: a `seq` gap, a `tool-result` without its `tool-call`, an event after `run-finish`, a refused gate followed by `context-ready`, an MCP run with a `step-start`, an `approval-response` in a file. |
| A status outside its list does not compile | a `@ts-expect-error` case assigning `busy` to a context card and `later` to the run status. |
| A bad content file fails the build with its path and field | `tests/unit/registry.test.ts` loads a fixture directory with one broken item and asserts the message; B-4 confirms `pnpm build` fails for it. |
| Cross-references are enforced | `tests/unit/registry.test.ts`: a duplicate id (two files of one kind, and a principle repeated inside the about item; two kinds cannot collide, because each kind's schema checks its prefix), a proof naming no project, two about items and none, a featured MCP query whose input its tool refuses. |
| Each tool returns cards that validate and cite only what it returned | `tests/unit/tools.test.ts` and `tests/unit/cards.test.ts` (B-5's "done when"). |
| Every trace in `traces/` is valid and current | `tests/unit/traces.test.ts` in CI's `test` job, with the registry-aware checks; `pnpm check:content` at release. |
| The release gate fails today | `pnpm check:content` exits non-zero while any sample exists; `tests/unit/content-gate.test.ts` asserts it. |
| `SAMPLE` is visible wherever an item is shown | `tests/e2e/sample-tag.spec.ts` on `/`, `/resume` and `/api/markdown`; spec 05's tests cover `/llms.txt` and MCP. |
