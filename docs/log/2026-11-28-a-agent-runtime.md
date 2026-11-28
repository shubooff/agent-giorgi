### 2026-11-28 — A-1 to A-6, the agent runtime

Issues #29 (live endpoint), #30 (live adapter), #31 (evaluator), #32 (contact draft on the live
path), #33 (contact dispatch), #34 (recorded traces). Branch `a-agent-runtime`, stacked on
`batch/m1` and opened into `main`, because everything here touches `/api/agent` or `/api/contact`
and is reviewed alone (D-025).

## What was done

**Packages.** `ai` 7.0.183, `@ai-sdk/anthropic` 4.0.110, `botid` 1.5.13, `resend` 6.41.0, all
pinned exactly. `pnpm-workspace.yaml` was left alone; `ai` ships a skill, which pnpm 12 holds for
approval and which this project does not take (the skills are vendored and pinned,
`docs/HARNESS.md` §3).

**A-1 · the live endpoint.** `src/app/api/agent/route.ts`, Node runtime, `maxDuration = 60`. The
body is `AgentRequestSchema` — `z.strictObject({ prompt })`, at most 300 characters — and nothing
else (D-018). The switch is read before the body: `LIVE_AGENT` not `on`, or no `ANTHROPIC_API_KEY`,
is 503 `{ error: 'live-off', reason }`. The call is `streamText` with
`createAnthropic({ apiKey })(config.model.id)`, `stopWhen: isStepCount(4)`,
`maxOutputTokens: 1200`, `abortSignal: request.signal` and the tools of `liveTools(ledger)`. The
response is NDJSON, one `AgentEvent` per line, and `runAdapter` is awaited inside the stream's
`start`. The system prompt is `src/lib/agent/prompt.ts`, one constant, the nine instructions of
spec 04 §10.

**A-2 · the adapter.** `src/lib/agent/live-adapter.ts` maps the stream parts of spec 04 §3.1 to
events, numbering `seq` from zero and `atMs` from a monotonic clock; `src/lib/agent/ledger.ts`
holds the per-request `RunLedger` and the `measured` wrapper; `src/lib/agent/results.ts` reads each
tool's `summary`, `itemCount` and `sourceIds` back out of its output with the tool's own schema.
The client half is `src/lib/agent/live-source.ts` — `eventLines`, `liveSource`, `startLiveRun` —
and imports nothing from `ai`, so the live path costs the browser no SDK.

**A-3 · the evaluator.** `src/lib/agent/evaluator.ts`, pure over blocks, text, the ledger snapshot,
the usage and the config's limits. The four checks of D-019, each with a detail that says what was
checked rather than that it passed.

**A-4 · contact on the live path.** `contactDispatch` in `src/lib/agent/live-tools.ts` validates the
draft and returns `{ draft, approvalId }`; the adapter turns its `tool-result` into an
`approval-request` carrying that draft plus a `contact-card` block in `form`, and emits no
`tool-result` for the call.

