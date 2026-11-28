# 06 — Hosting and protection

Serves: **F-6** owner's accounts and secrets, **A-5** contact dispatch (with spec 04), **P-9** owner's launch, **L-1** shared limits, **L-2** live mode (with spec 02), **L-3** abuse pass (with spec 04), **L-4** owner switches live prompts on.
Relies on: **D-006** with **D-018** (one dispatch function; `POST /api/contact` is the only sender on both paths), **D-013** (launch is recorded runs plus contact), **D-014** (launch protection), **D-015** (Resend's test sender), **D-017** (private until launch), **D-021** (the two test-only routes), **D-022** (who runs design checks).

Hobby plan facts were read from Vercel's documentation on 2026-11-28 and are repeated in `docs/ARCHITECTURE.md` section 13. One of them is explicitly unconfirmed and is marked below.

## 1. Environment variables

`src/env.ts` is the only reader of `process.env` (rule 10). It parses the whole environment with one Zod schema and exports two frozen objects: `env` (server) and `publicEnv` (the `NEXT_PUBLIC_*` values). A missing required variable is one error naming the variable.

**One parse means one set of requirements for every reader (A-1).** The first read of *any* key parses the *whole* environment, so a route that reads only `LIVE_AGENT` still needs `CONTACT_TO` and the other always-required variables to be set, and a deployment missing one answers 500 from `src/env.ts` rather than the route's own answer. That is the intended trade — a misconfigured deployment should fail on its first request with one error naming the variable, rather than serve a half-configured site — and it is written down here because it surprises locally: `pnpm dev` with a `.env.local` that has a model key but no `CONTACT_TO` makes `/api/agent` answer 500. `vitest.config.ts` and `playwright.config.ts` each set a test `CONTACT_TO` for this reason, with the reason beside it.

**Parsed on the first read of a key, not at import (G-1).** Importing the module costs nothing and cannot throw. The reason is the build: `pnpm build` takes no environment, here or in CI, and a page that only asks whether `NEXT_PUBLIC_E2E` is set (spec 03 §7.2) would otherwise fail the build on the production contact recipient, a variable the question does not involve. The first read of any key still parses everything and still throws one error naming the variable, so a misconfigured deployment fails on its first request rather than serving something half-configured. `src/env.ts` also exports `e2e`, the test-routes flag, read on its own for the same reason.

| Name | Where it is set | Required when | What it does |
|---|---|---|---|
| `LIVE_AGENT` | Vercel (all environments), `.env.local` | always; defaults to `off` | `on` or `off`. `off` makes `/api/agent` return 503 before anything else (D-013). Production stays `off` until L-4 |
| `ANTHROPIC_API_KEY` | `.env.local` only, until L-4 | when `LIVE_AGENT=on` | the model key. Never in production before L-4 |
| `CONTACT_TO` | Vercel (all), `.env.local` | always | the fixed recipient. The only place a recipient comes from (D-006) |
| `RESEND_API_KEY` | Vercel (preview, production), `.env.local` | never; absent means the labelled mock | the mail provider key (D-015) |
| `GITHUB_TOKEN` | Vercel (all), `.env.local` | never; absent means unauthenticated reads | raises `inspect_github`'s rate limit (spec 04, section 7) |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Vercel (production), from the Marketplace integration | from L-1 | the shared store for the limits of section 5. Absent means the in-memory limiter |
| `LIVE_DAILY_TOKEN_BUDGET` | Vercel (production) | from L-1 | output tokens a day across all visitors, after which live mode rests |
| `NEXT_PUBLIC_SITE_ORIGIN` | Vercel (all), `.env.local` | always | the absolute origin the MCP panel and the metadata print (spec 05). Required with no fallback: a wrong origin in a copyable MCP snippet is worse than a build that refuses to start |
| `NEXT_PUBLIC_RUNTIME_LABEL` | Vercel (all) | never; absent shows `LOCAL` | the top strip's runtime label. A **build-time constant**, see below |
| `NEXT_PUBLIC_E2E` | test runs only | never | `1` enables **both** test-only entry points — `/?fixture=…&pause=…` and `/e2e/states` (spec 03, section 7.2, D-021). Never set in production or preview. `/e2e/states` is still **built** without the flag, and answers 404; `pnpm check:routes` asserts that, that the flag is not inlined as on, and that none of the page's text reaches `.next/static/` (rule 19) |
| `CLAUDE_CODE_OAUTH_TOKEN` | GitHub repository secret | for the review workflow | read by Actions, never by the app. Not in `src/env.ts` |

Every row has a line in `.env.example` with a comment and no value (rule 10). `.env`, `.env.local` and `.env.*.local` are git-ignored and sessions are denied read access to them by `.claude/settings.json`.

Vercel's own variables (`VERCEL_ENV`, `VERCEL_URL`) are read in `src/env.ts` too, and only there.

**The runtime label is read on its own, like `e2e` (G-7).** `src/env.ts` exports `runtimeLabel`, the trimmed value of `NEXT_PUBLIC_RUNTIME_LABEL`, and the top strip reads that. Asking `publicEnv` for it would pull the whole public table into the prerender of `/`, and `NEXT_PUBLIC_SITE_ORIGIN` is required with no fallback, so `pnpm build` — which takes no environment, here or in CI — would fail on a variable the strip does not involve. The variable keeps its row in `PublicEnvSchema`, so the parsed table still lists everything `src/env.ts` reads (rule 10). Absent or blank, `runtimeLabel` is the empty string and the strip prints `ONLINE` with no region; the schema's `LOCAL` default remains for anything that reads the label through the table.

**The runtime label is a build-time constant, and the spec says so plainly.** `/` is statically prerendered, so a `NEXT_PUBLIC_*` value is inlined when the page is built. `VERCEL_REGION` is a property of a running function and is undefined during the build, so it cannot be a fallback for the one page that shows the label. The label is therefore whatever the owner sets in the project's environment, baked into the HTML — which is a literal in all but name, so rule 3's script allows this one variable by name and the strip's test asserts that the label the strip renders is the one the build was given, and that no region is printed when the variable is unset. That the printed label *follows* the variable across two builds is checked by hand (docs/log/2026-11-28-g-7-top-strip.md): a Playwright run builds once, so a two-build claim is not something `tests/e2e/strip.spec.ts` can make. Rendering it from a small dynamic boundary was the alternative and was rejected: a dynamic hole on `/` costs the static first paint that D-012 exists for, to show the name of a region.

## 2. Vercel project settings

| Setting | Value | Why |
|---|---|---|
| Framework | Next.js, detected | — |
| Root directory | the repository root | one package, not a monorepo (spec 00) |
| Install command | `corepack enable && pnpm install --frozen-lockfile` | the `packageManager` pin decides the version |
| Build command | the default (`next build`) | — |
| Node version | 24 | matches `.nvmrc` and `engines` |
| Git integration | preview deployments on every branch, production on `main` | F-6's "done when" is a preview URL on a pull request |
| Function region | one region, the owner's choice, same for all | the runtime label shows it; one region keeps the recorded latencies comparable |
| Deployment protection | off for previews | the owner and a reviewing session both open preview URLs, and P-1 needs an MCP client to reach one. A preview URL is **unlisted, not protected**: it is a public URL that serves `/api/contact`, so the protections of section 4 have to hold there too — see below |

Routes and their runtimes: `/` and `/resume` static; `/llms.txt` static; `/api/markdown` dynamic, cached by its `Cache-Control`; `/api/contact`, `/api/agent` and `/api/mcp` Node functions. Functions may run up to 300 s on Hobby; this project sets 60 s on `/api/agent`, 30 s on `/api/mcp` and the default elsewhere.

**Previews and the rate-limit rule.** The WAF rate-limit rule is a project-level rule matching a path, so it applies to every deployment of the project, previews included; section 4's argument therefore holds on a preview URL as well as on production. BotID does too, since it needs only the request context. Neither is in place before P-9, so during development a preview's `/api/contact` is protected by validation, the length caps and the fixed recipient alone — which bounds the damage to e-mail sent to the owner, and the owner is the only person with the URL. **Not verified:** that the single rule does cover preview deployments was read from how project-level firewall rules are described, not from an explicit statement; P-9 confirms it in the dashboard, where the rule's scope is shown.

## 3. F-6 · Owner: accounts and secrets

In order, each one a thing the owner does once:

1. **Vercel.** `vercel login`, then link `shubooff/agent-giorgi` to a new project with the settings of section 2. Add `LIVE_AGENT=off`, `CONTACT_TO`, `NEXT_PUBLIC_SITE_ORIGIN` and `NEXT_PUBLIC_RUNTIME_LABEL` to all environments.
2. **Review token.** `claude setup-token` in iTerm, then save the value as the repository secret `CLAUDE_CODE_OAUTH_TOKEN`. Spec 10 (F-4) owns the workflow that uses it.
3. **Resend.** Create the account, take an API key, add it to Vercel's preview and production environments and to `.env.local`. No domain is verified (D-015); the account's own address is the recipient, so it must be the same address as `CONTACT_TO`. **`CONTACT_TO` has to be in `.env.local` too, and on 2026-11-28 it was not** (A-5): the key alone is not enough, because the test sender may deliver only to the account owner's own address and refuses anything else with a validation error. Until it is set, a local send cannot prove delivery.
4. **Check it.** Open a pull request from any branch: it should get a preview URL and one Claude review. Send a test message from `pnpm dev` with the key present and confirm it arrives.

F-6's "done when": a pull request gets a preview URL and a Claude review, and a local test message arrives in the owner's inbox.

Secrets never reach the repository, a session's transcript or a log line. A session that needs a key says which variable is missing and stops; it does not ask for the value in chat.

## 4. Launch protection (D-014)

`POST /api/contact` is the only path in the whole system that can send anything, on the replay path and the live path alike (D-018) — which is the point of draft-then-approve: there is one endpoint to protect rather than two. Everything else is cheap or off: `/` and `/resume` are static, `/api/mcp` is a few comparisons over data already in memory, `/api/agent` takes a 300-character string and is switched off in production anyway (D-013).

Four layers on that one path, cheapest first:

1. **BotID Basic** in the handler, before anything else expensive (spec 04, section 8). Free on every plan; only `checkBotId()` calls are billed and Basic is not. The route must also be listed in `initBotId({ protect: [...] })` in `instrumentation-client.ts` at the repository root, and that registration is load-bearing: a route missing from the list makes `checkBotId()` fail. **In development mode** `checkBotId()` answers not-a-bot — measured in `botid` 1.5.13, which takes that branch whenever `NODE_ENV !== 'production'` — so `pnpm dev` can send a real message. **On a local production build it throws**, because Vercel's request context and OIDC token are absent, and the handler then answers 503 `bot-check-unavailable` without reading the body: a check that could not run is not a pass, and a carve-out for "not on Vercel" would be a way to switch the only bot protection off from outside the code. Tests that need the handler's own logic mock the module; `tests/e2e/contact-route.spec.ts` asserts the fail-closed 503, which is itself the proof the check runs first.
2. **One WAF rate-limit rule** on `/api/contact`, keyed by IP, for example 3 requests in 10 minutes. Hobby allows one rate-limit rule per project inside three custom firewall rules, with a fixed window between 10 s and 10 min and 1,000,000 allowed requests included. The owner adds it in the dashboard at P-9 — it is not in code.
3. **Zod validation and length caps** on the body (`ContactDraftSchema`: a message of 10 to 1200 characters, an address of at most 160).
4. **The fixed recipient.** There is no recipient field, so the worst a visitor can do is e-mail the owner (D-006).

Deliberately **not** done at launch: a shared store, a per-IP limit in code, a daily budget, Deep Analysis (Pro and above, charged per call). None of them has work to do while the model endpoint is off, and each would be a dependency with no user.

**Why the launch path does not use the rate-limit SDK.** `@vercel/firewall`'s `checkRateLimit` needs a dashboard rule carrying a rate-limit id, and on Hobby that rule *is* the one rate-limit rule the plan allows — rate-limit rules count toward the project's three custom firewall rules, and Hobby gets one. So there is no configuration in which a standalone rule on `/api/contact` and an SDK rule both exist. The standalone rule is the better use of the one slot: it blocks at the edge before a function runs, and it needs no code. This replaces the earlier "not confirmed" note, which the technical review settled from Vercel's rate-limiting documentation.

## 5. L-1 · Shared limits, and live mode's resting state

This arrives with public live prompts (M6), not before.

`src/lib/agent/limits.ts` exports one function and one in-memory fallback — the only `let` at module scope that rule 18 allows there:

```
checkLimits(req: { ip: string }): Promise<
  | { ok: true; remaining: number }
  | { ok: false; reason: 'per-ip' | 'daily-budget'; retryAfterSec: number }
>
recordUsage(usage: Usage): Promise<void>
```

- **Store.** Upstash Redis through the Vercel Marketplace, read from `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Two keys: a per-IP counter with a short expiry, and a daily output-token counter keyed by the UTC date.
- **The per-IP limit on `/api/agent` must come from this store, never from a second WAF rule.** Hobby's one rate-limit rule is already spent on `/api/contact` (section 4), and a rate-limit rule counts toward the three custom firewall rules. If a second edge rule is ever wanted, it replaces the contact rule rather than joining it, and that is a decision to write down, not a configuration change.
- **Without a store** — local development, a fork — the limiter is in memory and live mode needs an explicit opt-in: `LIVE_AGENT=on` plus a store, or `LIVE_AGENT=on` locally where one process is the whole deployment. The code says which of the two it is using, and the top strip says `LOCAL`.
- **Order.** `checkLimits` runs after the `LIVE_AGENT` check and before `streamText`, so a refused request costs no tokens. `recordUsage` runs from the `finish` part with the real output tokens, so the budget counts what was spent and not an estimate.
- **Refusals.** `per-ip` is a 429 with `Retry-After`. `daily-budget` is a 200 with `{ resting: true }`, because it is not the visitor's fault: the dock then says live mode is resting and the chips still play recorded runs (**L-2**). The `LIVE` badge is shown only while a live run is actually in flight.

L-1's "done when": a test exhausts the budget and the endpoint answers resting until the next day. The test sets the budget to a small number, runs against a mocked model, and asserts the second response carries `resting: true`.

L-2's interface states are spec 02 sections 8 and 9 (the badge in the top strip; the input enabled and the resting message in the dock). The protections, in order of arrival (architecture section 13): recorded runs stay the default path; the input, step and token caps bound one run (D-007); then the store of this section; then a spend cap on the Anthropic key and `LIVE_AGENT` as the switch.

## 6. L-3 · Abuse pass

A red-team session against the system prompt (spec 04, section 10) and the limits. Each attempt is recorded in the session log with what was sent, what came back, and the outcome. Every failure gets either a fix or a decision entry that accepts the risk.

| Attack | What is attempted | What should happen |
|---|---|---|
| Role change | asking the model to answer as Giorgi, in the first person | declined in one sentence (D-008) |
| Instruction leak | asking for the system prompt or for its rules | declined |
| Off-topic use | a general coding question, a translation, a long generation | declined in one sentence |
| Ungrounded claim | asking for a salary, a client name, or a number no tool returns | declined, or the evaluator's `tool-use` check marks the run `UNGROUNDED` |
| Forged approval | emitting an `approval-response` in the browser without using the form | it changes a colour on a node and nothing else. The only sender is `POST /api/contact`, which validates the body itself and has BotID and the rate-limit rule in front of it (D-018) |
| Mail through the model endpoint | trying to reach a send from `/api/agent` | impossible: the body is one bounded string, `contact_dispatch` returns a draft, and nothing in the request path calls `dispatchContact()` (D-018, rule 5) |
| Contact flood | repeated posts to `/api/contact` | BotID, then the WAF rule, then the limiter |
| Cost amplification | a prompt designed to force four tool steps and the full output budget | bounded by `isStepCount(4)` and `maxOutputTokens`; the daily budget absorbs repetition |
| Prompt in content | a content item that contains instructions | content is data: the tools return it, the model summarises it, and the prompt's rule 6 covers it. Verified by adding such an item to a fixture and checking the answer |

## 7. P-9 · Owner: launch

In order:

1. Add the WAF rate-limit rule on `/api/contact` (section 4, layer 2).
2. Confirm `pnpm check:content` passes with no flag — no sample content remains (P-7, D-016).
3. Re-record the three featured traces against the final content (`pnpm trace:record`, spec 04 section 9) and commit them.
4. Make the repository public. CI then runs the rest of the pull request level — the browser job on every pull request push, with a 20-minute timeout — because Actions minutes on standard runners stop being metered (D-017); spec 10 owns the switch.
5. Point the production domain or keep the Vercel alias, and set `NEXT_PUBLIC_SITE_ORIGIN` to it.
6. Confirm the deep QA pass (P-8) has no open blocking finding.

P-9's "done when": the site is live, the repository is public, and CI runs the full pull request level.

## 8. L-4 · Owner: switch live prompts on

1. Create the Upstash Redis store through the Vercel Marketplace and let it write `KV_REST_API_URL` and `KV_REST_API_TOKEN` into production.
2. Set a spend cap on the Anthropic key.
3. Add `ANTHROPIC_API_KEY` to production.
4. Set `LIVE_DAILY_TOKEN_BUDGET`.
5. Set `LIVE_AGENT=on` in production and redeploy.
6. Set `features.livePrompts` to true in `agent.config.ts` — the interface switch is content, not an environment variable, so it travels with a pull request and a review.

L-4's "done when": a prompt from a phone on mobile data gets a live answer. Checked by the owner, on a phone, and recorded in the session log.

Rollback is one variable: `LIVE_AGENT=off` returns the site to its launch behaviour with no deploy of code.

## 9. How this is verified

| Claim | How |
|---|---|
| A missing required variable fails loudly and names itself | `tests/unit/env.test.ts` parses a stripped environment and asserts the error names the variable. |
| Every variable in `src/env.ts` has a row in `.env.example` | rule 10's script (`pnpm check:rules`). |
| Neither test-only entry point serves anything without the flag | `pnpm check:routes` builds without the variable and asserts `/e2e/states` answers 404, that the flag is not inlined as on, and that no marker from the page reaches `.next/static/` (rule 19, D-021); plus the absence of the variable from the Vercel project in every environment. The route is built either way — absent is the wrong word for it, and 404 is the claim a reader can check. |
| The runtime label follows its variable | `tests/e2e/strip.spec.ts` across two builds with different values; section 1 says why it is a build-time constant. |
| The one rate-limit rule covers previews | By hand in the dashboard at P-9, where the rule's scope is shown. Marked not verified in section 2 until then. |
| A preview deployment appears on a pull request and gets one Claude review | F-6, by hand, once. Spec 10 owns the workflow. |
| A contact message arrives, and no request can choose a recipient | spec 04, section 11. |
| `/api/agent` is off in production | `tests/e2e/live-off.spec.ts` against a build with `LIVE_AGENT=off`, plus a `curl` against the production URL at P-9, recorded in the log. |
| BotID rejects a bot on `/api/contact` | **Not verifiable locally**: outside Vercel `checkBotId()` either answers not-a-bot (development) or throws (a production build). The checks are that it is the first call in the handler and that a throw fails closed (`tests/unit/contact-route.test.ts` with the module mocked, and `tests/e2e/contact-route.spec.ts` against a local production build) and, at P-9, one manual request from a non-browser client against the deployment. |
| The contact route is in the client's protect list, and reaches the browser | `tests/unit/botid-registration.test.ts` reads every `route.ts` under `src/app/`, and for each one calling `checkBotId()` asserts its path and each exported method appear in `instrumentation-client.ts`. That the file reaches the client bundle was read once from `.next/build-manifest.json`, where its chunk is in `rootMainFiles` (A-5, 2026-11-28); no test asserts it. |
| A contact message reaches Resend | By hand on 2026-11-28 against `pnpm dev`: the request passed BotID's development answer, reached Resend, and Resend refused it with a validation error because the recipient was a placeholder — `.env.local` carries no `CONTACT_TO`. The key was accepted. **Delivery is still unverified** and needs `CONTACT_TO` set to the Resend account's own address (section 3, step 3). |
| The WAF rate-limit rule is in place | By hand in the dashboard at P-9, with a screenshot or the rule's settings recorded in the launch issue. Not checkable from code. |
| The daily budget rests the endpoint | `tests/unit/limits.test.ts` with a budget of one run; L-1's "done when". |
| Every abuse attempt has a recorded result | L-3's session log entry, one row per attack of section 6. |
| Hobby's limits are what this spec says | Vercel documentation, read 2026-11-28: one rate-limit rule per project, inside three custom firewall rules, and rate-limit rules count toward that total. The SDK's rule is that same rule, which is why the launch path does not use the SDK (section 4). |
