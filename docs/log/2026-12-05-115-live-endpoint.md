# 2026-12-05 — S-1 · Live endpoint and adapter (#115, with #165)

Branch `115-live-endpoint-and-adapter`, cut from `batch/b-19`. The session was cut off several times overnight while the machine slept, and resumed each time from the worktree's state.

## What was done

- **Packages.** `ai` 7.1.0 and `@ai-sdk/anthropic` 4.0.114, pinned exactly, as the orchestrating session approved. Nothing else was installed.
- **`POST /api/agent`** (`src/app/api/agent/route.ts`): `live-off` with the switch off, on a Vercel preview or production deployment (the deployed guard, D-064) and without a model key, all before the body is read; the strict `AgentRequestSchema` body with a 400 naming the field; then an NDJSON stream of `run-start`, `gate-result`, `context-ready` and the adapter's events, with `streamText` on the config's model, `instructions`, `isStepCount(maxSteps)`, `maxOutputTokens` and the request's abort signal. A refused gate ends the run without calling the model.
- **The adapter** (`src/lib/agent/live-adapter.ts`), ported from `archive/a-agent-runtime` to the v2 union: step events from `start-step` and `finish-step` (cache reads from `inputTokenDetails.cacheReadTokens`, `null` when absent), `tool` in place of `nodeSlug`, `draft_contact` as `approval-request` and a `draft` card, safe error messages, one emitter that refuses every event after a terminal one (L3), text split at 1,000 characters by code point and tool input echoed as `null` over 4,096 characters (L2), and a `run-error` with no `runId` (#165). An optional `evaluate` is the seam for S-3.
- **The ledger** keyed by `toolCallId` (L4), the live tools over the registry's model tools, the nine-instruction system prompt, a logger that is the only file allowed `console`, and `lengthOnlyGate`, the seam for S-4 (D-064).
- **The client half** (`src/lib/agent/live-source.ts`): reads the NDJSON, parses each line, strips a `runId` from any `run-error` (#165), and plays the events through the same pacer and `apply` as a replay, with the stage's `follow` clock never past an event not yet released. `RunPlayer` exposes `usePlayLive()`; the ask box is not wired to it (Y-2).
- **Rule 4's script**: `ai` and `@ai-sdk/*` imported only under `src/lib/agent/` and by the route, in every import form; the run-mode hook only by the REPLAY badge and the store. Fixture `tests/fixtures/rules/04-ai-sdk-import/`.
- Spec 04 updated (library facts confirmed against the installed packages, the guard, the gate and evaluator seams, the client half, the verification table); D-064.

## How it was verified

- `corepack pnpm check` (lint, format check, typecheck and 853 unit tests), `corepack pnpm check:rules`, and `corepack pnpm check:routes --build --port 3461`, on this branch on 2026-12-05.
- The new unit tests run the real `streamText`, the real tools, ledger and adapter over AI SDK 7's `MockLanguageModelV4` (no network): `tests/unit/live-adapter.test.ts`, `tests/unit/agent-route.test.ts` (the route with `env` and `@ai-sdk/anthropic` mocked), `tests/unit/live-source.test.ts` (into the real run store, with the #165 case and a control), `tests/unit/gate-seam.test.ts`, `tests/unit/system-prompt.test.ts`.
- A production build's `.next/static` was searched for `isStepCount`, `api.anthropic.com` and `x-api-key`: none found.

## Not verified

- **No real model run.** `LIVE_AGENT=on corepack pnpm dev --port 3462` in the worktree answered `live-off` ("there is no model key"): the worktree has no `.env.local`, and none was read or copied. Zero requests reached the provider.
- A live stream in a browser: nothing on the page calls `usePlayLive()` yet.
