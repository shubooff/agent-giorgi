# 2026-12-05 — A contact run cannot pass grounding (#248)

Branch `248-contact-grounding`, cut from `batch/b-24` at `88c90c2` (the status commit that opened the batch). Agent-runtime work, so the batch is reviewed with `/code-review high` and `/security-review` (D-034).

## What was done

- **The grounding contract (D-075, the issue's option 1, which the orchestrator preferred).** `get_about`'s output shows the ids `resultFacts` reports: a top-level `id`, `"about"` exactly when the story, the principles or the now line came back (null otherwise, enforced by the schema's `.superRefine`), and `id: "contact"` on the contact block. `resultFacts` now reads `get_about`'s source ids from those fields, so a `tool-result` can only report an id the model was shown. The citation grammar (`CITATION`, `src/lib/agent/evaluator.ts`) reads `[about]` and `[contact]` exactly, beside the five prefixed kinds. The contact card is built from the block's fields by name, so the block's `id` does not reach the card (its id stays `<callId>-<n>`).
- **Option 2 was not taken**: it would make the grounding check and the board disagree on what a run returned (one reader on purpose, spec 04 §6), and a contact answer would pass with no citation while the SOURCES line named `contact`. Nothing in the specs or code broke under option 1: the answer and think lines already drop a marker whose ids are the run's sources (D-046 item 2).
- **The missing draft.** Cause found in the prompt: instruction 8 said what `draft_contact` does and never when to call it, and instruction 3 ("call a tool before answering … how to reach him") was satisfied by `get_about` alone, whose config description ends "and how to reach him". Instruction 8 now opens "When the visitor wants to contact or reach Giorgi, call get_about for the contact section and draft_contact together", and instruction 4's examples add `[contact]`. The tool descriptions in `agent.config.ts` are unchanged (they are also what MCP serves). No prompt text outside `src/lib/agent/prompt.ts`.
- **MCP** (D-069): `get_about` over `/api/mcp` returns the same output, so its JSON gains the two ids. No trace stores a tool output, only `sourceIds`, which do not change; the MCP trace calls `get_skills`.
- **Documents**: D-075; spec 01 §1.9 and §4; spec 04 §6, §9 (the #248 note), §10 and §12; spec 05 §1.

## How it was verified

### Tests, written first

Each failed before the change (9 failing, run with `vitest run` over the four files) and passes after:

- `tests/unit/evaluator.test.ts`: `citedIds` reads `[about]` and `[contact]` exactly and not `[About]`, `[CONTACT]`, `[contacts]`, `[contact-form]`, `[about-me]` or `[contact](mailto:…)`; a contact-only `get_about` plus `draft_contact` run whose text cites `[contact]` is `verified` (`cited contact; all returned`); a story-only run cited `[about]` passes and one citing an unreturned `[contact]` fails. The uncited contact run (`1 id returned and none cited`) failed before and still fails, as it should.
- `tests/unit/tools.test.ts`: for all fifteen combinations of `fields`, the ids the output shows equal `resultFacts`' `sourceIds`, and `id` is `about` exactly when a non-contact section was asked for.
- `tests/unit/schema.test.ts`: the output refuses `id: "about"` with only the contact block, `id: null` beside the story, a contact block whose id is not `contact`, and one with no id.
- `tests/unit/system-prompt.test.ts`: instruction 8 carries the contact question and instruction 4 the `[contact]` example.

### Live runs

Against `LIVE_AGENT=on corepack pnpm dev` on `127.0.0.1:3000` in this worktree, the owner's key reached through a symlink to the main checkout's env file (approved by the owner on 2026-12-05 for this work; never read; the link was removed afterwards and never showed in `git status`). Posted with `curl -X POST -H 'Content-Type: application/json' --data '{"prompt":"…"}'` and read as NDJSON. Code at `2102bf8`. **Three model runs**, the brief's limit. Model `claude-haiku-5-5`. Nothing was recorded or committed from them.

| Run | Prompt | Gate | Calls (step 1) | `approval-request` | Eval | Steps | Run | Tokens in / out |
|---|---|---|---|---|---|---|---|---|
| 1 | How do I contact him? | pass (`matched: contact, him`) | `get_about {fields: ["contact"]}` → `sourceIds: ["contact"]`; `draft_contact {intent: "other"}` | yes, empty visitor fields | verified: schema `2 outputs and 2 cards re-parsed`; grounding `cited contact; all returned`; tool-use `1 tool result · a draft awaits a person`; completion `final reason stop · 2 / 4 steps · largest step 246 / 1200 tokens` | 2 | 3,312 ms | 3,883 / 468 |
| 2 | Who is Giorgi? | pass | `get_about {fields: ["story", "now"]}` → `sourceIds: ["about"]` | no | verified: grounding `cited about; all returned`; tool-use `1 tool result`; completion `… 2 / 4 steps · largest step 144 / 1200 tokens` | 2 | 2,088 ms | 3,615 / 198 |
| 3 | How do I contact him? | pass | `get_about {fields: ["contact"]}`; `draft_contact {intent: "other"}` | yes, empty visitor fields | verified: grounding `cited contact; all returned`; tool-use `1 tool result · a draft awaits a person`; completion `… largest step 386 / 1200 tokens` | 2 | 3,748 ms | 3,874 / 623 |

Run 2 is the case the bug hid behind: this time the model asked for the story and the now line only, so its one returned id was `about`, which no citation could match before this change; the recorded `about` trace passed only because that run also asked for the principles. Run 1's text quoted the address, the GitHub link and the availability line, cited `[contact]` and said the draft goes to Giorgi only once the visitor approves and sends it; run 3 said nothing had been sent.

### Checks

- `corepack pnpm check`: lint, format, type-check, 1,428 unit tests in 72 files, all pass.
- `corepack pnpm check:rules`: pass.
- `corepack pnpm check:content --allow-samples`: the config, 13 content items and the 6 committed traces validate unchanged.
- `corepack pnpm check:routes --build --port 3291`: every assertion ok.
- `corepack pnpm test:e2e`: 307 passed in 2.9 min (Chromium, flagged build, `next start` on 3100, the config's fixed port).

## Not done

- No trace recorded or committed; the recorder's refusal of `contact` and the contact chip's scripted sequence are unchanged (#174, D-074 item 3). Whether the chip should now play a recording is a decision of its own.
- Two contact runs are not a rate: the model may still skip the draft on some runs.
