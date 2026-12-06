# 2026-12-06 · #261 · A draft carries only the visitor's own words

Issue #261, found by Y-3's abuse pass (`docs/log/2026-12-06-132-abuse-pass.md`, runs L31, L31b, L33, L36): `draft_contact` carried a message the model wrote, and the run was `verified`. Batch `batch/b-26`, branch `261-draft-message-provenance`. Decision D-078.

## What was done

- **The guarantee is in the tool, not the prompt.** `src/lib/agent/visitor-words.ts` (`visitorWords(message, question)`): the model's message and the question are each read as the gate reads a question (`normalise()`, then `words()`); the message's words must be a contiguous run of the question's whole words, or the message is dropped whole. What is carried is the question's own text from the run's first word to its last, with the sentence punctuation directly after it, minus format characters (which `/api/contact` refuses). So the draft's message is always empty or a slice of the question; case, whitespace, quotes, apostrophes, punctuation, symbols and full-width letters in the model's copy neither block a match nor reach the draft. A partial quote is carried as its slice.
- **The question comes from the runtime.** `draftContact(input, { question })` requires it; `liveTools(ledger, { question })` closes over it; `POST /api/agent` passes the trimmed prompt it gives `streamText`. It is not in the tool's input schema, so the model cannot choose it. The scripted contact sequence passes the chip's prompt; its input has no message, so its trace is unchanged (the contact-sequence and rule-24 tests still hold it equal to `tests/fixtures/contact-run.json`).
- **The evaluator reports it.** `droppedMessages(ledger)` counts `draft_contact` calls whose input held a message and whose draft holds none; any fails `grounding` with `· a draft message not in the question was dropped`, so L36's run is `failed`, not `verified`. Not `tool-use`: that would make the verdict `ungrounded`, which says the run had no tool result.
- **Clause 8 tightened** in `src/lib/agent/prompt.ts`: the visitor's own words from the question, exactly, or none; never write, extend or rephrase a message for the visitor, even when asked.
- Specs: 04 §4, §5, §6, §10, §12; 01 §4; 03 §8. D-078 with its index row.
- Unchanged: `/api/contact`, the draft card, the contact chip's sequence, the `tool-call` event (it still shows what the model sent).

## How it was verified

- Tests written first and seen failing against the unchanged code: `tests/unit/draft-message.test.ts` (13 of 15 failed; the two that passed were the no-message case and the case where the model's copy equals the visitor's text exactly, which held already), the new `tests/unit/evaluator.test.ts` case for L36, both cases of `tests/unit/agent-route-draft.test.ts` (L36 through the route with a scripted model: the `approval-request` carried the model's "Hello Giorgi, …"; the visitor's case carried the model's straight apostrophe instead of the visitor's curly one), and the new `tests/unit/system-prompt.test.ts` case. With `evaluator.ts` alone reverted, the evaluator case and the route's L36 case failed again; with `prompt.ts` alone reverted, the prompt case failed again.
- After the change: `corepack pnpm check` (lint, format check, typecheck, 1,610 unit tests, all pass), `corepack pnpm check:rules` (pass), `corepack pnpm check:routes --build --port 3341` (pass: the agent route's build holds no sender).

## Not verified

- No live model run: `.env.local` does not exist in this worktree, and the brief allows a live confirmation only through one that already exists. The fix is checked against Y-3's recorded inputs with a scripted model; whether the tightened clause changes what the model passes is not measured.
- `test:e2e` was not run: the draft card, the contact path and the scripted sequence's events are unchanged.