**A-5 · contact dispatch.** `src/lib/agent/dispatch.ts` (`dispatchContact`), its one caller
`src/app/api/contact/route.ts` with `checkBotId()` first, `instrumentation-client.ts` with the
route in `initBotId({ protect })`, and `src/lib/contact/send.ts` — the browser's real `fetch` to
`/api/contact`, which is the call the approval handler (`src/lib/contact/approval.ts`, R-4's) makes
in place of a mock. Logging goes through `src/lib/agent/log.ts`, the one file allowed `console`.

**A-6 · recorded traces.** `scripts/record-trace.mjs` implemented; `traces/adr-tradeoffs.json`,
`traces/stack-depth.json` and `traces/agent-harness.json` recorded from the model.
`tests/unit/traces.test.ts` is the trace-validation suite `pnpm test` carries.

**Rules.** `scripts/check-rules.mjs` now enforces rules 4, 5 and 18, with the fixtures
`tests/fixtures/rules/04-ai-sdk-import/`, `05-direct-send/` and `18-module-state/` and three
carve-outs added to the clean control `allowed/`.

**Specs.** Spec 04 and spec 06 were corrected where the implementation differs; spec 00 §4's rule 4
row and two `AGENTS.md` command lines follow. Every correction is marked in place.

## How it was verified

**Unit tests** — `corepack pnpm test`, 498 tests in 27 files, all passing. New suites:
`agent-route` (21), `live-adapter` (18), `live-source` (11), `evaluator` (17), `live-tools` (10),
`dispatch` (14), `contact-route` (11), `contact-send` (9), `botid-registration` (6),
`system-prompt` (12), `traces` (22).

- The R11 claim was verified by **breaking it on purpose**: with `await runAdapter(...)` changed to
  `void runAdapter(...)`, `tests/unit/agent-route.test.ts` fails with
  `Invalid state: Controller is already closed` and the last two lines missing. Restored, it passes.
- `tests/unit/agent-route.test.ts` walks the module graph from the agent route and asserts it never
  reaches `dispatch.ts`, `send.ts` or `resend` — A-4's unit half.
- `tests/unit/live-source.test.ts` drives the real store and reducer from the adapter's own NDJSON:
  a retrieval run ends `VERIFIED` with the node `done` and the returned ids lit; a contact run ends
  `AWAITING_APPROVAL` with the model's draft, then approve reaches `VERIFIED` and deny reaches
  `VERIFIED` with the node `denied`.

**Browser test** — `corepack pnpm test:e2e`, 24 tests passing on Chromium at the default viewport
against a local production build. New: `tests/e2e/live-off.spec.ts` (four assertions that
`/api/agent` answers 503 `live-off`, including for a malformed body and for a body carrying
`messages`) and `tests/e2e/contact-route.spec.ts` (the fail-closed 503 on a build with no Vercel
context, which is the proof BotID runs first).

**By hand in the browser's place, with `curl`** — one `POST /api/contact` against `pnpm dev` with
the body `agent-giorgi contact test, please ignore`. BotID answered not-a-bot (development), the
request reached Resend, and **Resend refused it**: `{"state":"refused","message":"The mail provider
refused the message. Nothing was sent."}`, 502, with the server log line
`[contact] 63e72902 refused 667ms provider validation_error`. The cause is that `.env.local` has no
`CONTACT_TO`, so the recipient was a placeholder and the test sender may only deliver to the
account owner's own address (D-015). The key itself was accepted — a wrong key answers an
authentication error, not a validation one.

**The three recordings** (`corepack pnpm trace:record <id>` against `pnpm dev` with
`LIVE_AGENT=on`, the owner's key from `.env.local`, and `CONTACT_TO` set on the command line to a
placeholder because the variable is absent; `/api/agent` never reads it, but `src/env.ts` parses the
whole environment on the first read of any key). Model `claude-haiku-5-5`, `recordedAt`
`2026-11-28`:

| Trace | Events | Tools called (measured) | Citations | Verdict | Input | Output | Total |
|---|---|---|---|---|---|---|---|
| `adr-tradeoffs` | 96 | `search_adrs` ×2 (1 ms, 0 ms) | `adr-001`, `adr-002` | verified | 6369 | 605 | 3964 ms |
| `stack-depth` | 74 | `get_stack` (1 ms) | 19 `stack-*` ids | verified | 5453 | 785 | 4287 ms |
| `agent-harness` | 117 | `read_memory`, `get_stack`, `search_adrs` (1, 0, 0 ms) | `case-agent-harness`, `adr-003`, 3 `stack-*` | verified | 5905 | 965 | 5567 ms |

**17,727 input tokens and 2,355 output tokens across the three runs**, two steps each,
`finishReason: 'stop'` each, all four checks passing on each. Three recordings were used of the
five the task allowed. Each answer was read in full: third person throughout, every claim from a
tool result, every cited id returned in that run, and the sample content named as samples. The tool
durations are genuinely 0 ms and 1 ms — the read tools are pure functions over an in-memory
registry — and that is what the events carry rather than a rounded-up number.

**Read only** — `node_modules/ai/docs/`, the `ai` package's own `src/generate-text/*.ts` types,
Context7 `/vercel/ai` version 7, `node_modules/@ai-sdk/anthropic/dist/index.d.ts`,
`node_modules/resend/dist/index.d.mts`, `node_modules/botid/dist/server/index.mjs` and
`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/instrumentation-client.md`.
That `instrumentation-client.ts` reaches the client bundle was read from
`.next/build-manifest.json`, where its chunk is in `rootMainFiles`; no test asserts it.

**Other gates** — `corepack pnpm check` (lint, format, typecheck, test) passing;
`corepack pnpm build` passing with `/` still prerendered and the two API routes dynamic;
`corepack pnpm check:rules` reporting rules 2, 4, 5, 7, 9, 10, 11, 15, 16, 18, 19 and 22;
`corepack pnpm check:routes` passing over a build made without the flag;
`corepack pnpm check:secrets` finding no leak in 53 commits of full history;
`corepack pnpm check:content --allow-samples` validating 24 content items and 3 trace files.
`git status` shows the `.env.local` symlink untracked and ignored (`.gitignore:6`), and the file
itself was never opened, printed, grepped or copied.

## Not verified

1. **A live run driving the graph in a browser.** G-4's world landed in `batch/m1` while this
   branch was open and is merged in here, so the nodes are on the page — but their `data-status` is
   a server-rendered `"idle"` literal, because G-5's `NodeStatus` is not in yet and nothing reads the
   graph store into the DOM; `RunAttributes` writes `data-run` from the *shell* store, which no
   event reaches either. The stage (R-2) and the contact card (R-4) are absent, and the fixture URL
   hook does not work (its `FIXTURE_MODULES` is empty by measurement, R-1's own note). So there is
   still nothing on a page a run can be seen to drive, and `tests/e2e/approval-live.spec.ts` was not
   written: it would assert nothing. The store-level equivalent is `tests/unit/live-source.test.ts`.
   **Half of A-2's and A-4's "done when" is therefore open**, and belongs to the session that wires
   the store into the nodes and lands the card.
2. **A contact message arriving in an inbox.** Blocked on `CONTACT_TO`, above. The code path to
   Resend is verified; delivery is not.
3. **BotID's real verdict.** Not obtainable outside Vercel. What is asserted is the ordering and
   the fail-closed answer.
4. **The chips playing the recorded traces.** `traces/` is written and validated; the chips' seam
   (`src/components/dock/run-adapter.ts`) is still R-1's no-op, and nothing serves `traces/` to a
   browser — `createJsonFetchSource` wants a URL base, and no step copies the folder into `public/`.
   Where the chips read them from is R-1's to answer.
5. **The prompt's brevity instruction.** Instruction 5 asks for "at most a few sentences"; the three
   recordings answered with 886, 1454 and about 1500 characters of prose, which restates some of
   what the blocks beside it will show. Each answer is accurate and grounded, so it was not
   re-recorded — the recordings would then have been made with a prompt other than the committed
   one. Worth a look in the deep pass once the stage renders both halves together.
6. **`inspect_github`.** Not registered as a live tool, because A-7 (#35) has not written
   `src/lib/agent/github.ts`. The block builder and the schemas for it already exist.

## Findings worth an issue

- `/api/agent` cannot answer its own 503 unless `CONTACT_TO` is configured, because `src/env.ts`
  parses the whole environment on the first read of any key. Recorded in spec 06 §1 as the intended
  trade rather than filed as a bug; a reviewer who disagrees should say so, since the alternative
  (reading `LIVE_AGENT` on its own, as `e2e` and `runtimeLabel` already are) is three lines.
- Spec 04 §3.1 said `run-start` carries `source: 'live'`; the schema's field is `mode`. Corrected.
- Spec 04 §3.4 said a dropped line "surfaces as `dropped` in the trace view"; `run.dropped` is the
  reducer's counter and rule 2 forbids a second writer, so `liveSource` returns the count instead.
  Corrected.
- Rule 1's scripted half wants a schema reference as a handler's first statement; both handlers here
  answer to a stronger rule first (the switch, and `checkBotId()`). Spec 04 §2 records it so the
  check, when it arrives, does not force the weaker order.
