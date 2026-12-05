# 2026-12-05 — S-5 · Contact dispatch and the contact endpoint (#119)

Branch `119-contact-dispatch`, cut from `batch/b-20` at 06d7358, in the worktree `.claude/worktrees/119-contact`, installed with `--ignore-scripts`. S-4 (the input gate) was built beside it in another session; this branch does not touch the gate.

## What was done

- **Packages.** `resend` 6.41.0 and `botid` 1.5.14, added with `corepack pnpm add --save-exact --ignore-scripts`, as the orchestrating session approved. `resend` 6.42.0 was the latest but had been published under a day before (2026-12-04 20:54 UTC), so 6.41.0 (2026-11-27) was taken. The registry's maintainers and repositories were checked (resend: `resend/resend-node`; botid: `vercel/botid-package`, published by Vercel's release bot). No install, preinstall or postinstall script in either package or in `postal-mime`, `standardwebhooks`, `fast-sha256` or `@stablelib/base64`; `standardwebhooks` has a `prepare`, which a registry install does not run. `pnpm-workspace.yaml` was not changed.
- **`dispatchContact(input, { requestId })`** (`src/lib/agent/dispatch.ts`): strict parse; the recipient from `env.CONTACT_TO` only, re-checked with `z.email()` (L5); the labelled mock without a key; Resend's test sender with the visitor in `Reply-To`; the provider's URL and user agent pinned; a ten-second deadline; the provider's text never returned or logged. Returns `{ outcome, response }`.
- **`POST /api/contact`** (`src/app/api/contact/route.ts`): the server table, then BotID with `isDevelopment` from `isLocalDevelopment()`, failing closed when the check cannot run or `OVERRIDE_BOTID_SERVER_URL` is set; then `checkContactRequest()` (`src/lib/agent/contact-guard.ts`: same `Origin`, `Sec-Fetch-Site`, JSON), the body read through `readCappedBody()` at 8,896 bytes, `JSON.parse`, the strict schema, and the sender. Every answer is a `ContactResponse` with `no-store` and `nosniff`.
- **`src/instrumentation-client.ts`** registers `/api/contact` (POST) with `initBotId`.
- **The card's target.** `Board` passes `CONTACT_PATH` in every build; `ContactTarget` is a path or null; `TEST_CONTACT_TARGET` and `?contact=endpoint` are gone.
- **`OVERRIDE_BOTID_SERVER_URL`** is a row of the server table and of `.env.example`, read only so the route can refuse it.
- **Rule 5's script** allows `http://` and `https://` in the guard and `https://api.resend.com` in the sender, each with a reason.
- **Rate limit:** none in code. Spec 06 §4 and D-014 put the one rate-limit rule in the WAF at W-8.
- Specs 03 (§8.4, §10), 04 (top, §8, §11 L5, §12) and 06 (§1, §4, §9); D-066.

## How it was verified

All on this branch, on 2026-12-05, with no `.env.local` in the worktree, no provider key and no real send.

- `corepack pnpm check`: lint, format check, typecheck and 1,156 unit tests in 60 files. New: `tests/unit/dispatch.test.ts` (20), `tests/unit/contact-route.test.ts` (40), `tests/unit/botid-registration.test.ts`, `tests/unit/contact-module-graph.test.ts`; `resend` and `botid/server` mocked, the environment module real, `fetch` stubbed to fail.
- Two mutations, each reverted: an import of the sender planted in `src/lib/contact/endpoint.ts` failed the module-graph test, and a disabled origin check failed five route tests.
- `corepack pnpm check:rules`: every rule passes.
- `corepack pnpm check:routes --build --port 3632`: passes; the built `/api/agent` holds no `resend` and no sender, and the server variables (now twelve) do not reach `.next/static/`.
- `tests/e2e/contact.spec.ts` (10 tests) against a flagged `next start` on port 3100: all pass. They serve a stand-in for BotID's challenge script; the 200 test asserts the `x-is-human` header on the request; one approve reaches the built route unintercepted and gets 503 "The bot check could not run", shown as `Not sent`. The other e2e specs were not run in this session; none of them posts to `/api/contact`.
- By hand, `curl` against `next start` on port 3633 (unflagged build): `GET` and `PUT` are 405; a same-origin JSON `POST` is 503 with `no-store`, `nosniff` and the bot-check line.
- By hand, `curl` against `next dev` on port 3634 with `CONTACT_TO=probe@example.test` in the process environment and no key: a same-origin `POST` is 200 `mocked`; no `Origin` and a foreign `Origin` are 403; `text/plain` is 415; a body with `to` is 400 naming `to`; a 20 KB body is 413. The log lines name the request id and the outcome only.

## Not verified

- **A real send.** The owner's `RESEND_API_KEY` and `CONTACT_TO` are not in this session. The steps are in the pull request.
- BotID on a deployment (W-8), and that Vercel's `Host` matches the page's `Origin` on a preview.
- The design suite was not run: no board shows the draft card (D-057), and the card's look did not change.
