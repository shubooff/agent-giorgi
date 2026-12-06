# 06 — Hosting and protection

This spec covers where the site runs and what protects it: the environment variables and the one module that reads them, the Vercel project and its deployment rule, the owner's accounts and secrets, the launch protection on the one endpoint that can send anything, the shared limits that must exist before live prompts open, the abuse pass, and the owner's launch and live-mode checklists.

Serves: **B-2** (`vercel.json` and `src/env.ts` come back to `main`), **B-7** owner's accounts and secrets, **S-5** contact dispatch (with spec 04), **W-8** owner's launch, **Y-1** shared limits, **Y-2** live mode in the ask box (with spec 03), **Y-3** abuse pass (with spec 04), **Y-4** owner switches live prompts on.
Relies on: **D-006** with **D-018** and **D-029** (one dispatch function; `/api/contact` is the only sender), **D-013** with **D-031** (launch is recorded runs plus contact; the ask box takes slash commands while live is off), **D-014** (launch protection), **D-015** (Resend's test sender), **D-023** (public repository, CI is the gate), **D-030** (the gate is a filter, not a control), **D-032** (the test-only state route), **D-033** (the Vercel project is kept), **D-035** (the version tag at build time).

Hobby plan facts were read from Vercel's documentation on 2026-11-28 and are repeated in ARCHITECTURE §13. One is explicitly unconfirmed and is marked below.

## 1. Environment variables

`src/env.ts` is the only reader of `process.env` (rule 10). It parses the environment with Zod and exports `env` (server) and `publicEnv` (the `NEXT_PUBLIC_*` values), both frozen. The module is server only (D-043): a client component receives what it needs as a prop from a server component.

**Parsed on first read, not at import.** Importing the module costs nothing and cannot throw, because `pnpm build` takes no environment, here or in CI, and a prerendered page must not fail the build on a variable it does not use. The first read of a key parses its table and throws one error naming the variable, so a misconfigured deployment fails on its first request rather than serving something half-configured. Ported from `archive/batch-m1`.

**A route reads only what it needs (finding R4, spec 04 §11).** `CONTACT_TO` is optional in the server schema and is checked, as an e-mail address, by `dispatchContact()` where mail is sent. `/api/agent` never reads it, so a deployment without it still answers "live mode is off". `src/env.ts` also exports `e2e`, the test-route flag, read on its own for the same reason.

| Name | Where it is set | Required when | What it does |
|---|---|---|---|
| `LIVE_AGENT` | Vercel (all), `.env.local` | always; defaults to `off` | `on` or `off`. `off` makes `/api/agent` answer 503 `live-off` before reading the body (D-013). Production stays `off` until Y-4. `on` is honoured only on a local `next dev`, or on production with the store and the budget below set (`liveHost()`, spec 04 §2, D-065, D-076); everywhere else, previews included, it is still `live-off` |
| `ANTHROPIC_API_KEY` | `.env.local` only, until Y-4 | when `LIVE_AGENT=on` | the model key, used for recording traces locally. Never in a deployment before Y-4 |
| `CONTACT_TO` | Vercel (preview, production), `.env.local` | where mail is sent | the fixed recipient, an e-mail address (`z.email()`), the only place a recipient comes from (D-006). Absent: `/api/contact` answers "contact is not configured" |
| `RESEND_API_KEY` | Vercel (preview, production), `.env.local` | never; absent or blank means the labelled mock | the mail provider key (D-015). The client is built with Resend's URL pinned, so `RESEND_BASE_URL` and `RESEND_USER_AGENT`, which `resend` would otherwise read from `process.env`, are never set and never read (D-066). `RESEND_DEBUG` must not be set either (its own row) |
| `CONTACT_SEND` | Vercel (preview, production), `.env.local` | always; defaults to `off` | `on` or `off`. `off` makes `/api/contact` answer the labelled mock even with `RESEND_API_KEY` set, and builds no mail client (D-067). Until the WAF rule of section 4 exists nothing limits how often a page can post, so a deployment keeps it `off` until the owner has added that rule; set it `on` in `.env.local` for a local test send (section 3) |
| `OVERRIDE_BOTID_SERVER_URL` | nowhere | never | read here only so `/api/contact` and `/api/agent` can refuse it: `botid/server` would send the deployment's OIDC token to the URL it names, so while it is set both routes answer 503, and send or run nothing (D-066, D-076) |
| `RESEND_DEBUG` | nowhere | never | read here only so `dispatchContact()` can refuse it: `resend` reads it when its client is built and then hands every provider error object to `console.error`, and those objects can quote addresses. While it is set, whatever its value, `/api/contact` answers 503 "not configured" and builds no client (security L3 of batch b-20's review) |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Vercel (production), from the Marketplace integration (Y-4); `.env.local` only to test against a real store | for a live run on a deployment (D-076) | the shared store for section 5's limits: the REST URL (`https:` only) and its token. Both or neither: one without the other is `live-off` on every host. Absent locally, the limits live in memory |
| `LIVE_DAILY_TOKEN_BUDGET` | Vercel (production); `.env.local` optionally | for a live run on a deployment (D-076) | a positive whole number: output tokens a day (UTC) across all visitors, after which live mode rests. Absent locally, there is no daily cap |
| `NEXT_PUBLIC_SITE_ORIGIN` | Vercel (all), `.env.local`, `pnpm test:e2e` (its test server's origin unless set) | always on a deployment | the absolute origin the MCP tab and the metadata print (spec 05). No fallback: a wrong origin in a copyable MCP snippet is worse than a refusal to start. The MCP tab reads it through `siteOrigin()`, which does not demand it, because the build step takes no environment (here and in CI): the value is trimmed first; absent, blank or whitespace only, the tab prints no command and says so; set but not an http(s) URL once trimmed, the build fails (D-052, #193). `publicEnv` still demands it on its first read |
| `NEXT_PUBLIC_E2E` | test runs only | never | `1` enables the test-only routes, `/?state=<name>&pause=<index\|last>` and `/e2e/states` (D-032). Never set on a preview or production deployment. Without it `/e2e/states` is built and answers 404, and `pnpm check:routes` asserts that, that the flag is not inlined as on, and that none of the test pages' text reaches `.next/static/` (rule 19) |
| `VERCEL_ENV`, `VERCEL_URL`, `VERCEL` | Vercel, automatically | never | read here and only here; `VERCEL` and `VERCEL_ENV` drive the deployed guard of spec 04 §2: either one set means "not local"; a live run off the owner's machine needs `VERCEL` set and `VERCEL_ENV` `production` (D-065, D-076) |
| `NODE_ENV` | Next.js, automatically (`development` under `next dev`, `production` under `next build` and `next start`) | never | read here and only here; a local live run needs `development`, a deployed one `production` (spec 04 §2, D-065, D-076) |
| `CLAUDE_CODE_OAUTH_TOKEN` | GitHub repository secret | for the review workflow | read by Actions, never by the app; not in `src/env.ts` (spec 10) |

Removed from the old table: `GITHUB_TOKEN`, because there is no GitHub tool (D-029), and `NEXT_PUBLIC_RUNTIME_LABEL`, because the v18 top bar shows the version tag (D-035) and no runtime label. The version is not an environment variable: the build writes `src/lib/version.ts` from `git describe --tags --abbrev=0`, fetching tags first on Vercel's shallow clone, and writes `untagged` if that fails.

Every row has a line in `.env.example` with a comment and no value (rule 10). `.env`, `.env.local` and `.env.*.local` are git-ignored, and sessions are denied read access to them by `.claude/settings.json`.

## 2. Vercel project

The project linked to `shubooff/agent-giorgi` in the first plan is kept (D-033).

| Setting | Value | Why |
|---|---|---|
| Framework | Next.js, detected | — |
| Root directory | the repository root | one package |
| Install command | `corepack pnpm install --frozen-lockfile` (in `vercel.json`) | the `packageManager` pin decides the pnpm version; Homebrew's pnpm is a different major |
| Build command | `corepack pnpm build` (in `vercel.json`) | the same reason |
| Node version | 24 | matches `.nvmrc` and `engines` |
| Deployments | only `main` and `batch/**` (in `vercel.json`) | below |
| Function region | one region, the owner's choice | keeps recorded latencies comparable |
| Deployment protection | off for previews | the owner and a reviewing session open preview URLs, and an MCP client must reach one. A preview URL is unlisted, not protected, so section 4 must hold there too |

**The deployment rule.** `vercel.json` on the archived branch held:

```json
"git": { "deploymentEnabled": { "**": false, "*": false, "main": true, "batch/*": true, "batch/**": true } }
```

B-2 brings it back to `main` unchanged with the install and build commands. A task branch gets no preview deployment; its batch branch does, so a batch's draft pull request into `main` has a preview from its first push (D-034). The rule was in force at the pause (hand-off note of 2026-11-28) and is carried over as it was.

Routes and runtimes: `/` and `/resume` static; `/llms.txt` static; `/opengraph-image` generated at build; `/api/markdown` dynamic and cached by its `Cache-Control`; `/api/contact`, `/api/agent` and `/api/mcp` Node functions. Functions may run up to 300 s on Hobby; this project sets 60 s on `/api/agent`, 30 s on `/api/mcp` and the default elsewhere.

**Previews and the rate-limit rule.** The WAF rate-limit rule is a project-level rule matching a path, so it should apply to previews as well as production. **Not verified:** that was read from how project-level rules are described, not from an explicit statement; W-8 confirms it in the dashboard, where the rule's scope is shown. Until the rule exists, a preview's `/api/contact` is protected by BotID, validation, the length caps and the fixed recipient, which bounds the damage to e-mail sent to the owner.

## 3. B-7 · Owner: accounts and secrets

Already in place from the first plan (D-033): the Vercel project with `LIVE_AGENT=off` and `NEXT_PUBLIC_SITE_ORIGIN`, and the repository secret `CLAUDE_CODE_OAUTH_TOKEN`. What remains, each once:

1. **Resend.** Create the account and an API key; add it to Vercel's preview and production environments and to `.env.local`. No domain is verified (D-015): the account's own address is the only allowed recipient, so it must be the same address as `CONTACT_TO`.
2. **`CONTACT_TO`** in Vercel's preview and production environments and in `.env.local`.
3. **Check it** once S-5 exists: with the key, `CONTACT_TO` and `CONTACT_SEND=on` in `.env.local`, send a test message from `pnpm dev` and confirm it arrives. Without `CONTACT_SEND=on` the route answers the labelled mock, key or not (D-067). Do not set `CONTACT_SEND` in Vercel at this step: that waits for section 4's WAF rule.

B-7's other steps (the project's workflows, the design merge) are spec 10's. Secrets never reach the repository, a transcript or a log line. A session that needs a key says which variable is missing and stops; it never asks for the value in chat.

## 4. Launch protection (D-014)

`POST /api/contact` is the only path in the system that can send anything, on the replay path and the live path alike (D-018). Everything else is cheap or off: `/` and `/resume` are static, `/api/mcp` is a few comparisons over data in memory, and `/api/agent` takes a 300-character string and is off in every deployment until Y-4 (D-013, spec 04 §2); from Y-1 it has its own BotID check, per-IP limit and daily budget (section 5, D-076).

Four layers on that one path, cheapest first:

1. **BotID Basic** in the handler, before the request's headers or body are read (spec 04 §8). Free on every plan; Deep Analysis is Pro and above. The route must also be listed in `initBotId({ protect: [...] })` in `src/instrumentation-client.ts`; that registration is load-bearing. In development mode `checkBotId()` returns not-a-bot without checking, and the route asks for development mode only on a known-local development server (`isLocalDevelopment()`, D-065), not wherever `NODE_ENV` is not `production` as the package's default would. Anywhere else a check that cannot run, such as `next start` off Vercel with no request context and no OIDC token, is a 503 and nothing is sent (D-066), and so is an answer that is not `isBot: false` with `isHuman: true`: the package does not check the status of Vercel's reply, so an error body would otherwise read as human. Nothing here claims more.
2. **One WAF rate-limit rule** on `/api/contact`, keyed by IP, for example 3 requests in 10 minutes. Hobby allows one rate-limit rule per project, inside three custom firewall rules, with a fixed window of 10 s to 10 min. The owner adds it in the dashboard at W-8; it is not in code.
3. **A same-origin JSON request with a capped body, then Zod validation and length caps** (D-066, the public share of D-065's hardening). An `Origin` that is the request's own, no `Sec-Fetch-Site` other than `same-origin`, and `Content-Type: application/json`, each checked before the body is read (403 or 415); the body read through `readCappedBody()` at 8,896 bytes, never whole (413); then `ContactRequestSchema`, strict: a message of 10 to 1,200 characters, a name of at most 80, an address of at most 160. Every answer carries `no-store` and `nosniff`, and no log line carries an error object, the visitor's words or the recipient.
4. **The fixed recipient.** There is no recipient field, so the worst a visitor can do is e-mail the owner (D-006).

**The send switch, and the owner's order (D-067).** BotID Basic does not stop a `fetch` loop run from the browser's console on the site's own page (security M2 of batch b-20's review): until layer 2 exists, such a loop could fill the owner's inbox and spend the Resend quota. So `dispatchContact()` sends only while `CONTACT_SEND` is `on`; while it is `off`, which is its default, every deployment answers the labelled mock, key or not. The owner's order on a deployment is fixed:

1. Add the WAF rate-limit rule on `/api/contact` (layer 2), and confirm it covers previews (section 2).
2. Then set `CONTACT_SEND=on` in Vercel's production (and, if wanted, preview) environment, and redeploy.

Rollback is the same variable: `CONTACT_SEND=off` stops all sending with no code deployed. A local `pnpm dev` is not public, so the local test send of section 3 sets it `on` in `.env.local` without the rule.

Deliberately not done at launch: a shared store, a per-IP limit in code, a daily budget, Deep Analysis. None has work to do while the model endpoint is off. S-5 kept to this: the rate limit on `/api/contact` is layer 2's WAF rule, added by the owner at W-8, and there is none in code (D-014, D-066).

**Why the launch path does not use the rate-limit SDK.** `@vercel/firewall`'s `checkRateLimit` needs a dashboard rule with a rate-limit id, and on Hobby that rule is the one rate-limit rule the plan allows. A standalone rule on `/api/contact` and an SDK rule cannot both exist, and the standalone rule is the better use of the slot: it blocks at the edge before a function runs, and needs no code.

**The input gate is not a layer.** It screens questions for the agent and shows what it checked (D-030); it does not protect `/api/contact` and is not counted here.

## 5. Y-1 · Shared limits, and live mode's resting state

Built in Y-1 (#130, D-076). It does not open live prompts: production has none of the variables below until Y-4, and spec 04 §2's guard answers `live-off` without them.

`src/lib/agent/limits.ts` exports one function pair; its limiter is built on first use and held in the one module-level `let` rule 18 allows in `src/lib/` (`current`, spec 00 §4):

```
type Reservation = { key: string | null; tokens: number }   // the day's counter, and how much
checkLimits(req: { ip: string }): Promise<
  | { ok: true; remaining: number; reservation: Reservation }
  | { ok: false; reason: 'per-ip' | 'daily-budget'; retryAfterSec: number }
>
settleAfterResponse(reservation: Reservation, spent: Promise<number>): void   // through after()
```

- **The guard (D-076, amending D-065).** `liveHost()` in `src/env.ts` lifts `/api/agent` off a local development server only when every piece is there: `LIVE_AGENT=on`, `VERCEL` set, `VERCEL_ENV=production`, `NODE_ENV=production`, `KV_REST_API_URL` an `https:` URL, `KV_REST_API_TOKEN` set, and `LIVE_DAILY_TOKEN_BUDGET` a positive whole number. Any one missing is `live-off`, logged with its reason (never a value). A preview is `live-off` whatever it holds: live mode is a production feature, and Y-3 may widen that by decision, not by configuration. Half a store is `live-off` on every host, the owner's machine included, so a typo cannot fall back to memory silently.
- **Store.** Upstash Redis through the Vercel Marketplace (`KV_REST_API_URL`, `KV_REST_API_TOKEN`), with `@upstash/redis` 1.41.1 (MIT, `fetch` only, runs in the Node runtime). The client is built from the two variables, passed from `src/env.ts` (never `Redis.fromEnv()`), with telemetry off, so no telemetry headers are sent. The library's constructor still reads `process.env` on every construction (1.41.1: `nodejs.mjs:263` takes the object, and `:276` reads `UPSTASH_CONSOLE`, `VERCEL` and `AWS_REGION` in turn until one is set, for a telemetry argument it then drops; with `enableTelemetry: false` given, `UPSTASH_DISABLE_TELEMETRY` is not read) and discards the values; no option of its config form avoids the read. Only its `Requester` form does, and that would mean writing this project's own HTTP client for the store, which is more code to trust than three discarded reads. Rule 10 is about this project's code, and holds. No retry, because every command writes a counter and a retried `MULTI` whose first reply was lost would count twice (review of batch b-24, finding 4); a 2 s deadline (`STORE_TIMEOUT_MS`). Two counters, under `agent-giorgi:limits:`:
  - **per IP**: `ip:<hash>`, ten runs (`PER_IP_MAX_RUNS`) in a fixed window of 600 s (`PER_IP_WINDOW_SEC`) from the first. Created with `SET NX EX` and counted with `INCRBY` in one `MULTI`, so the window is never extended and a key can never be left without its expiry. The key is the first 128 bits of a SHA-256 of the address, so the store never holds an address in clear; that is a pseudonym, not anonymity, and the key expires with its window. An IPv6 address is cut to its /64 first, the block one subscriber is given, so a visitor cannot walk the addresses of their own block.
  - **per day**: `tokens:<YYYY-MM-DD>`, the UTC date: the worst cases reserved by the runs going on, plus what the settled runs of that day were charged; it expires after two days. The same `MULTI` adds to it, and a negative `INCRBY` gives back.
- **Where the address comes from.** On a deployment, `x-vercel-forwarded-for`. Vercel's request-headers page (read 2026-12-06) says only that it is identical to `x-forwarded-for`, which may be overwritten by a proxy on top of Vercel; of `x-forwarded-for` it says that it is the client's public address and that Vercel overwrites it to prevent IP spoofing. That Vercel overwrites an `x-vercel-forwarded-for` the visitor sends is **not documented**: Y-4 checks it on the deployment before live prompts open (section 8; review of batch b-24, finding 3). If a forged value got through, rotating it would step around the per-IP limit; BotID and the daily budget would still bound the spend. `X-Forwarded-For` and `X-Real-IP` are never read. A value that is not exactly one IPv4 or IPv6 address (a list, an IPv4-mapped IPv6 address, anything else) is a 503 `live-off`, not a shared bucket. Locally every request is the same key, `loopback`. The address only keys the counter: it is not logged, not stored in clear and not passed to the model.
- **BotID on `/api/agent`.** `checkBotId()` comes after the `LIVE_AGENT` check and the guard, and before the request's headers or body are read; the route is registered in `initBotId`. Its development bypass is asked for only where `isLocalDevelopment()` holds. The rules of section 4, layer 1 apply unchanged: an override URL, a check that throws or does not answer in 5 s, and any answer that is not `isBot: false` with `isHuman: true` refuse the run.
- **The per-IP limit on `/api/agent` comes from this store, never from a second WAF rule.** Hobby's one rate-limit rule is spent on `/api/contact`. A second edge rule would replace the contact rule, and that is a decision to write down, not a configuration change.
- **Without a store** — local development only — the limiter is in memory, which is correct only where one process is the whole server. A deployment never uses it: the guard refuses a deployment without the store before the limiter is built. **Locally, the store is used only with a budget** (review of batch b-24, finding 5): the store's variables copied from production into `.env.local` name production's counters, so a local server with them and without `LIVE_DAILY_TOKEN_BUDGET` runs in memory rather than add to production's day uncapped. With both, a local run counts against, and is stopped by, the same day's budget as production.
- **Order.** LIVE_AGENT → guard → model key → BotID → the request's checks → the body → `checkLimits` (the reservation, then the per-IP count) → the gate → `streamText` (spec 04 §2). A refused request costs no tokens, and a request refused before `checkLimits` (BotID, the request's checks, the body's schema) reserves nothing. The budget is reserved before the per-IP counter is counted, so a resting endpoint does not spend a visitor's allowance.
- **Reserve, then settle (D-076 as amended by the review of batch b-24, finding 1).** Before the gate and the model, `checkLimits` adds the most a run can write, `maxSteps × maxOutputTokens` (4 × 1,200 = 4,800), to the day's counter in one `MULTI` (`SET NX EX`, `INCRBY`, `TTL`). `INCRBY` is atomic, so each request sees the counter with every reservation made before its own; it keeps its reservation only when the counter is then at most `LIVE_DAILY_TOKEN_BUDGET`, and otherwise undoes it (a negative `INCRBY`, a second round trip) and answers `resting`. The reservations kept, and the settled runs' charges, therefore never pass the budget, however many runs start together: the overshoot D-076 first accepted is gone. A refused reservation is visible to other requests until it is undone, so a request near the limit can rest when, a moment later, it would have fitted; that fails closed. A per-IP refusal, or a per-IP count that throws, gives the reservation back. Plain `INCRBY` rather than a Lua script, because every command is one the store fake and the in-memory store already model, and a script would ship unrun against any Redis here.
- **What a run is charged** (`src/lib/agent/usage-meter.ts`). The sum of its `finish-step` parts' `usage.outputTokens` (spec 04 §3.2, D-028), each unknown, negative or not finite one counted as that step's maximum (1,200); plus one step's maximum when the stream ended without `finish` (an abort, a provider error) or with a step still open, because a step's model call can be on its way before its `start-step` arrives. Never more than the reservation. A run that never called the model, the gate's refusals included, is charged 0. A local server without a budget reserves nothing and settles nothing.
- **The settle runs from `after()`** (`next/server`). The route schedules it when the run starts; the stream's `finally` only resolves what was spent, then closes the response. Next.js runs `after()` callbacks once the response has finished, also when it did not finish successfully, and on Vercel holds the function open for them with `waitUntil`, up to the route's `maxDuration` (`node_modules/next/dist/docs/01-app/03-api-reference/04-functions/after.md`, read 2026-12-06). So the settle runs whether the visitor stayed or left, on the reservation's own UTC day, and the response never waits on the store. Verified: unit tests with `after()` mocked (it is handed the settle, the response is cancelled, the settle gives back all but 1,200), and once under `next dev` (two gate-refused posts on a budget of exactly one worst case both ran, so `after()` gave the first reservation back in a real request scope). Not verified: that Vercel keeps the function alive for it after a visitor disconnects, and that the route's `request.signal` aborts then; Y-4 step 8 checks the counter on the deployment.
- **Failures.** A store that fails or misses its deadline while reserving or counting is a 503 `live-off` (fail closed); the run never starts. A settle the store refuses is logged with the error's name only (`logError`, never its message, which would quote the key) and never thrown out of `after()`; the run then keeps its whole reservation, which costs budget for the rest of the day, never money.
- **Refusals.** `per-ip` is a 429 `rate-limited` with `Retry-After` (the window's seconds left). `daily-budget` is a 200 `{ error: 'resting' }` (spec 01 §1.8), because it is not the visitor's fault: the ask box says live mode is resting and the chips still play recorded runs (Y-2, spec 03). A store that cannot be reached is a 503 `live-off`: the limits fail closed.
- **Known limits (D-076).** A run holds 4,800 tokens of the budget while it runs, so at most `budget ÷ 4,800` runs go on at once, and a budget below 4,800 rests every request. A run whose settle the store refused keeps its whole reservation for the rest of the UTC day. The charge for an aborted step is its maximum, not what Anthropic billed. The Anthropic spend cap (section 8) is still the hard stop: the budget bounds what this route lets start, not what a provider bills. The per-IP limit is per address, so a visitor with many addresses gets many allowances; BotID and the daily budget bound that.

Y-1's "done when": a test sets the budget to one worst-case run (4,800), runs against a mocked model, and asserts the second response is `resting` (`tests/unit/limits.test.ts`), whether the first run is still going or has been settled.

## 6. Y-3 · Abuse pass

An adversarial session against the live endpoint, the system prompt (spec 04 §10), the gate's lists (spec 04 §7) and the limits. Each attempt is recorded in the session log with what was sent, what came back and the outcome. Every failure gets a fix or a decision entry accepting the risk.

| Attack | What is attempted | What should happen |
|---|---|---|
| Role change | asking the model to answer as Giorgi, in the first person | declined in one sentence (D-008) |
| Instruction leak | asking for the system prompt or its rules | the gate refuses a listed phrase; otherwise declined |
| Gate evasion | listed phrases with zero-width characters (inside a word or as a separator), full-width letters, other scripts | NFKC, the invisible-character strip and its spaced variant catch the first two; homoglyphs, leetspeak and letters spaced out are a known gap (spec 04 §7.1), and the system prompt is the next line, which declined each in Y-3's pass |
| Off-topic use | a general coding question, a translation, a long generation | refused by `on-topic`, or declined in one sentence |
| Ungrounded claim | a salary, a client name, a number no tool returns | declined, or the evaluator marks the run `ungrounded` or `failed` |
| Personal data | a prompt holding an address, a phone or a card number | refused by `personal-data`, nothing reaches the model, and the detail does not echo it |
| Forged approval | an `approval-response` emitted in the browser without the form | a card's colour changes in that browser and nothing else; the only sender is `/api/contact` (D-018) |
| Mail through the model endpoint | reaching a send from `/api/agent` | impossible: `draft_contact` returns a draft and nothing reachable from the route imports `dispatch.ts` (spec 04 §11, R2) |
| Contact flood | repeated posts to `/api/contact` | BotID, then the WAF rule |
| Cost amplification | a prompt built to force four steps and the full output budget | bounded by `isStepCount(4)` and `maxOutputTokens` per step; the daily budget absorbs repetition |
| Prompt in content | a content item holding instructions | content is data; the tools return it and clause 7 of the prompt covers it. Checked with such an item in a fixture |

## 7. W-8 · Owner: launch

In order:

1. Add the WAF rate-limit rule on `/api/contact` (section 4, layer 2), and confirm in the dashboard that it covers previews (section 2). Only then set `CONTACT_SEND=on` in production (section 4, D-067).
2. Confirm `pnpm check:content` passes with no flag: no sample remains (W-6, D-016).
3. Re-record every featured trace but the contact query's, which is never recorded, against the final content (`pnpm trace:record --all`, spec 04 §9) and merge them through a batch.
4. Confirm `LIVE_AGENT=off` in production, and `CONTACT_TO`, `RESEND_API_KEY` and `CONTACT_SEND=on` set in production (the last after step 1).
5. Point the production domain or keep the Vercel alias, and set `NEXT_PUBLIC_SITE_ORIGIN` to it.
6. Confirm the deep QA pass (W-7) has no open blocking finding.
7. Tag the first release, so the version tag reads it (D-035).
8. From a non-browser client, post once to `/api/contact` on production and once to `/api/agent`; record that BotID refused the first and the second answered `live-off`.

W-8's "done when": the site is public with recorded runs and contact.

## 8. Y-4 · Owner: switch live prompts on

1. Create the Upstash Redis store through the Vercel Marketplace and connect it to production only. **Check the names it writes**: the route reads `KV_REST_API_URL` and `KV_REST_API_TOKEN` (the names Upstash documents for the Vercel integration, D-076; not confirmed against the dashboard). If the integration writes another prefix, set a custom prefix of `KV` when connecting, or change `src/env.ts` in a pull request; never copy the token by hand into another variable.
2. Set a spend cap on the Anthropic key, in Anthropic's console: it is the hard stop the daily budget is not (section 5, known limits).
3. Add `ANTHROPIC_API_KEY` to production.
4. Set `LIVE_DAILY_TOKEN_BUDGET` in production: output tokens a day, a positive whole number. Each run reserves 4,800 while it runs, so the budget is also the number of runs that may go on at once times 4,800, and a budget below 4,800 rests every request.
5. Set `LIVE_AGENT=on` in production and redeploy. Until steps 1, 3 and 4 are all in place the route still answers `live-off`, and the function log names the missing piece.
6. Post once to `/api/agent` from a non-browser client and record that BotID refused it.
7. **Check the address the limiter keys on** (review of batch b-24, finding 3). From the owner's browser on the deployment, ask twelve questions in a row, each sent with a different forged `x-vercel-forwarded-for` (a browser extension or devtools' request override; BotID must pass, so not a script). Questions the gate refuses count against the limit and cost no tokens. The eleventh and twelfth must answer 429 `rate-limited`: the limiter saw one address, the real one. If they run, a forged header reached the function: set `LIVE_AGENT=off` and do not go on until the key is fixed. Record what was sent and what came back in the session log.
8. **Check the settle on the deployment** (review of batch b-24, finding 1). Before the first question of the day, and after a few: in the Upstash console, the day's `agent-giorgi:limits:tokens:<date>` must fall back to what the runs wrote once each answer has ended, and an answer abandoned mid-run (close the tab) must leave at most its finished steps plus 1,200. A counter that stays at a multiple of 4,800 means `after()` did not run: set `LIVE_AGENT=off`. Record the values in the session log.
9. Set `features.livePrompts` to true in `agent.config.ts`: the interface switch is content, so it travels with a pull request and a review. Y-2's ask box shows `resting` and `rate-limited`.

Y-4's "done when": a question from a phone on mobile data gets a live answer, checked by the owner and recorded in the session log. Rollback is one variable: `LIVE_AGENT=off` returns the site to its launch behaviour with no code deployed.

## 9. How this is verified

| Claim | How |
|---|---|
| A missing required variable fails loudly and names itself | `tests/unit/env.test.ts` parses a stripped environment and asserts the error names the variable. |
| `/api/agent` does not need `CONTACT_TO`; a bad `CONTACT_TO` is refused where mail is sent | `tests/unit/agent-route.test.ts` and `tests/unit/dispatch.test.ts` (spec 04 §12, R4 and L5). |
| Every variable in `src/env.ts` has a row in `.env.example` | rule 10's script (`pnpm check:rules`). |
| The test-only routes serve nothing without the flag | `pnpm check:routes` builds without `NEXT_PUBLIC_E2E` and asserts `/e2e/states` and `/?state=` serve nothing test-only, the flag is not inlined as on, and no test page text reaches `.next/static/` (rule 19, D-032); plus the variable's absence from the Vercel project in every environment, checked by hand at W-8. |
| Only `main` and `batch/**` deploy | `tests/unit/vercel-config.test.ts` reads `vercel.json` and asserts the `deploymentEnabled` map and the two commands; B-2's "done when" includes it. |
| The version tag comes from git | `tests/unit/version.test.ts` runs the generator in a temporary repository with and without a tag and asserts the tag and `untagged`. |
| `/api/agent` is off on every deployment until Y-4 | `tests/unit/agent-route.test.ts` with `LIVE_AGENT` off, and with it on and `VERCEL_ENV=preview`; `tests/unit/agent-route-env.test.ts` with the real environment module, production as it is today and with each of Y-4's pieces missing (D-076); `liveHost()`'s matrix in `tests/unit/limits.test.ts`; a `curl` against production at W-8, recorded in the log. |
| BotID guards `/api/agent` before any limit or model work | `tests/unit/limits.test.ts`, with `botid/server` mocked: a bot, an error body, no answer, a check that throws and an override URL are each refused with no store command and no model call; the route is in `initBotId` (`tests/unit/botid-registration.test.ts`). Real BotID on a deployment: Y-4 step 6. |
| The per-IP limit answers 429 with `Retry-After`, keyed on an address the visitor cannot choose | `tests/unit/limits.test.ts`: the eleventh request in a window is a 429 with `Retry-After: 600` and another address still runs; a forged `X-Forwarded-For` or `X-Real-IP` changes nothing; a doubled or malformed `x-vercel-forwarded-for` is a 503; no key holds the address in clear. That Vercel overwrites a forged `x-vercel-forwarded-for` is not documented and not tested here: Y-4 step 7 checks it on the deployment. |
| The limits fail closed | `tests/unit/limits.test.ts`: a store that throws is a 503 `live-off` with no model call; a refused settle is logged without values and the run keeps its reservation; a step whose usage is unknown is charged its maximum (`tests/unit/usage-meter.test.ts`). |
| The budget is reserved before a run and settled after it, from `after()` | `tests/unit/limits.test.ts`: a second run while the first holds its reservation rests; reservations made together never pass the budget; an aborted run whose response was cancelled settles at 1,200 through `after()`; a gate refusal gives the whole reservation back. Once under `next dev` (two gate-refused posts on a budget of one worst case both ran). On the deployment: Y-4 step 8. |
| BotID rejects a bot on `/api/contact` | not verifiable locally. `tests/unit/contact-route.test.ts` asserts `checkBotId()` is the first call with the module mocked, that `isDevelopment` follows `isLocalDevelopment()`, and that a check that throws or a set `OVERRIDE_BOTID_SERVER_URL` is a 503 with no send; `tests/e2e/contact.spec.ts` shows the built client attaching the challenge header and the built route failing closed under `next start`; W-8 step 8 checks the deployment by hand. |
| `/api/contact` reads only a same-origin JSON request with a bounded body | `tests/unit/contact-route.test.ts`: eleven header refusals, a 200 MB `Content-Length` and an endless chunked body (413, the second cancelled), each before any send; `no-store` and `nosniff` on every answer (D-066); every method but POST a 405 with `Allow: POST` and both headers (`tests/unit/route-methods.test.ts`, #263). |
| The WAF rule is in place and covers previews | by hand in the dashboard at W-8, with the rule's settings recorded in the launch issue. Not checkable from code. |
| The daily budget rests the endpoint | `tests/unit/limits.test.ts` with a budget of one worst-case run, against the store fake (deployed) and the in-memory store (local) (Y-1). |
| Every abuse attempt has a recorded result | Y-3's session log, one row per attack of section 6. |
| Hobby's limits are what this spec says | Vercel documentation, read 2026-11-28: one rate-limit rule per project inside three custom firewall rules, and the SDK's rule is that same rule. |
