# 2026-12-03 — B-5 · Tools and the answer-card registry

Issue #98, spec 01 §1.7, §1.9, §4 and §7, spec 04 §4, §5 and §8 (the module boundary of the mail function), D-003, D-018, D-029. Ported from `archive/a-agent-runtime` (`src/lib/agent/tools.ts`, `results.ts`, `blocks.ts`) and adapted to the v18 tools and cards.

## What was done

- `src/lib/agent/tools.ts`: `getAbout`, `getSkills`, `getProjects`, `getRoles` and `draftContact`, pure functions over the content registry. Each parses its input and its output with `toolSchemas`. `get_about` joins the about item with `config.links` for the contact section; `get_skills` matches an area exactly, ignoring case; `get_projects` filters by id and by a case-insensitive substring of the role, and puts the detail or the summary in `text`; `get_roles` filters by a case-insensitive substring of the title; proof titles come from the registry's projects. `draftContact` returns `{ draft: { intent, name: '', email: '', message: message ?? '' } }` and imports nothing that can send. There is no `getLab` (D-029).
- `src/lib/agent/results.ts`: `resultFacts(tool, output: unknown)`, which parses the output with the tool's schema and returns the summary in words, the count and the content ids, or `null` when the output does not parse.
- `src/lib/agent/cards.ts`: `cardsFor(tool, output, { callId })`, one pure builder per `ToolName` in a mapped-type map, card ids `<callId>-<n>` from 0, no card from an empty result.
- No AI SDK `tool()` wrappers: those are S-1's `live-tools.ts` (spec 04 §4).
- Spec 01 §4 now states `resultFacts`' signature and its `null`, the `sourceIds` each tool reports, what each about card cites, that `get_lab` already has a builder and a reader, and that `cardsFor` leaves re-parsing to the evaluator.

## How it was verified

- Unit test: `tests/unit/tools.test.ts` — each tool with a valid input returns an output its schema accepts and matches the registry; filters (exact area ignoring case, unknown area empty, project id and role substring alone and together, detail versus summary, role title substring); each input schema rejects invalid inputs, including a `to`, `email` or `name` on `draft_contact`; `get_lab` is `later`, absent from `modelTools`, and `tools.ts` exports no `getLab`; `draftContact`'s module graph (relative and `@/` imports, followed transitively from the file on disk) reaches no `agent/dispatch.ts` and no `resend`. The walker was checked by hand once by planting `src/lib/agent/dispatch.ts` and an import of it in `tools.ts`: the test failed naming the file; both were removed.
- Unit test: `tests/unit/cards.test.ts` — every card from every tool parses against `AnswerCardSchema`, its `sourceIds` are a subset of `resultFacts(…).sourceIds`, ids are `call-7-0…`; the about cards cite as spec 01 §4 says; a lab card from a fixture row; the draft card cites nothing and is not a sample; empty results build no card; a mixed sample flag follows the row; summaries in words; `resultFacts` returns `null` for outputs the schema refuses.
- `corepack pnpm check` (lint, format, typecheck, 161 unit tests) and `corepack pnpm check:rules` pass, on branch `b-5-tools-and-cards` from `origin/batch/b-4` at `ff9bc12`.

## Not verified

- `corepack pnpm build` was not run: no route imports `src/lib/agent/` yet, so the build's module graph is unchanged.
- No design boards were run: this task has no UI.
- The tools have not run inside the AI SDK or over MCP; S-1 and spec 05's task wire them.
