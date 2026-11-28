### 2026-11-28 — F-1 Docs and specs for development

**What was done.**

- `docs/STATUS.md`: the plan only — Now, how work runs, the milestone table, what waits on the owner, and what has been verified. Task progress stays in issues, pull requests and this log.
- `docs/DECISIONS.md`: D-001 to D-017 as full entries in the fixed skeleton (ruling, bullets, Why, Known limits), with an index table naming what each supersedes. D-013, D-015 and D-016 are marked `Accepted · Owner`; the rest are `Accepted (draft) · Claude`.
- `docs/log/README.md`: the log format, with the list of verification methods an entry may name.
- `docs/specs/00-conventions.md`: toolchain, the seventeen script names, the folder layout, and a 23-row rules table. Rules 1 to 11 are `AGENTS.md`'s with their numbers kept; 12 to 23 are the specific ones the other specs need. Each linted or scripted rule names its mechanism and a deliberately failing fixture under `tests/fixtures/rules/<slug>/`, checked by `tests/unit/rules.test.ts`.
- `docs/specs/01-contracts-and-content.md`: the Zod shapes with exact field names for the config, the three content kinds, every `AgentEvent` variant, the trace envelope and the five UI blocks; the slug ↔ URI table for the nine nodes; the five tools' input and output types; the block registry.
- `docs/specs/02-graph-and-shell.md`: `layout.ts`'s signature and placement rules, the reducer's full transition table (nineteen rows, event × guard), the ten store selectors, `GraphView`'s markup with the container-query fit unit, the choreography table by token name, top strip, dock, mobile timeline, idle heartbeat.
- `docs/specs/03-replay-and-stage.md`: the player's pacing, 1.2 s gap cap, cancel and restart; the stage; the five blocks; the contact sequence as a six-event script with the three approval outcomes; the trace view's columns; the accessible run log; and the settled test hook `/?fixture=<name>&pause=<seq>` under `NEXT_PUBLIC_E2E=1`.
- `docs/specs/04-agent-runtime.md`: the live endpoint and its body schema, the stream-part → `AgentEvent` mapping table, the `measured()` wrapper and `RunLedger`, the evaluator's four checks with their pass conditions, the two-request approval flow, `dispatchContact()`, `trace:record`, `inspect_github`, and the system prompt's eight required instructions.
- `docs/specs/05-machine-protocols.md`: the MCP route, `/llms.txt`, the `Accept` rewrite with `Vary: Accept`, `/resume`, JSON-LD, the Open Graph image, and the MCP mode panel.
- `docs/specs/06-hosting-and-protection.md`: the twelve-row environment variable table, Vercel project settings, the four launch protection layers, the shared limiter's interface, the abuse-pass attack table, and the owner's ordered steps for F-6, P-9 and L-4.
- `docs/ROADMAP.md`: two `Spec:` references corrected — R-3 to `01, 03` (the block shapes are in spec 01) and L-1 to `04, 06` (the limiter is called from the endpoint).

**How it was verified.**

- **Read only.** Nothing is running: there is no `package.json` and no `node_modules`, so no script, test or build in these specs has been executed. Every "How this is verified" section names a check that does not exist yet.
- **By script** (a throwaway Python script over `docs/`, not committed): every task in M1 to M6 is named in at least one spec. Two are not, correctly: P-5 names spec 09 and P-6 names no spec, both outside F-1's ownership. The same script confirmed rules 1 to 11 appear in the table in order with their `AGENTS.md` wording.
- **Library APIs checked against current documentation** through Context7 on 2026-11-28: AI SDK 7 (`/vercel/ai`, version 7) for `streamText`, `result.stream` and its part types, `stopWhen`/`isStepCount`, `toolApproval`, the two-call approval flow, `tool()`, `createUIMessageStream`, `toUIMessageStream`, `createUIMessageStreamResponse` and `useChat`'s `addToolApprovalResponse`; `mcp-handler` 2 (`/vercel-labs/mcp-handler`) for `createMcpHandler` and `server.registerTool`; Next.js 16.4 for the `has`-header rewrite, `Vary: Accept` and `'use cache'` with `cacheLife`; Zod 4 for `discriminatedUnion`, `strictObject`, `treeifyError`, `iso.date` and the top-level `z.email()` / `z.url()` forms; Zustand 5 for `createStore` and `useStore`; `motion` 14 for the spring options and `useReducedMotion`. BotID's API was read from the vendored, hash-pinned skill.
- **Not verified, and marked as such in the specs**: `maxOutputTokens`'s exact name on `streamText`, the `@ai-sdk/anthropic` 4 provider call form, the Resend client's method name (spec 04 header); whether `'use cache'` requires `cacheComponents: true` (spec 04, section 7); `registerTool`'s `structuredContent`, `next/og`'s `ImageResponse`, `force-static` (spec 05 header); the `claude mcp add` flags and Cursor's configuration key (spec 05, section 4); oxlint's per-path `no-restricted-imports` (spec 00, section 7); the `cqw` fit unit (spec 02, section 11); and Hobby's single rate-limit rule versus `checkRateLimit` (spec 06, section 4).

