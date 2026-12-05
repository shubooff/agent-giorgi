# 2026-12-05 · Y-1 (#130) · Shared limits

Batch b-24, branch `130-shared-limits`. The owner pulled Y-1 forward and approved Upstash Redis. Decision D-076 (D-075 is #248's).

## What was done

- `src/env.ts`: `liveHost()`, the guard of D-076: `local`, `deployed` (production with the store and the budget) or `off` with a reason. The variable table was already there.
- `src/lib/agent/limits.ts`: `checkLimits({ ip })` and `recordUsage(outputTokens)` over a `LimitStore`; `redisStore()` (`@upstash/redis` 1.41.1, telemetry off, one retry, 2 s deadline, `SET NX EX` + `INCRBY` + `TTL` in one `MULTI`), `memoryStore()` for local development without a store, keys hashed with SHA-256.
- `src/lib/agent/bot-check.ts`: the BotID verdict and deadline, moved out of `contact-guard.ts` (which re-exports them) so both routes share them.
- `src/lib/agent/request-guard.ts`: a deployed request check (own page, `https:` Origin, JSON) beside the loopback one, and `clientKey()` from `x-vercel-forwarded-for` (IPv6 by its /64, anything else null).
- `src/app/api/agent/route.ts`: the order LIVE_AGENT → guard → key → BotID → request → body → limits → gate → model; 429 `rate-limited` with `Retry-After`, 200 `resting`, 503 when the store or the bot check cannot answer; `recordUsage` from the `finish` part after the stream.
- `src/instrumentation-client.ts`: `/api/agent` registered with `initBotId`.
- `scripts/check-rules.mjs`: rule 18's exemption for `let current` in `limits.ts`, with fixtures.
- Tests: `tests/unit/limits.test.ts` (new), the guard cases in `tests/unit/agent-route-env.test.ts`, the module-graph allow-list (`@upstash/redis`, `botid`), the BotID registration test; the other route tests mock the limits.
- Docs: spec 04 §1, §2, §11, §12; spec 06 §1, §4, §5, §8, §9; spec 00 rule 18; README; `.env.example`; D-076.

## How it was verified

Against this worktree, on the merge of `origin/batch/b-24` at c786e8f: `corepack pnpm check` (lint, format, typecheck, unit tests), `corepack pnpm check:rules`, `corepack pnpm check:routes --build --port 3301` and `corepack pnpm test:e2e`; results are in the pull request. Every limit and BotID claim is a unit test against fakes (a fake `@upstash/redis`, a mocked `botid/server`, a mocked model). Two mutations were checked to fail the tests: dropping the budget requirement from the guard, and breaking `recordUsage`.

## Not verified

A real Upstash store; real BotID on a deployment; the variable names the Vercel Marketplace integration writes today (Upstash's documentation for the integration and `Redis.fromEnv()` use `KV_REST_API_URL` and `KV_REST_API_TOKEN`; Vercel's own pages did not list them); that Vercel overwrites `x-vercel-forwarded-for` (its documentation, not a test). No live model run was made.
