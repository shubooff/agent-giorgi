### 2026-12-05 — S-2 · Security fixes from the runtime review (#116)

This session took S-2 on `116-security-fixes`, cut from `batch/b-19` at 383ee54 (S-1 merged). Spec 04 §11 gives S-2 the findings of the old runtime review (pull request #88) that sit outside the adapter, plus the tests for the adapter fixes S-1 made. Each finding below has a test, and each test was run once with its fix reverted and seen failing. S-3 (the evaluator) was being built in another session at the same time, so the adapter and its existing suites were not edited.

#### What was done

- **R2: the agent route cannot reach the mail function.**
  - `scripts/source-scan.mjs` is a hand-written lexer, needed because no parser is installed. It blanks comments, string and template text, and regular-expression bodies, keeping offsets. It reads every import form: `from`, bare, `export … from`, `export *`, dynamic, `require`, import-equals, and template specifiers. It resolves through `tsconfig.json`'s own `paths`, and returns what it could not resolve or follow rather than skipping it.
  - `tests/unit/agent-module-graph.test.ts` walks `src/app/api/agent/route.ts` and finds 25 files and four packages. It refuses:
    - a `dispatch` module or the contact route;
    - any package outside `@ai-sdk/anthropic`, `ai`, `server-only` and `zod`;
    - anything unresolved or non-literal.
  - Eighteen plants in a scratch tree each fail it. One is the review's own: a bare import of a relay. A control shows imports inside comments, strings and regular expressions are not read.
- **R4: a missing `CONTACT_TO` does not fail the agent route.** `tests/unit/agent-route-env.test.ts` mocks nothing. Each case resets the modules, stubs the environment with `CONTACT_TO` unset, and imports the real route. It covers:
  - the switch off;
  - the switch unset;
  - the switch on with `VERCEL_ENV=preview`;
  - the switch on with no key.

  Each answers 503 `live-off` with its own message. `src/env.ts` already had the fix from B-2 and is unchanged.
- **L1: the matchers of rules 4, 5 and 18.** `scripts/check-rules.mjs` now reads code through the lexer, and each fix comes with the review's planted case as a fixture.
  - **Rule 4** gains a walk from every `'use client'` file. It follows value imports, including `import { type X }`, which `verbatimModuleSyntax` keeps. A reached file that imports the SDK is reported, naming the island. Fixture: `04-ai-sdk-import/` gains `src/lib/agent/live-source.ts` (the plant) and `inline-type.ts`, reached from a `RunPlayer.tsx`.
  - **Rule 5** checks four things:
    - `resend` is imported in any form by `dispatch.ts` only;
    - `dispatchContact(` is called by the contact route only;
    - there is no `fetch(` or `new URL(` of an absolute URL literal anywhere under `src/` (the `src/lib/agent/` exemption is gone);
    - no recipient is taken from a parsed input inside the sender.

    Fixture `05-direct-send/`, with the `results.ts` fetch plant.
  - **Rule 18** reports, at module scope (by brace depth, at any indentation) under `src/lib/` and in route files:
    - a `let` or `var`;
    - a `const` that starts as an empty mutable collection, unless it is typed read-only.

    `src/lib/replay/player.ts` is exempt (D-043), but only while no route reaches it. Fixture `18-module-state/`, with the `PLANTED_CACHE` plant.
- **Rule 1, the parser check.**
  - It reports `as any`, `as unknown as`, `<any>` and `satisfies any` in TypeScript under `src/`.
  - A route handler that reads its body must parse it with `<Name>Schema.parse(`/`.safeParse(` of a schema exported from `src/lib/schema/`. Guards may come first, so the spec's "first statement" wording changed.
  - Fixture `01-no-any/`. `allowed/` gains a clean case for each rule: a guarded route, the sender with `require("resend")`, the contact route, an island reaching an `import type` module, read-only sentinels, and the player.
- **L2, L3, L4, L6: the adapter's fixes, tested.** `tests/unit/live-adapter-findings.test.ts` drives the real `runAdapter` with the SDK's mock model and real `streamText`, or with parts fed directly.
  - **L2:** the schema refuses an over-long text and input; a 2,500-character text becomes 1000 + 1000 + 500 and joins back; a 5,000-character input is echoed as `null` and the run finishes.
  - **L3:** the emitter refuses after `run-finish` and after `run-error`; the adapter stops reading at the first part after the end (it pulls 3 of 6 parts).
  - **L4:** a ledger holding a dropped call; the kept result and the failed call each keep their own duration and message.
  - **L6:** nine scripted and five fed runs, including a second `finish`, an error after it, text after it, and a step after it. Each ends `eval-result`, `run-finish`, with one terminal event and contiguous `seq`. Failing runs end on `run-error` alone, and every `FIXTURE_NAMES` stream has exactly one terminal event, last.
- **L3 and L6 at the route, with the evaluator.** S-3 merged into `batch/b-19` (9e2fb86) while this was open, and the branch merged it. `tests/unit/agent-route-terminal.test.ts` runs the real route, evaluator, adapter and ledger:
  - over five scripted model runs, with the real `streamText`;
  - over four streams with parts after `finish`, handed to the route by a replaced `streamText`, because a real provider cannot be made to send them.

  Each body ends `eval-result`, `run-finish`, with one terminal event; the hostile ones carry no late text or step.
- **Specs.**
  - Spec 04 §11 has a Status column for every finding. §12 names the new test files. §2 step 1 says what R4 means now.
  - Spec 00: the rows for rules 1, 4, 5 and 18 are updated, and §4.1 and §4.3 name the lexer.
  - The route's header comment points at the R2 test.

#### How it was verified

Every finding's test was seen failing with its fix reverted in the working tree, then passing with the fix restored. A file comparison confirmed each restore.

| Finding | Test | Reverted to | What failed |
|---|---|---|---|
| R1 (S-1) | `agent-route.test.ts`, the deployed guard | not reverted here; S-1's own test, which still passes | — |
| R2 | `agent-module-graph.test.ts` | the archived walk's regular expression, `(?:from\s*\|import\s*\(\s*)["']…["']` | 14 of 21, the bare-import plant among them |
| R4 | `agent-route-env.test.ts` | `CONTACT_TO: z.email()`, required | 4 of 4 ("Invalid server environment") |
| L1, rule 4 | `rules.test.ts`, `04-ai-sdk-import/` | the client-reachability walk removed (the archived folder carve-out alone) | the folder's test |
| L1, rule 5 | `rules.test.ts`, `05-direct-send/` | the archived `src/lib/agent/` exemption on the fetch clause | the folder's test |
| L1, rule 18 | `rules.test.ts`, `18-module-state/` | the archived matcher, `let`/`var` at column 0 only | the folder's test |
| rule 1 | `rules.test.ts`, `01-no-any/` | the body-parse clause disabled | the folder's test |
| L2 | `live-adapter-findings.test.ts` | no splitting of long text; the long input echoed as is | 2; 1 |
| L3 | the same | the emitter's terminal guard removed; the adapter's read-loop guard removed | 1; 1 |
| L4 | the same | the ledger matched by order instead of `toolCallId` | 1 |
| L6 | the same | `run-finish` written before `eval-result` | 16 |
| L6, route | `agent-route-terminal.test.ts` | `run-finish` written before `eval-result`; the route's `evaluate` removed | 9 of 9; 9 of 9 |
| L3, route | the same | both terminal guards removed (either alone is caught by the other, so the route test is silent) | 4 of 4 |

These ran on the final code, after merging `origin/batch/b-19` (9e2fb86, with S-3), in the worktree, on Node 24:

- **`corepack pnpm check`**: lint, format and typecheck clean; 969 unit tests pass in 51 files.
- **`corepack pnpm check:rules`**: rules 1, 2, 4, 5, 7, 8, 9, 10, 11, 12, 13, 15, 16, 18, 19 and 22 pass on the repository.
- **`corepack pnpm build`**: passes.
- **`corepack pnpm check:routes --build --port 3561`**: 11 of 11.

#### Not verified

- No live run against the model; nothing here needed the key.
- The lexer was checked on this repository and the planted cases only. Syntax this code does not use is untested: JSX text containing `/` or quotes, decorators, and a regular expression after `)` of an `if`. A wrong guess hides an import inside a literal; the R2 walk's non-literal and unresolved lists are the backstop.