**Left undone.** Nothing in F-1's scope.

---

### 2026-11-28 — F-1 fix round after two reviews

**What was done.** Applied the orchestrator's rulings and both review comments on pull request #52.

- `docs/DECISIONS.md`: added **D-018** (contact is draft, then approve; amends D-006 and D-007), **D-019** (the evaluator's four checks must be able to fail; amends D-004), **D-020** (one scaled layer, and approval reserves its space), **D-021** (two test-only routes), **D-022** (who runs design checks). Added `Orchestrator` as a decider, listed the amendments in the index, corrected D-005 to three recorded traces, gave D-009's known limits the real reason for `Vary: Accept`, and rewrote D-017's bullets to the three level names.
- `docs/specs/04-agent-runtime.md`: rewritten. `/api/agent` takes `{ prompt }` and nothing else, streams NDJSON `AgentEvent`s and nothing else, and uses no AI SDK UI package, no `useChat` and no `toolApproval`. `contact_dispatch` returns a validated draft and never sends; the only sender is `POST /api/contact`. The adapter is awaited, with the test that fails without it. The evaluator's four checks are `schema`, `grounding` (citations in the model's prose), `tool-use` and `completion`.
- `docs/specs/02-graph-and-shell.md`: rewritten. Added the "Attributes tests may read" section; calls are keyed by `callId` so two calls to one node both land; the transition table is total and covers `AWAITING_APPROVAL` and the three client-emitted events after `run-finish`; one `transform: scale()` on a single layer replaces the custom unit; the pill has a fixed width; the token names are spec 07's.
- `docs/specs/03-replay-and-stage.md`: rewritten. The six fixtures with their pause indexes, both test-only routes, draft-then-approve, the desktop stage not trapping focus, `Esc` inert while an approval is pending, and the trace view showing raw events only.
- `docs/specs/01-contracts-and-content.md`: statuses per node kind and the agent phases; nullable token counts with `steps` counted by the adapter and `finishReason`; cluster and tool uniqueness; `contact_dispatch`'s output is a draft; the `repo-card` hedge removed.
- `docs/specs/00-conventions.md`: seventeen scripts, the hook split (pre-commit format and lint on staged files, pre-push typecheck and secret scan), rule 23 for the secret scan, rule 1's handler check narrowed to what a parser can decide, rule 3 led by review, rule 13's one carve-out, the import rules in `check:rules` by design, `qa/` and the test sub-folders, and the token prefixes.
- `docs/specs/05-machine-protocols.md`: `serverInfo.version` is the package version; `Vary: Accept` on both halves with the real reason; `structuredContent` deliberately unused.
- `docs/specs/06-hosting-and-protection.md`: the rate-limit SDK question answered, the runtime label named as a build-time constant, previews stated as public, both test-only routes gated by one flag, and two new abuse rows.
- `docs/log/README.md`: `#` or `###` headings and an optional "Not verified" section, with the exact phrase rule 11's script greps for.

**How it was verified.**

- **Read only** for all of it, as before: nothing is installed and nothing was run.
- **By script** (throwaway, not committed): M1–M6 coverage unchanged; rules 1 to 11 still present in order.
- **Re-checked against current documentation** through Context7 on 2026-11-28, for the APIs this round newly names: the `finish` stream part's `totalUsage` and the `finish-step` part's `usage`, both `LanguageModelUsage` with `inputTokens` and `outputTokens` typed `number | undefined`; `finishReason`'s values; that no usage object carries a step count, so the adapter counts `finish-step` parts; and that AI SDK 7's deprecation is of the `result.totalUsage` *property*, not of the stream part's field.
- **Not verified**, and marked in place: the `@ai-sdk/anthropic` 4 call form, Resend's method name, `fetch`'s `next.revalidate` in a Next.js 16.4 Node route handler, `next/og`'s `ImageResponse`, `force-static`, `structuredContent`, oxlint's per-path import form, and whether the one WAF rate-limit rule covers preview deployments.
- `cacheComponents` is no longer named anywhere: the GitHub tool's cache is `fetch(..., { next: { revalidate: 3600 } })` plus a per-process memo.
