# 2026-12-06 · Batch b-24: fixes from the review (#130)

The fixer session for the independent review of batch b-24 (draft PR #252, the review comment of 2026-12-05, `/code-review high` and `/security-review`, D-034). Findings 1 to 7, one commit each; finding 1 has a code commit and a docs commit. With finding 1 came the orchestrator's addition: reserve the budget before a run and settle it after, from `after()`. No model call was made, no real Upstash store was called, and no `.env*` file was read.

## What was done

1. **Reserve, then settle** (code and docs). `checkLimits` adds the run's worst case (4 × 1,200 = 4,800) to the day's counter in one `MULTI` (`SET NX EX`, `INCRBY`, `TTL`) before the gate and the model, and when the counter then passes `LIVE_DAILY_TOKEN_BUDGET` it undoes that with a negative `INCRBY` and answers `resting`. Race-free because `INCRBY` is atomic: each request sees every reservation made before its own and keeps its own only within the budget, so the reservations kept and the settled charges never pass it; a refused reservation is visible until undone, which can rest a request near the limit (fails closed). Plain commands rather than a Lua script: every command is one the store fake and the in-memory store already model, and a script would ship unrun against any Redis here. A per-IP refusal, or a per-IP count that throws, gives the reservation back. What a run is charged comes from `src/lib/agent/usage-meter.ts` (new): the `finish-step` output tokens, an unknown step at its maximum, plus one step's maximum when the run ended without `finish` or with a step open; 0 when the model was never called (the gate's refusals). `settleAfterResponse` schedules the refund with Next.js's `after()` when the run starts, on the reservation's own UTC day; the stream's `finally` only resolves what was spent and closes. A refused refund is logged by the error's name and never thrown out of `after()`; the run keeps its reservation, which costs budget, not money. The store lost its `GET`. D-076 amended in place (this batch's own decision, not on `main`, and the change stays inside Y-1's design), with its missing index row added; spec 06 §5, §8 (step 4, new step 8), §9, and spec 04 §1, §2.
2. **What the Upstash client reads.** It reads `process.env` on every construction (`nodejs.mjs:263` takes the object; `:276` reads `UPSTASH_CONSOLE`, `VERCEL`, `AWS_REGION` in turn) and discards the values; with `enableTelemetry: false`, `UPSTASH_DISABLE_TELEMETRY` is not read. No config option avoids it; the `Requester` form would, but needs a hand-written HTTP client (rejected). Spec 06 §5, D-076 item 7, the comment in `limits.ts`.
3. **The IP header.** The comment in `request-guard.ts`, spec 04 §2, spec 06 §5 and §9 and D-076 item 5 now quote only what Vercel's request-headers page says (read 2026-12-06): `x-vercel-forwarded-for` is "identical to" `x-forwarded-for`; that Vercel overwrites a forged one is not documented. Spec 06 §8 (Y-4) gains step 7: from a browser on the deployment, send forged values and confirm the eleventh request is still a 429.
4. **No retry.** The store client is built with `retry: false`: a retried `MULTI` whose first reply was lost would count twice.
5. **A local server uses the store only with a budget.** `liveHost()` gives `local` the store only when `LIVE_DAILY_TOKEN_BUDGET` is set; otherwise memory.
6. **The recorder and the per-IP limit.** The comment in `limits.ts` is corrected and spec 04 §9 states the limit (`loopback`, 10 per 600 s), what the recorder prints and how to clear it.
7. **The response ends before the store is touched.** First commit: close, then record. Finding 1 then moved the settle to `after()`, so the stream never calls the store.

## How it was verified

In the worktree `.claude/worktrees/b24-review-fixes`, on the branch cut from `origin/batch/b-24` at f3ecd06:

- Tests first for findings 1, 4, 5 and 7, each seen failing before its code: 7, a store that never answers left the response open past 1 s; 4, the option was `{ retries: 1, … }`; 5, two failures (the guard's answer, a local run that built the store's client); 1, `tests/unit/usage-meter.test.ts` could not import its module and 26 cases of `tests/unit/limits.test.ts` failed (among them: a second run while the first holds its reservation rests; an aborted run whose response was cancelled settles at 1,200, not 4,800, through `after()`; reservations made together never pass the budget; a refused refund is logged without values). Findings 2, 3 and 6 change docs and comments only.
- `corepack pnpm check` (lint, format check, typecheck, 74 files and 1,536 tests) and `corepack pnpm check:rules` pass.
- `corepack pnpm check:routes --build --port 3301` passes: neither the agent route's build nor the MCP route's holds a mail client or sender. The route's module-graph allow-list gains `next` (for `after()`).
- `test:e2e`: the flagged build with `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3303`, then Playwright against `next start` on port 3303 through a temporary copy of `playwright.config.ts` with that port (deleted after; port 3100 is the config's own and other sessions run beside this one). 300 passed; 7 in `mcp-tab.spec.ts` and `resume.spec.ts` failed only because the Playwright process itself lacked `NEXT_PUBLIC_SITE_ORIGIN` (they build the expected origin from it), and those two files then passed whole (18) with it set.
- `after()` in a real request scope: `next dev` on `127.0.0.1:3302` with `LIVE_AGENT=on`, a dummy key, `LIVE_DAILY_TOKEN_BUDGET=4800` and no store, given on the command line. Two posts of `{ "prompt": "" }` in a row both answered a gate-refused run (NDJSON, `gate-result` `refuse`); had the first reservation not been given back, the second would have rested. The server log held no error. No model call.
- Next.js's `after()` was read in `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/after.md` and its implementation in `node_modules/next/dist/server/after/` (a callback runs once the response closes; an error inside it is `console.error`ed whole, which is why the settle catches and logs by name).

## Not verified

- A real Upstash store, and the `MULTI` with a negative `INCRBY` against it.
- That Vercel runs `after()` after a visitor disconnects, and that `request.signal` aborts then: spec 06 §8 step 8 checks the counter on the deployment.
- Whether a forged `x-vercel-forwarded-for` reaches the function: spec 06 §8 step 7.
- Real BotID on a deployment (unchanged from Y-1).

## Deferred

Nothing from the review. The review's "checked and found sound" list was not re-checked beyond what the changed code touches.
