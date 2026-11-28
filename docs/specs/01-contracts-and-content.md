# 01 — Contracts and content

Serves: **C-1** schemas, **C-2** config and content registry, **C-3** sample content, **C-4** tools and block registry (with spec 04), **C-5** launch gate, **P-7** owner's real content.
Relies on: **D-001** (one event union), **D-002** (memory reads are tool calls), **D-003** (blocks from tool results), **D-004** with **D-019** (the evaluator's four checks), **D-005** (recorded traces), **D-016** (flagged samples), **D-018** (contact is draft, then approve).

Everything in this spec lives in `src/lib/schema/` and `src/lib/content/`. Nothing else in the repository declares these shapes (spec 00, rule 12). Every object below is `z.strictObject` unless this spec says otherwise (rule 13). Library facts, read from the Zod 4 documentation on 2026-11-28: `z.discriminatedUnion` (including the nested form), `z.strictObject`, `z.literal`, `z.enum`, `z.iso.date()`, `z.infer`, `z.output`, `z.treeifyError`, `.readonly()`, and the **top-level** string formats `z.email()` and `z.url()` — in Zod 4 these are not `z.string().email()` and `z.string().url()`, which are the deprecated spelling.

## 1. C-1 · Schemas

Files: `src/lib/schema/{shared,config,content,event,block,tool}.ts`, plus `index.ts` re-exporting them. `shared.ts` holds section 1.1's primitives and section 1.1.1's statuses, which every other file imports; the trace envelope of section 1.5 lives in `event.ts` beside the union it wraps. Unit tests in `tests/unit/schema.test.ts` with a valid and an invalid case for every schema.

### 1.1 Shared pieces

```
IdSchema        = z.string().regex(/^[a-z][a-z0-9-]*$/)        // content ids, kebab-case
SlugSchema      = z.string().regex(/^[a-z][a-z0-9_]*$/)        // code and tool names, snake_case
UriSchema       = z.string().regex(/^(agent|memory|tool|eval):\/\/[a-z][a-z0-9-]*$/)
NodeKindSchema  = z.enum(['agent', 'memory', 'tool', 'evaluator'])
SampleSchema    = z.boolean()                                   // D-016, required on every content item
```

### 1.1.1 Statuses and phases

Defined here once. Spec 02's reducer uses them, specs 07 and 09 follow, and no other value is legal. A status that is not in a kind's list is a type error, not a styling gap.

```
MemoryStatusSchema    = z.enum(['idle', 'active', 'done', 'error'])
ToolStatusSchema      = z.enum(['idle', 'active', 'done', 'error', 'awaiting-approval', 'denied'])
EvaluatorStatusSchema = z.enum(['idle', 'verified', 'failed', 'ungrounded'])
AgentPhaseSchema      = z.enum(['IDLE', 'PLANNING', 'ROUTING', 'SYNTHESIZING',
                                'AWAITING_APPROVAL', 'VERIFIED', 'FAILED', 'ERROR'])
```

The agent node has a phase, not a status. The evaluator's three non-idle values are its verdict, which is why `verified` and `failed` are evaluator **statuses** here and also phase values on the agent — the same words on two different nodes, each with its own enum. Only the tool kind has `awaiting-approval` and `denied`, and in practice only the contact tool reaches them (D-018).

### 1.2 Config — `agent.config.ts`

```
AgentConfigSchema = z.strictObject({
  identity: z.strictObject({
    uri:       UriSchema,                 // 'agent://giorgi-shubitidze'
    name:      z.string().min(1),
    role:      z.string().min(1),         // 'Senior Solutions Architect'
    summary:   z.string().min(1).max(280),
    location:  z.string().min(1),
    sample:    SampleSchema,
  }),
  links: z.array(z.strictObject({
    label: z.string().min(1),
    href:  z.url(),
    kind:  z.enum(['github', 'linkedin', 'email', 'other']),
  })).min(1),
  model: z.strictObject({
    id:              z.string().min(1),   // e.g. 'claude-haiku-5-5'
    maxOutputTokens: z.number().int().positive(),
    maxSteps:        z.number().int().positive(),
    maxPromptChars:  z.number().int().positive(),
  }),
  graph: z.strictObject({
    nodes: z.array(GraphNodeSchema).min(1),
    edges: z.array(GraphEdgeSchema).min(1),
  }),
  featuredQueries: z.array(FeaturedQuerySchema).min(1),
  // The machine entrances of spec 05, one node each in the version 2 world (spec 02 §3), so the
  // list is here and the layout derives those nodes rather than naming them a second time.
  // `address` is not a graph URI and is not `UriSchema`: one of the three is a request header and
  // another a path, so the only thing they share is that a machine reads them.
  protocols: z.array(MachineProtocolSchema).min(1),   // { id, label, address, caption, snippet }
  features: z.strictObject({
    livePrompts:  z.boolean(),            // D-013: false until M6
    mcp:          z.boolean(),
    githubTool:   z.boolean(),
    idleHeartbeat: z.boolean(),
  }),
})

GraphNodeSchema = z.strictObject({
  uri:      UriSchema,
  slug:     SlugSchema,                   // the id used in code and in events
  kind:     NodeKindSchema,
  label:    z.string().min(1),            // shown on the node
  caption:  z.string().min(1),            // the second line; says what it is, not what it claims
  cluster:  IdSchema.optional(),          // memory nodes only: the read_memory cluster argument (D-002)
  tool:     SlugSchema.optional(),        // tool nodes only: the tool name that lights it up
  order:    z.number().int().nonnegative(), // position within its ring; layout.ts reads it (spec 02)
})

GraphEdgeSchema = z.strictObject({
  id:   SlugSchema,
  from: SlugSchema,                       // node slugs
  to:   SlugSchema,
})

FeaturedQuerySchema = z.strictObject({
  id:     IdSchema,
  chip:   z.string().min(1).max(48),      // the dock chip's label
  prompt: z.string().min(1).max(300),
  kind:   z.enum(['trace', 'contact']),   // 'contact' plays the scripted sequence, spec 03
})
```

Cross-field checks, as `.superRefine` on `AgentConfigSchema`:

1. Exactly one node of kind `agent` and exactly one of kind `evaluator`.
2. Node `slug` and `uri` are both unique across nodes.
3. Every memory node has `cluster`; no other node has it. Every tool node has `tool`; no other node has it. **`cluster` is unique across nodes, and so is `tool`** — `registry.nodeForTool('read_memory', { cluster })` looks a node up by cluster, so a duplicate would make that lookup non-deterministic and D-002's guarantee ("a memory node lighting up is real") rests on it.
4. Every edge's `from` and `to` name an existing node slug; no self-edges; edge ids unique.
5. Every `featuredQueries` entry with `kind: 'contact'` exists at most once.
6. `model.maxPromptChars` ≤ 300 and `model.maxSteps` ≤ 4 (D-007).
7. `protocols` ids are unique, because the world draws one node per id (spec 02 §3).

### 1.3 Content items

Three kinds, one file each under `content/adr/`, `content/case-study/`, `content/stack/`. Every item has `id`, `sample`, and a `kind` discriminator so one union can parse a directory.

```
AdrSchema = z.strictObject({
  kind:     z.literal('adr'),
  id:       IdSchema,
  title:    z.string().min(1),
  date:     z.iso.date(),
  status:   z.enum(['accepted', 'superseded', 'proposed']),
  supersedes: z.array(IdSchema).default([]),
  context:  z.string().min(1),
  naive:      AdrVariantSchema,           // the obvious answer
  enterprise: AdrVariantSchema,           // the answer that survives scale
  consequences: z.array(z.string().min(1)).min(1),
  clusterIds: z.array(IdSchema).min(1),   // which memory clusters return it
  tags:     z.array(z.string().min(1)).default([]),
  sample:   SampleSchema,
})

AdrVariantSchema = z.strictObject({
  label:    z.string().min(1),            // 'Naive' / 'Enterprise', from the content so it can be renamed
  summary:  z.string().min(1).max(400),
  bullets:  z.array(z.string().min(1)).min(1).max(6),
  cost:     z.string().min(1),            // what this choice costs, in words, not a number
})

CaseStudySchema = z.strictObject({
  kind:     z.literal('case-study'),
  id:       IdSchema,
  title:    z.string().min(1),
  period:   z.strictObject({ from: z.iso.date(), to: z.iso.date().nullable() }),
  role:     z.string().min(1),
  client:   z.string().min(1).nullable(),  // null unless the owner marked it publishable
  problem:  z.string().min(1),
  approach: z.array(z.string().min(1)).min(1),
  outcome:  z.array(z.strictObject({
    label: z.string().min(1),
    value: z.string().min(1),              // a string: no number is shown unless the content states it
  })).default([]),
  stackIds:   z.array(IdSchema).default([]),
  clusterIds: z.array(IdSchema).min(1),
  sample:   SampleSchema,
})

StackEntrySchema = z.strictObject({
  kind:     z.literal('stack'),
  id:       IdSchema,
  name:     z.string().min(1),
  category: z.enum(['framework', 'platform', 'commerce', 'data', 'ai', 'tooling', 'language']),
  depth:    z.enum(['production', 'working', 'familiar']),
  since:    z.string().regex(/^\d{4}$/),
  note:     z.string().min(1).max(200),
  clusterIds: z.array(IdSchema).min(1),
  sample:   SampleSchema,
})

ContentItemSchema = z.discriminatedUnion('kind', [AdrSchema, CaseStudySchema, StackEntrySchema])
```

`clusterIds` on every item is what makes `read_memory` real: a cluster's content is every item that names it (D-002).

### 1.4 `AgentEvent`

One discriminated union on `type`, matching `docs/ARCHITECTURE.md` section 4 exactly. Every variant carries the base fields, so the replay player can pace a trace and the trace view can show an index.

```
EventBase = { seq: z.number().int().nonnegative(), atMs: z.number().int().nonnegative() }
```

`seq` is the position in the run, `atMs` the offset in milliseconds from `run-start`. Both are recorded, never computed at play time.

| `type` | Fields beyond the base |
|---|---|
| `run-start` | `runId: z.string().min(1)`, `mode: z.enum(['replay','live'])`, `prompt: z.string().min(1).max(300)`, `queryId: IdSchema.nullable()` |
| `tool-call` | `callId: z.string().min(1)`, `nodeSlug: SlugSchema`, `tool: SlugSchema`, `input: z.unknown()` — the one `unknown` in the union; it is re-parsed by the tool's own input schema before use, and the trace view prints it as JSON |
| `tool-result` | `callId`, `nodeSlug`, `summary: z.string().min(1)`, `durationMs: z.number().int().nonnegative()`, `itemCount: z.number().int().nonnegative()`, `sourceIds: z.array(IdSchema)` |
| `tool-error` | `callId`, `nodeSlug`, `message: z.string().min(1)` |
| `approval-request` | `callId`, `nodeSlug`, `approvalId: z.string().min(1)`, `draft: ContactDraftSchema.optional()` — **optional**: on the live path it is the draft the `contact_dispatch` tool validated and returned, which the human may then edit; on the replay path the form starts empty, so the scripted event carries no draft rather than placeholder text (spec 03, section 5). A full draft is validated when the human approves, by `POST /api/contact` (D-018) |
| `approval-response` | `callId`, `approvalId`, `approved: z.boolean()` — emitted by the client, after `run-finish` |
| `synthesis-start` | — |
| `text-delta` | `text: z.string()` |
| `block` | `block: UiBlockSchema` |
| `eval-result` | `checks: z.array(EvalCheckSchema).length(4)`, `verdict: z.enum(['verified','failed','ungrounded'])` |
| `run-finish` | `usage: UsageSchema`, `totalMs: z.number().int().nonnegative()` |
| `run-error` | `message: z.string().min(1)` |

```
EvalCheckSchema = z.strictObject({
  name:   z.enum(['schema', 'grounding', 'tool-use', 'completion']),   // D-019
  pass:   z.boolean(),
  detail: z.string().min(1),              // what it compared; shown on the evaluator node
})

UsageSchema = z.strictObject({
  inputTokens:  z.number().int().nonnegative().nullable(),
  outputTokens: z.number().int().nonnegative().nullable(),
  steps:        z.number().int().nonnegative(),
  finishReason: z.string().min(1),
})

AgentEventSchema = z.discriminatedUnion('type', [ ...the twelve above... ])
```

`inputTokens` and `outputTokens` are **nullable** because AI SDK 7's `LanguageModelUsage` types both as `number | undefined`, and a provider response that omits a count would otherwise throw and take the whole `run-finish` event with it. The adapter maps `undefined` to `null`; the trace view prints an empty cell for `null`, never a zero (rule 3), and the evaluator's `completion` check says in its `detail` that the count was missing.

`steps` is **not** in the SDK's usage at any level: the adapter counts `finish-step` parts and puts that number here (spec 04, section 3.1). `finishReason` comes from the `finish` part and is what the `completion` check reads (D-019).

`input` on `tool-call` is the only `z.unknown()` in the union. It is allowed because the trace must keep what the model actually sent, including a malformed value; nothing reads it without parsing it through the tool's input schema first. Rule 1's "every boundary is Zod-validated" is satisfied at that parse, not at the event, and rule 13 carves this one field out by name.

**Who emits what.** Every event up to and including `run-finish` comes from the run's source — the replay player, or the live adapter on the server. Three events are emitted by the **client**, and only in a contact run, after `run-finish` (D-018): `approval-response`, then either `tool-result` or `tool-error` for the contact call, carrying the duration the browser measured for its request to `/api/contact`. A contact run is therefore the one run whose last event is not `run-finish`.

**No event carries the agent's phase.** The reducer derives it (spec 02, section 4.2), which is why `run-finish` can end a run in `AWAITING_APPROVAL`: a node is still `awaiting-approval` at that moment.

### 1.5 Trace envelope

```
TraceSchema = z.strictObject({
  queryId:    IdSchema,
  recordedAt: z.iso.date(),
  model:      z.string().min(1),
  prompt:     z.string().min(1).max(300),
  events:     z.array(AgentEventSchema).min(2),
})
```

`.superRefine`: `events[0].type === 'run-start'`; the last event is `run-finish` or `run-error`; `seq` is 0,1,2,… with no gaps; `atMs` never decreases; every `callId` in a `tool-result`, `tool-error` or `approval-*` event appeared in an earlier `tool-call`.

**`nodeSlug` is not checked here.** `src/lib/schema/` is the base module and must not import `agent.config.ts`: the config schema lives here, so the dependency would run backwards, and rule 15 keeps the node list in the registry. That every `nodeSlug` in a trace names a node is therefore a **registry-aware** check, run by `pnpm check:content` (C-5) and by the registry's own trace helper (C-2), not by `TraceSchema`.

A trace file always ends at `run-finish`, because the events a contact run adds afterwards are the human's and are never recorded (D-018). The contact chip plays a scripted sequence from code, not a trace file (spec 03, section 5), so no `Trace` in `traces/` or `tests/fixtures/` holds an `approval-response`.

The badge text `REPLAY · recorded <date>` is built from `recordedAt` (rule 3).

### 1.6 UI blocks

One discriminated union on `block`. The base is shared and carries the grounding (rule 14).

```
BlockBase = {
  id:        z.string().min(1),           // unique within a run
  sourceIds: z.array(IdSchema).readonly(), // D-003, rule 14
  sample:    z.boolean(),                  // true when any source item is a sample (D-016)
}
```

| `block` | Fields | Built from |
|---|---|---|
| `adr-card` | `adrs: z.array(z.strictObject({ id: IdSchema, title, date, status, context, naive: AdrVariantSchema, enterprise: AdrVariantSchema, consequences: z.array(z.string()) })).min(1)`, `defaultVariant: z.enum(['naive','enterprise'])` | `search_adrs` |
| `stack-matrix` | `rows: z.array(z.strictObject({ id, name, category, depth, since, note })).min(1)`, `categories: z.array(z.string()).min(1)` | `get_stack` |
| `topology-card` | `cluster: z.strictObject({ id, label, caption })`, `items: z.array(z.strictObject({ id, kind: z.enum(['adr','case-study','stack']), title })).min(1)`, `durationMs: z.number().int().nonnegative()` | `read_memory` |
| `repo-card` | `repos: z.array(z.strictObject({ name, description: z.string().nullable(), language: z.string().nullable(), stars: z.number().int().nonnegative(), pushedAt: z.iso.date(), url: z.url() })).min(1)`, `fetchedAt: z.iso.date()` | `inspect_github` |
| `contact-card` | `state: z.enum(['form','awaiting-approval','sent','denied','failed'])`, `draft: ContactDraftSchema.nullable()`, `message: z.string().min(1).nullable()` | `contact_dispatch` produces the `'form'` state; the client produces the rest (D-018) |

`UiBlockSchema = z.discriminatedUnion('block', [ the five above ])`

There are **five** UI blocks: ADR card, topology card, stack matrix, contact card and `repo-card`, which is the set `docs/ARCHITECTURE.md` section 6 names.

```
ContactDraftSchema = z.strictObject({
  name:    z.string().min(1).max(80),
  email:   z.email().max(160),
  message: z.string().min(10).max(1200),
  context: z.string().max(200).optional(),   // which query the visitor came from
})
```

The recipient is **not** in this schema. It comes from server configuration only (D-006, rule 5).

## 2. C-2 · Config and content registry

`src/lib/content/registry.ts`. One import gives everything, already validated.

```
export const registry: {
  config:   AgentConfig
  nodes:    readonly GraphNode[]
  nodeBySlug: (slug: string) => GraphNode | undefined
  nodeByUri:  (uri: string) => GraphNode | undefined
  nodeForTool: (tool: string, input: unknown) => GraphNode | undefined
  items:    readonly ContentItem[]
  byId:     (id: string) => ContentItem | undefined
  byCluster:(clusterId: string) => readonly ContentItem[]
  adrs:     readonly Adr[]
  caseStudies: readonly CaseStudy[]
  stack:    readonly StackEntry[]
  clusters: readonly { id: string; label: string; caption: string; slug: string }[]
  featured: readonly FeaturedQuery[]
  hasSamples: boolean
}
```

- **The files.** `src/lib/content/` holds four: `load.ts` (`parseOrThrow` and `parseContentEntries`, both pure), `modules.ts` (the glob, and nothing else), `build.ts` (`buildRegistry`, pure over a config and a list of entries), and `registry.ts`, which puts them together and re-exports `buildRegistry` so one import still gives everything. `buildRegistry` is in its own file because `scripts/check-content.mjs` runs it under plain Node, which has no `import.meta.glob`.
- **Loading.** `content/**/*.ts` modules each default-export one object. The loader imports them with `import.meta.glob("/content/**/*.ts", { eager: true })` — Turbopack resolves it at build time and its keys are the project-root-absolute file paths, which is what the error messages name. It reads each namespace's `default`, parses it through `ContentItemSchema`, and throws on the first failure with the file path and `z.prettifyError(result.error)` printed. The registry is a module-level constant, so a bad file fails `pnpm build` (rule 20). The glob's documented `{ import: "default" }` option returns `undefined` for every key under Turbopack 16.4.6, which is why the namespace is globbed instead; `prettifyError` is used rather than `treeifyError` because its output is one readable block in a build log.
- **Uniqueness.** Ids are unique across all three kinds. Every `clusterIds` entry names a memory node's `cluster`. Every `stackIds` entry on a case study names a stack item. A dangling reference is a load error, not a silent empty list.
- **The slug ↔ URI map.** `GraphNode` already carries both, so the map is the node list indexed twice. `nodeByUri` is for display and for MCP resource names; `nodeBySlug` is for events and tools. `nodeForTool(tool, input)` is the one place the architecture's D-002 rule is implemented: for `read_memory` it parses `input` with `ReadMemoryInputSchema` and looks the node up by `cluster`; for every other tool it looks the node up by its `tool` field. Nothing else derives a node from a tool call.
- **Ordering.** `items` is sorted by `kind` in `ContentKindSchema`'s order (`adr`, `case-study`, `stack`), then by date descending where there is a date — an ADR's `date`, a case study's `period.from`; a stack entry has none and falls through — then by `id`. The order is stable so `/llms.txt`, `/resume` and the Markdown view are byte-identical across builds.
- **`hasSamples`** is `true` when `config.identity.sample` is `true` or any item is a sample, so the one flag answers "is anything on this page a sample" for C-5's gate and for the `SAMPLE` tag.

The nine nodes and their mapping, as `agent.config.ts` ships them:

| URI | slug | kind | cluster / tool |
|---|---|---|---|
| `agent://giorgi-shubitidze` | `agent` | agent | — |
| `memory://enterprise-ecommerce` | `memory_enterprise_ecommerce` | memory | cluster `enterprise-ecommerce` |
| `memory://solutions-architecture` | `memory_solutions_architecture` | memory | cluster `solutions-architecture` |
| `memory://ai-harnesses` | `memory_ai_harnesses` | memory | cluster `ai-harnesses` |
| `tool://nextjs-stack` | `tool_nextjs_stack` | tool | tool `get_stack` |
| `tool://adr-retriever` | `tool_adr_retriever` | tool | tool `search_adrs` |
| `tool://github-inspector` | `tool_github_inspector` | tool | tool `inspect_github` |
| `tool://contact-dispatch` | `tool_contact_dispatch` | tool | tool `contact_dispatch` |
| `eval://engineering-standards` | `eval_engineering_standards` | evaluator | — |

Edges: `agent` to each memory node, `agent` to each tool node, `agent` to `eval_engineering_standards`. Eight edges. `read_memory` has no tool node of its own: it lights the memory node named by its `cluster` argument.

## 3. C-3 · Sample content

Three ADRs, two case studies and the stack matrix, every item `sample: true` (D-016).

- **ADRs** need a naive and an enterprise variant that are both genuinely defensible, because the toggle is the point. Each names at least one `clusterIds` entry and lists consequences that follow from the enterprise choice.
- **Case studies** have `client: null` unless the owner says otherwise, and `outcome` values are strings taken from the content, never computed.
- **The stack matrix** covers every `category` value with at least one entry, so the `StackMatrix` block has a row group per column it renders.
- Items are reworded from the owner's own decisions in the `M2 Next.js` project, so P-7 is an edit rather than a rewrite (D-016). Whether that source may be used is still open for the owner.
- Every surface that shows an item shows the `SAMPLE` tag: `/`, `/resume`, `/api/markdown`, `/llms.txt`, and the MCP tool output. The tag text is a token-styled label, not a sentence.

Edge cases: an item with `sample: false` mixed in among samples is allowed and shows no tag; the launch gate (C-5) counts only the `true` ones. A cluster whose every item is a sample still returns them, and the `topology-card` block's `sample` is then `true`.

## 4. C-4 · Tools and the block registry

The read tools are pure functions over the registry, with no model and no network except `inspect_github`. Spec 04 wires them into the live endpoint and spec 05 into MCP; this section fixes their types.

`src/lib/agent/tools.ts` exports the three that need nothing but the registry — `readMemory`, `getStack`, `searchAdrs`. `inspect_github` arrives with **A-7**, because it is the one tool with a network call, a token and a cache, and `contact_dispatch` with **A-5**; their schemas are here from C-1 either way, and `src/lib/agent/blocks.ts` maps all five outputs from C-4 on, because a builder is pure and needs no tool to exist. The exported function is the tool's slug in camel case: the snake_case slug of spec 00 section 5 is the name registered with the AI SDK and with MCP, which `ToolNameSchema` holds, and a JavaScript identifier is not the right place for it.

A read tool's rows carry `sample` and the block rows they become do not. The block builder is pure — it reads only its arguments (D-003) — so the flag has to travel with the row for the builder to be able to set the block's own `sample`. Each of the three is the block's row schema `.extend({ sample: SampleSchema })`, so the shape is still declared once, and the builder drops the field when it writes the row into the block.

```
read_memory
  input  { cluster: IdSchema }
  output { cluster: { id, label, caption } | null, items: [{ id, kind, title, sample }], itemCount: number }

get_stack
  input  { category: StackEntrySchema.shape.category.optional(), depth: StackEntrySchema.shape.depth.optional() }
  output { rows: [{ id, name, category, depth, since, note, sample }], itemCount: number, categories: string[] }

search_adrs
  input  { query: z.string().min(2).max(120).optional(), tag: z.string().optional(), limit: z.number().int().min(1).max(5).default(3) }
  output { adrs: [ the adr-card row shape, plus sample ], itemCount: number }

inspect_github
  input  { repo: z.string().regex(/^[A-Za-z0-9._-]{1,100}$/).optional() }
  output { repos: [{ name, description, language, stars, pushedAt, url }], fetchedAt: z.iso.date(), itemCount: number }

contact_dispatch
  input  ContactDraftSchema
  output { draft: ContactDraftSchema, approvalId: string }
```

Every input has a `…InputSchema` and every output a `…OutputSchema` in `src/lib/schema/tool.ts`; the function signature is `(input: z.infer<typeof InputSchema>) => Promise<z.infer<typeof OutputSchema>>` and the output is parsed before it is returned, so a tool cannot leak an unvalidated shape (rule 1).

Behaviour and edge cases:

- `read_memory` with an unknown cluster returns `cluster: null`, `itemCount: 0` and an empty `items`, not an error. `cluster` is **nullable** for exactly this case: there is no label or caption for a cluster that does not exist, and inventing one would break rule 3. The node then shows `0 items`, which is honest; and because the run returned no items, the evaluator's `grounding` check does not require a citation (D-019). The builder produces no block.
- `search_adrs` with no `query` and no `tag` returns the most recent `limit` ADRs. `query` is a case-insensitive substring over `title`, `context` and `tags`; `tag` is a case-insensitive **exact** match against one of `tags`, because a tag is a label and a substring match on it would return unrelated records. Both given, both apply. There is no ranking model and the spec does not claim one.
- `get_stack` with both filters applies both. An empty result is `itemCount: 0`.
- `inspect_github` is specified in spec 04 section 7, because it is the only tool with a network call, a token and a cache.
- `contact_dispatch` **never sends** (D-018). It validates the draft the model produced, returns it with a fresh `approvalId`, and stops. Sending is always `POST /api/contact`, called by the browser when a human presses `APPROVE`, with the form as the human left it — which is why the tool's output is a draft and not an outcome. It is the one tool that is not exposed over MCP (spec 05, section 1).

### The block registry

`src/lib/agent/blocks.ts`. One map, tool name to builder:

```
export interface BlockContext { readonly id: string; readonly durationMs: number }

export const blockFor: {
  [K in ToolName]?: (output: ToolOutput<K>, input: ToolInput<K>, context: BlockContext) => UiBlock | undefined
}
```

The third argument is what the **caller** knows and the tool does not: the block's `id`, which has to be unique within a run, and the `durationMs` the measured wrapper recorded. Both were already described in words below; they are a parameter because a pure builder cannot mint either. The return type is `UiBlock | undefined` for the same reason the rules below give: an empty result produces no block.

| Tool | Block | Notes |
|---|---|---|
| `read_memory` | `topology-card` | `sourceIds` is every returned item's id; `durationMs` is passed in by the caller from the measured wrapper, not by the tool |
| `get_stack` | `stack-matrix` | `categories` is the distinct categories of the returned rows, in the schema's enum order |
| `search_adrs` | `adr-card` | `defaultVariant` is `'naive'`, so the toggle starts on the obvious answer |
| `inspect_github` | `repo-card` | — |
| `contact_dispatch` | `contact-card` | `state: 'form'` with the validated draft, so the stage opens on a filled form the human can edit. The `'awaiting-approval'`, `'sent'`, `'denied'` and `'failed'` states are produced by the client as the human decides (spec 03, section 5), never by the tool (D-018) |

Rules the registry keeps:

- A builder is a pure function. It reads only its arguments, never the registry, so the block cannot contain anything the tool did not return.
- `sourceIds` is always the ids the tool returned. An empty result produces no block: the builder returns `undefined` and the caller emits no `block` event. A stage with no blocks shows the prose and the evaluator's `tool-use` check still passes.
- `sample` is `true` when any source item has `sample: true`. The builder reads it from the tool output's own rows, which carry the flag for that purpose (above). `repo-card` and `contact-card` are always `sample: false` with empty `sourceIds`: a repository and a visitor's draft are not content items.
- Adding a tool means adding a block or deciding it has none. A tool with no entry in the map produces no block and is a **review** item in its pull request.

Unit tests (`tests/unit/tools.test.ts`): call each tool with a valid input and assert the returned block parses against `UiBlockSchema`; call each with an invalid input and assert the input schema rejects it; assert `sourceIds` equals the ids in the output.

## 5. C-5 · Launch gate for sample content

`scripts/check-content.mjs`, run as `pnpm check:content`.

1. Parse `agent.config.ts`, every file under `content/`, and every file in `traces/`. Print `z.prettifyError` output and the file path on failure. It also makes the two registry-aware checks on a trace that `TraceSchema` cannot (section 1.5): every `nodeSlug` names a node, and `queryId` names a featured query.
2. Count items with `sample: true` and `config.identity.sample === true`. If the count is above zero, print each id and exit non-zero.
3. Check the cross-references the registry checks, so a content error is caught without a build — by calling `buildRegistry` itself rather than restating the checks.

Only `content/**/*.ts` is parsed as content: the glob and this script agree on that, so a non-content file under `content/` (a README, or the `_draft/` folder C-3 removed) is not mistaken for an item.

An unknown argument exits 2 rather than being ignored, so a mistyped flag cannot look like a pass.

The script imports the TypeScript modules directly: Node 24 strips the types, and a `module.registerHooks` resolve hook turns the extensionless and `@/`-prefixed specifiers the application uses into file paths. That is the whole reason it can use the real schemas and the real registry instead of a second copy of them (rule 12).

It runs in the release checklist (spec 06 section 6, step 2) and in the launch issue (P-9), **not** on each push: it is designed to fail for the whole of M1 to M5 (D-016). The fast part of the pull request level runs steps 1 and 3 only, through a `--allow-samples` flag. It is in no composed script and in no CI job: `pnpm check` does not call it, `ci.yml` has no step for it, and `lefthook.yml` does not run it. `tests/unit/content-gate.test.ts` asserts both halves — that the gate fails today, naming every sample id, and that `package.json` keeps it out of `check`.

## 6. P-7 · Owner: real content

The owner replaces each sample item in place: same `id` where the subject is the same, `sample: false`, real dates, `client` filled only where publishable. Nothing else changes, because every other surface reads the registry. Done when `pnpm check:content` passes with no flag.

## 7. How this is verified

| Claim | How |
|---|---|
| Every schema accepts a valid value and rejects an invalid one | `tests/unit/schema.test.ts`, one pair per schema, including each `AgentEvent` variant and each UI block. |
| The config's cross-field checks fire | `tests/unit/schema.test.ts`: two agent nodes, a memory node without `cluster`, **two memory nodes sharing a cluster**, an edge to an unknown slug, `maxSteps: 5` — each a failing case. |
| A status outside its kind's enum does not compile | `tests/unit/schema.test.ts` has a `@ts-expect-error` case assigning `awaiting-approval` to a memory node and `done` to the evaluator (section 1.1.1). |
| A missing token count does not break `run-finish` | the same suite parses a `run-finish` whose `inputTokens` and `outputTokens` are `null` and asserts it validates. |
| A bad content file fails the build with its path and field | `tests/unit/registry.test.ts` loads a fixture directory containing one broken item and asserts the error message contains the path and the field name. F-5 confirms `pnpm build` fails for the same fixture. |
| The slug ↔ URI map is the only place a tool maps to a node | Rule 15 (`check:rules`) keeps URI literals out of the rest of `src/`; `tests/unit/registry.test.ts` asserts `nodeForTool('read_memory', { cluster })` returns the matching memory node for each cluster and `undefined` for an unknown one. |
| Each tool returns a block that validates | `tests/unit/tools.test.ts` (C-4's "done when"). |
| A trace file is a valid trace | `pnpm check:content` parses `traces/` with `TraceSchema`; CI runs it (D-005). `tests/unit/schema.test.ts` has a trace with a `seq` gap and one whose `tool-result` has no matching `tool-call`, both failing. |
| The launch gate fails today | `pnpm check:content` exits non-zero while any sample exists; `tests/unit/content-gate.test.ts` asserts it does. |
| `SAMPLE` is visible wherever an item is shown | `tests/e2e/sample-tag.spec.ts` checks `/`, `/resume` and `/api/markdown`; the MCP output is checked in spec 05's test. |
