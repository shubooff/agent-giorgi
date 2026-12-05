# 2026-12-05 — The scripted contact sequence with the real gate and evaluator (#174)

Branch `174-contact-sequence`, cut from `batch/b-20` at f9f7266 (S-4 merged, S-3 in `main`). S-5 (`dispatchContact`, `POST /api/contact`) was being built by another session at the same time; nothing under `src/lib/contact/` or the `/api/contact` route was touched.

## What was done

- **`src/lib/replay/contact-sequence.ts`**: `contactSequence(config, { now?, today? })` builds spec 03 §8.1's nine events. `run-start` takes the contact chip's query (the featured query `draft_contact`'s config names); `gate-result` is `gate()` over its prompt; `context-ready` counts the trimmed prompt and the built tools; the call is `draft_contact` with `{ intent: 'question' }` and the `approval-request` carries what `draftContact()` returns for it; `step-finish` and `run-finish` carry no usage number; `eval-result` is `createEvaluate(config limits)` over no cards, no text, a ledger holding the tool's output and one step that stopped with no token count. `seq` and `atMs` come from the live endpoint's own `createEmitter`, so the offsets are measured as each event is written (2 or 3 ms in all). A gate refusal ends the run at `run-finish` with `steps: 0`, as the endpoint does. The result is parsed with `TraceSchema`; its envelope has the config's model id, the build's date and no `sample` flag.
- **Where it runs.** The module imports `server-only`. The gate reads the registry's topic words and the tool reads the registry, so on the client it would ship the content and the config. Rule 4 would not catch that: a probe that imported `gate`, `evaluate` and `contactSequence` into `RunPlayer.tsx` (reverted at once) still passed `check:rules`, because neither the gate nor the evaluator reaches `ai` (the evaluator's import from the adapter is `import type`). So `page.tsx` (now `async`) awaits the sequence while `/` prerenders and passes the trace to `RunPlayer` as `contactRun`. In the unflagged build the trace is in the page's own payload (`.next/server/app/index.html`) and nowhere in `.next/static/`.
- **`RunPlayer`**: `playQuery` plays `contactRun` at once for its query id (ticket taken, carry written, meta `{ kind: 'scripted' }`), so the contact chip, the `draft_contact` card and `Start again` play it in every build and the badge reads `REPLAY · scripted`. Every other query loads as before.
- **`QUERY_FIXTURES`** no longer names `contact`.
- **`contact-run` is kept and corrected** as the sequence written down. Its call input is now `{ intent: 'question' }` (the `{}` the S-3 log noted as refused), and its four eval details are the evaluator's own. The gate's were already equal. Offsets stay 0 to 4, so the lanes snapshot is unchanged. The sheet keeps playing it through the state route, and so do the unit tests. `tests/unit/helpers/runs.ts`'s in-code contact run got the same valid input.
- **Tests.**
  - `tests/unit/contact-sequence.test.ts` (10 cases): the trace parses in the table's order and reduces to `awaiting-approval`; the query, prompt, model and tool count come from the config; `gate-result` equals `gate()`; the call input parses with the tool's schema and the draft is `draftContact()`'s; `eval-result` equals `evaluate()` over the events; no usage field is a number; `atMs` follows an injected clock and `totalMs` lies between the verdict and `run-finish`; the date; a refused prompt ends at the gate; and `contact-run` equals the sequence apart from `atMs` and `totalMs`.
  - `tests/unit/rule-24.test.ts` now ties `contact-run` to the gate and the evaluator too.
  - `tests/unit/run-player.test.ts`: the contact query plays the trace in hand with no fixture table, writes the `scripted` meta and stamps only the play number; another query still fails without a recording; the contact replay keeps its carry; and the failed-load carry case now uses a query that can fail (`projects`).
  - `tests/e2e/contact.spec.ts`: the e2e case where `Start again`'s trace load was answered 500 is gone, because the contact run loads nothing. In its place, the contact chip fetches no `/e2e/fixtures/` path and the badge reads `REPLAY · scripted`.
- **Docs.** Spec 03 §1 (the source table, `QUERY_FIXTURES`, the contact exception), §4 (the tool card), §8.1 (the table's rows 4, 5 and 7, the emitter, the refusal path, where it runs, `contact-run`), §9.1 (`contact-run`'s row) and §10 (the sequence's row, the #190 row). D-057 item 3 carries an amendment paragraph.

## How it was verified

All in the worktree on 2026-12-05.

- `corepack pnpm check`: lint, format check, type-check and 1146 unit tests in 57 files, all passing. `corepack pnpm check:rules` passes.
- `corepack pnpm build`, unflagged, succeeds with `/` prerendered. The trace's events are in `.next/server/app/index.html`, with `atMs` 0 to 2.
- `corepack pnpm check:routes --build --port 3643`: all checks pass, plus one note, including that no fixture name reaches `.next/static/`.
- A flagged build (`NEXT_PUBLIC_E2E=1`, origin `http://127.0.0.1:3642`). Playwright ran against it on port 3642 from an untracked copy of the config with the port changed and `reuseExistingServer: false`, deleted afterwards.
  - `contact`, `ask`, `drawer`, `states` and `replay` specs: 102 passed, including every contact case and the new one.
  - The whole suite: 261 passed and 5 failed. The 5 were all in `mcp-tab`, because Playwright ran without the build's origin in its environment: the expected install command said port 3100, the page said 3642. The S-4 log saw the same. Run again with `NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:3642`, `mcp-tab` passed 8 of 8.

### After merging S-5

S-5 (#223) reached `batch/b-20` while this pull request was open. `origin/batch/b-20` was merged in (a merge, not a rebase). There were two conflicts:

- **Spec 03 §10:** S-5's contact-flow row was kept, and so were this task's sequence and carry rows.
- **The contact e2e header:** both texts were kept.

Re-run on the merged tree:

- `corepack pnpm check`: 1213 unit tests passed.
- `corepack pnpm check:rules` passed.
- A new flagged build, then the `contact`, `ask`, `drawer`, `states` and `replay` specs on port 3642 with the build's origin: 102 passed. That includes S-5's BotID stand-in cases and the case that reaches the build's own route.
- `corepack pnpm check:routes --build --port 3643` passed.
- The whole e2e suite was not re-run after the merge.

## Not verified

- The design suite was not run. No board shows the contact run or the draft card (`design/manifest.ts` names no contact region, D-057), and the boards' fixtures did not change.
- `server-only` turning a client import of the module into a build error was not tried. That is Next.js's behaviour, as `src/env.ts` relies on.
- No model call was made and nothing was sent.
