# 2026-12-01 — B-3 · Contracts v2

Issue #96, spec 01 §1. The Zod schemas for the v18 design, written over the ones ported from `archive/batch-m1`.

## What was done

- `src/lib/schema/` is now `shared`, `config`, `content`, `request`, `card`, `event` and `tool`, re-exported by `index.ts`. The graph's config, URIs, node slugs, statuses and the old ADR, case-study, stack and GitHub shapes are gone; `block.ts` became `card.ts`.
- The config carries tools, context cards, gate lists, featured queries with follow-ups and MCP calls, commands, features and model limits, with the seven cross-field checks of §1.3.
- The five content kinds, with ids that carry their kind.
- The event union v2: fifteen variants, `tool` in place of `nodeSlug`, `gate-result`, `context-ready`, `step-start` and `step-finish` (with `cachedInputTokens`), `tool-error.durationMs`, the 4,096-character cap on `tool-call.input` and the 1,000-character cap on `text-delta`, and the nullable fields of §1.5. The gate and evaluator verdicts must follow their checks.
- `TraceSchema` checks the order of §1.5 and §1.6: gate then context in a web run, steps counting up and closed, `eval-result` then `run-finish`, the step count, the four events of an MCP run, results naming earlier calls, blocks following their results, nothing after the terminal event, no `approval-response`.
- Nine answer-card kinds, each with `sourceIds` and `sample`; request bodies with the lenient `ContactDraftSchema` beside the strict `ContactRequestSchema`; inputs and outputs of the six tools in `toolSchemas`.
- `check-rules.mjs` gained rules 12 and 13, read from comment-stripped text, with fixtures `12-duplicate-type/` and `13-loose-object/` and new control files in `allowed/`.
- Spec fixes, each found while implementing: the `tool-call.input` refinement as written throws on `undefined`; a card id of `<callId>-<n>` does not fit in 64 characters when the call id does; `draft_contact` has no `itemCount`; spec 00 named content ids `<kind>-<nnn>`; spec 02 named `RunFinishUsage`. The additions to the trace and card checks are written into spec 01.

## How it was verified

- Unit test: `tests/unit/schema.test.ts`, 69 tests, a valid and an invalid case for every schema, every event variant and card kind, each nullable field, each cap and each cross-field check, plus a type-level test (`expectTypeOf`) that the union's `type` values are spec 01's fifteen and two `@ts-expect-error` status cases.
- Unit test: `tests/unit/rules.test.ts` over the new fixture folders.
- `corepack pnpm check` (lint, format, typecheck, 96 unit tests), `corepack pnpm check:rules` and `corepack pnpm build`, all passing locally on branch `b-3-contracts-v2` from `origin/batch/b-2` at `b00f0af`.
- `z.record` with a value union and refined members of a discriminated union were run against the installed `zod@4.6.7` in a scratch script before use.

## Not verified

- `pnpm build` passing says nothing about the schemas: nothing in `src/app/` imports them yet. B-4's registry is the first build-time consumer.
- Rules 12 and 13 match text, not the syntax tree: `oxc-parser` is not a dependency. A schema imported under another name, or built from a variable object, is still a review item.
