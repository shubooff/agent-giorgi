# 2026-12-01 — B-4 · Content registry and sample content

Issue #97, spec 01 §1.3, §1.6, §2, §3 and §5. Ported from `archive/batch-m1` (`src/lib/content/`, `scripts/check-content.mjs`, `agent.config.ts`, the tests) and adapted to the v18 contract.

## What was done

- `agent.config.ts`: identity (sample), evaluator, repository and GitHub link, model limits, the six tools (`get_lab` `later`/`later`, `draft_contact` `mcp: never`), the seven context cards in v18 order, spec 04 §7.3's proposed gate lists, the seven featured queries of §3 with v18's follow-ups, the five commands of D-031, and the feature switches (`livePrompts: false`). It parses itself with `AgentConfigSchema` at module load.
- `src/lib/content/`: `load.ts` (`parseOrThrow`, `parseContentEntries`), `modules.ts` (the glob), `build.ts` (`buildRegistry` with the cross-reference checks, the stable order, `byId` over items, principles and the contact block, the tool lists, derived topic keywords, `hasSamples`), `traces.ts` (`traceProblems`, the registry-aware trace checks) and `registry.ts`.
- `content/`: one about item, five skill areas, three projects, four roles, no lab items, all `sample: true`, reworded from the v18 prototype's placeholder profile with the ids renamed to spec 01's prefixes; and a README for W-6.
- `src/app/layout.tsx` reads its title and description from the registry, which puts the registry in every route's module graph.
- `scripts/check-content.mjs` is implemented: validation, cross-references, trace checks, the release gate, `--allow-samples`, exit 2 on an unknown argument.
- Tests: `tests/unit/registry.test.ts`, `tests/unit/traces.test.ts`, `tests/unit/content-gate.test.ts`, and the broken fixture directory `tests/fixtures/content/broken/`.
- Spec fixes: spec 01 §2 names `ContentFile`, `ContentEntry` and `traces.ts`, and records the `{ import: 'default' }` re-check; §1.6 says a trace's tools must be built and that both result and card `sourceIds` are checked; spec 00 rule 20 said `z.treeifyError` where spec 01 §5 and the loader use `z.prettifyError`. AGENTS.md's `check:content` line is current.

## How it was verified

- Unit test: `tests/unit/registry.test.ts` (the config ships what §1.3 says; the real registry's items, order, tool lists, `byId`; the broken fixture directory loaded through Vitest's `import.meta.glob` fails naming `/tests/fixtures/content/broken/projects/checkout.ts` and `year`; duplicate ids, a repeated principle, a proof naming no project, two about items and none, a refused MCP query input; ordering, tie-break and stability; `hasSamples`; `features.mcp` off; topic keywords).
- Unit test: `tests/unit/traces.test.ts` (`traces/` is empty, so the per-file checks run on nothing; the checks themselves pass the schema suite's web and MCP traces and report an unfeatured query, a stale source id in a result and a card, and a configured but unbuilt tool).
- Unit test: `tests/unit/content-gate.test.ts` runs the script: exit 1 naming all 13 sample ids and the sample identity; exit 0 under `--allow-samples`; exit 2 on `--no-gate`; `check` does not include it.
- `corepack pnpm check` (lint, format, typecheck, 130 unit tests) and `corepack pnpm check:rules` pass, on branch `b-4-content-registry` from `origin/batch/b-3` at `96cff8f`.
- `corepack pnpm build` passes; the prerendered `/` carries the config's name as its title and its summary as its description.
- `corepack pnpm build` with the broken fixture copied into `content/projects/` failed with exit 1: `/content/projects/broken-fixture.ts: does not match its schema`, `Invalid string: must match pattern /^\d{4}$/ → at year`. The file was removed afterwards.
- `corepack pnpm build` with `modules.ts` changed to `{ eager: true, import: "default" }` failed on `/content/about.ts` with "expected object, received undefined", so the namespace glob stays.
- `corepack pnpm check:content` exits 1 and names each sample; `--allow-samples` exits 0.
- `corepack pnpm test:e2e` (the smoke spec, Chromium) passes against a local `NEXT_PUBLIC_E2E=1` build.

## Not verified

- `pnpm check:routes` was not run: nothing under `src/lib/replay/`, `src/app/e2e/` or `src/env.ts` changed.
- No design boards were run: no region is built yet.
- The traces half of the checks has no real file to run on until S-6 records `traces/`.
