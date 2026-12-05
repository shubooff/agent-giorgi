# 2026-12-05 — S-6 · Recorded traces (#120)

Branch `120-recorded-traces`, cut from `batch/b-23` at `68b3100` (the status commit that opened the batch).

## What was done

- **`pnpm trace:record`** (spec 04 §9, D-005, D-074): `scripts/record-trace.mjs` is the command line, `scripts/record-trace-core.mjs` the parts the unit tests drive. The target is the constant `http://localhost:3000`. `<queryId>` or `--all`; anything else exits 2. It refuses to start unless `LIVE_AGENT=on` and the model key are set, looking where `next dev` looks (the process, then `.env.development.local`, `.env.local`, `.env.development`, `.env`), keeping only whether each is set and naming what is missing. A web query posts `{ prompt }` to `/api/agent`, parses each NDJSON line with `AgentEventSchema`, and changes `run-start`'s `mode` to `replay` and `queryId` to the featured query's. The MCP query sends one `tools/call` to `/api/mcp` and writes the four events with measured numbers. A refusal, a bad line, a `run-error`, a refused gate, a verdict other than `verified`, an MCP error, or a trace that fails `TraceSchema` or `traceProblems` writes nothing, and the reason is printed with a summary of the run's calls and text. The file is run through `oxfmt` once written.
- **`scripts/node-registry.mjs`**: the resolve hooks and the registry loader that `check:content` had inline, shared now with the recorder.
- **Serving the traces** (D-074): `src/app/traces/[queryId]/route.ts`, prerendered for every featured query that has a file (`dynamicParams = false`), reads it through `src/lib/replay/trace-file.ts` (server only; an invalid file or a misnamed one fails the build). `querySource` fetches `/traces/<queryId>` when a query is played. `QUERY_FIXTURES` still wins in the flagged build for `fit` and `mcp-skills`. Contact keeps the scripted sequence.
- **`traceProblems`** also reports a prompt or a source the featured query no longer has, and `tests/unit/traces.test.ts` fails on a hand-written file in `traces/`.
- **Tests**: `tests/unit/record-trace.test.ts` (new); `tests/unit/run-player.test.ts` stubs `fetch` and plays a recording from the route; `tests/unit/traces.test.ts`; `tests/e2e/ask.spec.ts` (the tool card, the follow-up chip and `/whoami` play their recordings and the badge reads the file's date; the no-recording path is reached by making the route answer 404).
- **Documents**: spec 01 §1.6 and §5, spec 03 §1, §9.1 and §10, spec 04 §9, AGENTS.md's `trace:record` line, D-074.

## The recording

Commands, with the owner's key from the main checkout's `.env.local` reached through a symlink in this worktree (removed afterwards; `LIVE_AGENT=on` on the command line only, as the coordinator allowed, no env file touched):

```
LIVE_AGENT=on corepack pnpm dev
LIVE_AGENT=on node scripts/record-trace.mjs <queryId>
```

**Eight model runs in all** (budget 20, at most 3 per web query): `fit` 1, `projects` 1, `skills` 1, `about` 1, `roles` 1, `contact` 3. `mcp-skills` runs no model; it was recorded twice (278 ms against a cold dev compile, then 53 ms warm; the second is kept).

| Query | Calls | Steps | Run | Tokens in / out | Verdict |
|---|---|---|---|---|---|
| `fit` | `get_roles {role: "tech lead"}`, `get_skills {area: "leadership"}` | 2 | 3,011 ms | 3,741 / 516 | verified |
| `projects` | `get_projects {detail: true}` | 2 | 2,372 ms | 3,850 / 382 | verified |
| `skills` | `get_skills {}` | 2 | 2,380 ms | 3,939 / 380 | verified |
| `about` | `get_about {fields: [story, principles, now]}` | 2 | 2,096 ms | 3,571 / 319 | verified |
| `roles` | `get_roles {}` | 2 | 4,313 ms | 3,758 / 639 | verified |
| `mcp-skills` | `get_skills` over MCP | 0 | 53 ms round trip | none | none (MCP) |

**`contact` failed all three attempts**, each with the evaluator's `grounding: 1 id returned and none cited`. The cause is in the runtime, not the model: `get_about({fields: ["contact"]})` reports the source id `contact` (and `about` for the story or the now line), and the evaluator's citation pattern reads only ids with the `principle-`, `skill-`, `project-`, `role-` and `lab-` prefixes, so no answer can cite what that call returned. The third attempt also never called `draft_contact`. Filed as #248 (Bug, Agent, Found, Todo). A half fix to the citation pattern was tried and reverted: the model is never shown those ids, so it would still have nothing to cite. No runtime code changed in this branch. The contact query keeps the scripted sequence (#174), as D-005 already said it should.

The traces answer from the sample content (D-016) and are re-recorded after W-6 (W-8, spec 06 §7).

## How it was verified

All on 2026-12-05, on this branch.

- **Unflagged production build** (`corepack pnpm build`, `corepack pnpm start -p 3270`): the build lists `/traces/[queryId]` as SSG with six paths. `curl`: each of the six answers 200 `application/json` with `x-nextjs-cache: HIT` and `nosniff`, and its body equals the file's JSON; `/traces/contact` and `/traces/nope` answer 404.
- **agent-browser** against that server at 1440 × 900: the chips `fit`, `projects`, `skills`, `about`, the tool cards `get_skills`, `get_about`, `get_roles`, and `Replay an MCP call` each played to `finished` with the badge `REPLAY · recorded 2026-12-05`. The run meta read `2 calls · 3.0 s` (fit), `1 call · 2.4 s` (projects, skills), `1 call · 2.1 s` (about), `1 call · 4.3 s` (roles), `1 call · 53 ms` (MCP). The Trace tab's totals read 3741/516 (fit), 3850/382, 3939/380, 3571/319, 3758/639, matching the files. Each web run's verdict was `pass · 4 checks`. The contact chip played the scripted sequence to `awaiting-approval` with `REPLAY · scripted`.
- `corepack pnpm check` (1,405 unit tests in 71 files), `check:rules`, `check:content --allow-samples` (six trace files validate), `check:routes --build --port 3271` (no fixture name or server variable in `.next/static/`), `test:e2e` (307 passed), `test:design --build --port 3272 --boards-port 4273` (219 passed).
- `node scripts/perf-budget.mjs` over the unflagged build: 721,621 bytes uncompressed for `/` (budget 760,000).

## Not verified

- A deployment: the route and the recordings were not seen on a Vercel preview.
- Firefox and Safari.
- The recorder's `--all` against the live endpoint (each query was recorded by its id; `--all` is covered by unit tests only).
