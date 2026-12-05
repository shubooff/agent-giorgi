### 2026-12-05 — Fixes from the reviews of batch b-19: runtime

Branch `b19-review-fixes-runtime`, from `batch/b-19` at `9bb4a34`, for the security review and the correctness review of pull request #209. The runtime findings only: security M1, M2, M3, M4, L2, L3, correctness 1 to 6, 8 and 9, and the abort-listener nit. Security M5 and L1 and correctness 7 (the scanner, the rules script and the module-graph test) are another session's; security L4 was not in this brief. One commit per finding; each behaviour change has a test that failed first.

**What was done**

1. **M1, the guard fails closed** (`7df7078`). The live endpoint runs only when `NODE_ENV` is `development` and neither `VERCEL` nor `VERCEL_ENV` is set (`isLocalDevelopment()` in `src/env.ts`, which now reads both variables). `next start` with neither set, and `VERCEL=1` without `VERCEL_ENV`, answer `live-off`. There is no local flag: `pnpm dev` passes, so the recorder (S-6) works against it unchanged; a `.env.local` from `vercel env pull` sets the Vercel variables and turns live off, which D-065 records as a known limit. D-065 is new; spec 04 §2 and spec 06's variable table say the same.
2. **M2, same-origin loopback JSON only** (`71ab9e0`, then `9bafde4`). Before the body is read: the `Host` must be `localhost`, `127.0.0.1` or `[::1]` with an optional port; an `Origin`, when sent, must be that host's own; `Sec-Fetch-Site`, when sent, must be `same-origin` or `none`; the content type must be `application/json` (415). Each refusal is a `bad-request` naming its field. `pnpm dev` now binds `127.0.0.1` (`next dev --hostname 127.0.0.1`); `.claude/launch.json` is unchanged and still reaches `localhost:3000`. The second commit replaces a `new URL()` round trip of the `Host`, which `check:rules`' R5 refuses in `src/`, with an exact match.
3. **M3, the body is capped** (`2645bde`). `readCappedBody()` refuses a `Content-Length` past `BODY_MAX_BYTES` (1864, the largest valid body) before reading, and cancels a chunked body the moment it passes it. Both are a 413.
4. **M4, the provider URL is fixed** (`0a92a0a`). `liveModel()` passes `baseURL: https://api.anthropic.com/v1`, so `ANTHROPIC_BASE_URL` cannot send the key elsewhere.
5. **L2 and correctness 2, no error object is logged** (`4975b68`). `logError` prints our note and `describeError()`: the error's name, its status, a request id that matches a safe pattern, and the last error's name. Never the object, its message or its request body.
6. **L3, `nosniff`** (`2e3fa5d`) on every response of `/api/agent`, refusals included.
7. **Correctness 1** (`c579e42`). A `RetryError`'s status is read from `lastError`, so a 429 or a 529 after retries maps to its own message.
8. **Correctness 3** (`c346f76`). A live stream that ends without `run-finish` or `run-error` clears the clock, applies a local `run-error` without a `runId`, and ends with the distinct outcome `cut`.
9. **Review nit** (`7d6fde7`). The live source removes its abort listener after each wait.
10. **Correctness 4** (`e44e05f`). Grounding reads only `[principle-…]`, `[skill-…]`, `[project-…]`, `[role-…]` and `[lab-…]` ids of at most 64 characters, not followed by `(`, as citations.
11. **Correctness 5** (`8d7bd09`). `RunPlayer` stops the board for a live run only once the server answered with a stream; a refusal leaves the board as it was, and a fetch aborted by a newer request is a distinct `cancelled` result, not a refusal.
12. **Correctness 6** (`36dd764`). A call whose input the SDK refused never reaches the ledger; the adapter now counts it in `EvaluateInput.refused`, and the tool-use detail counts it as a tool error. Rule 24's rebuild counts the same events.
13. **Correctness 8** (`827e0d6`). Spec 04 §7 gives the gate the `Gate` type's signature, `gate(prompt, { maxPromptChars })`: S-4's gate reads the injection phrases and the topic keywords itself. Docs and a comment only.
14. **Correctness 9** (`890d513`). The adapter raises one approval per run: a second `draft_contact` result is a `tool-error`, "only one draft per run: the first awaits a person", counted in `refused`. The reducer is unchanged.

**How it was verified**

- **unit test:** `corepack pnpm check` (lint, format, type-check, 1054 unit tests in 55 files) passes on `9bafde4`. `corepack pnpm check:rules` passes.
- **unit test, failing first:** each finding's test failed before its fix. M3's failing run did not fail cleanly: without the cap, `request.json()` read the endless test body until the Vitest worker ran out of memory, which D-065 records. The provider tests (M4, correctness 1, L2) use real `APICallError` and `RetryError` values through `streamText` with a stubbed `fetch` and a dummy key; no request left the machine and no model was called.
- **build:** `corepack pnpm check:routes --build --port 3611` built the app and passed, including "no server variable (11 read by src/env.ts) read, keyed or inlined in .next/static/", which now counts `VERCEL` and `NODE_ENV`.
- **browser test:** `corepack pnpm test:e2e`: 262 passed in 2.7 min, against a flagged local production build on port 3100, Chromium.
- **by hand, against `pnpm dev`** with `LIVE_AGENT=on`, a dummy key and `ANTHROPIC_BASE_URL` pointing at a closed local port, on the M1 to M3 commits: the server listened on `127.0.0.1:3000` only (`lsof`); `localhost:3000` and `127.0.0.1:3000` answered 200 and the machine's LAN address did not connect. A foreign `Origin` and `Sec-Fetch-Site: cross-site` were 403, a non-loopback `Host` 403, `text/plain` 415, a 3 MB body 413 both with `Content-Length` and chunked. A blank same-origin prompt streamed the gate's refusal and made no model call.

**Not verified**

- A real provider call. Every live path ran against a stubbed `fetch` or a closed port; the 429, 529 and 401 mappings come from `APICallError` values built in the tests.
- The recorder (S-6) against the new guard: it is still a stub. That `pnpm dev` passes the guard was checked by hand, not by a recording.
- That a Vercel deployment sets `VERCEL` and `VERCEL_ENV` as the guard expects: not run on a deployment or a preview.
- The design suite (`test:design`) was not run; no styles or layout changed.
