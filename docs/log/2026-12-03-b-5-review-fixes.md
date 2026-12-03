# 2026-12-03 — Batch b-5: fixes for the fallback review

An independent session ran `/code-review high` on batch b-5 (#146) and posted seven findings (comment 7378080207). This session wrote none of the batch and fixed all seven on `batch/b-5`, one commit each.

## What was done

1. **Context cards after an early run end** (`src/lib/run/selectors.ts`): after `run-start`, a passing `gate-result` and `run-error`, the seven context cards were left `active`. Assembling is now `active` only while the run is `running`, and `idle` once it has ended, as the gate card already was (§7.3). Spec 02 §7.5 gains the row; the status-values corpus gains the sequence.
2. **Approval before `run-finish`** (`src/lib/run/reducer.ts`): an `approval-response` while the run is still `running` is dropped and counted, because spec 03 §8.3 emits it only after `run-finish`. A denial now always finishes the run. Spec 02 §6's three `approval-response` rows say so.
3. **Answer during a later calling step** (`selectors.ts`): Answer is reached only by a step that finished for a reason other than `tool-calls`. Decided from the pinned v19 `running` boards (1440, 820, 390: step 1 only, Answer with no status), v18's `step()`, and spec 07 §4.2 ("Answer from the last step"). Spec 02 §7.1's sentence changes; D-039 records it.
4. **A retried tool** (`selectors.ts`): a call open during the run now wins over an earlier error on the same tool. No pinned board shows a tool error or a retry, so rule 7 decides it. Spec 02 §7.4's order changes; D-039 records it.
5. **The board drift test** (`tests/unit/status-values.test.ts`): it now reads statuses styled on the shared `.node` class and gives them to the kinds that carry `node` on the boards and have no `data-s` rules of their own, the context cards. A class styled by `data-s` that is neither a card kind nor shared fails the test.
6. **`LOOP_STEPS`**: deleted, with its test. Nothing in `src/` used it.
7. **Docs**: ARCHITECTURE §4's table (`running`, `finished`, `awaiting-approval`, `error`), spec 04 §2's refusal (`finished`), and spec 02 §7.4's `toolCardStatus(state, tool, config)`.

## How it was verified

- Each behavioural fix (1 to 4) has a test that failed with the fix stashed and the test in place, then passed with the fix: the context-card test (`active` where `idle` was expected), the mid-run approval test (the state changed where a drop was expected), the step-2 loop test (Answer `done` where `idle` was expected), and the retry test (`error` where `active` was expected).
- Finding 5 by mutation, reverted afterwards: appending `.node[data-s="waiting"]{…}` to `design/source/canvas/assets/v19-1440.css` failed "every cx status" with the new test and passed all 18 tests with the old one; appending `.tool--hitl[data-s="pending"]{…}` failed the unmapped-class test. The file was restored and `design:source --check` passed.
- `corepack pnpm check` (lint, format check, typecheck, 329 unit tests), `check:rules`, `design:source --check`, `design:tokens --check` and `build` all passed in the worktree. The pre-commit hooks ran on every commit.

## Not verified

- `test:e2e`, `test:design`, `check:content`, `check:routes`: not run. The batch adds no UI or route yet, so none of the changed selectors is on screen.
- CI on the pushed head: not run when this was written.
