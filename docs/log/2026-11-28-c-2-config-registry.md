### 2026-11-28 — C-2 Config and content registry (#9)

## What was done

- `agent.config.ts` at the repository root: identity, links, model limits, the nine graph nodes and
  eight edges of spec 01 section 2, the four featured queries and the feature switches. It parses
  itself through `AgentConfigSchema` at module load, so a bad value is one error naming the field.
  `identity.sample` is `true` (D-016) and `links` carries GitHub only, because the owner's LinkedIn
  URL is not in the repository — P-7 (#42) adds it.
- `src/lib/content/`: `load.ts` (`parseOrThrow`, `parseContentEntries`), `modules.ts` (the
  `import.meta.glob` over `/content/**/*.ts`), `build.ts` (`buildRegistry`, pure), `registry.ts`
  (the module-level `registry`, and a re-export of `buildRegistry`).
- The registry gives `config`, `nodes`, `nodeBySlug`, `nodeByUri`, `nodeForTool`, `items`, `byId`,
  `byCluster`, `adrs`, `caseStudies`, `stack`, `clusters`, `featured` and `hasSamples`, and throws
  on a duplicate id, a `clusterIds` entry that is not a memory node's cluster, or a `stackIds` entry
  that is not a stack item.
- `scripts/check-content.mjs` is real: it imports the TypeScript schemas and `buildRegistry` under
  Node 24's type stripping (with a `module.registerHooks` resolve hook for the `@/` and
  extensionless specifiers), walks `content/`, validates `traces/*.json` against `TraceSchema`, and
  makes the two registry-aware trace checks `TraceSchema` cannot. The `sample: true` gate is C-5.
- `src/app/page.tsx` now renders `registry.config.identity.uri` instead of the literal
  `agent://giorgi-shubitidze` the scaffold held. That removes a rule 15 violation and puts the
  registry in the build graph, which is what makes rule 20 real.
- `vitest.config.ts` gained a `@/` alias, because tsconfig paths are a bundler feature and the
  modules under `src/lib/content/` use them.

Spec changes in this pull request: spec 01 section 2 now names the four files and the reason for the
split, the glob's exact form, the ordering rule per kind and `hasSamples`; section 5 says which of
its three steps C-2 implements and which is C-5's, and how the script imports TypeScript.
`AGENTS.md`'s command list no longer calls `check:content` a stub.

## How it was verified

- **unit test** — `tests/unit/registry.test.ts`, 23 cases (111 in the suite): the real
  `agent.config.ts` validates and has nine nodes and eight edges with unique clusters and tools; the
  module-level `registry` loads through the real glob; a broken item's error names its path and the
  field `date`; an unknown kind, a non-object and a file with no default export are each rejected by
  path; a duplicate id names both files; a dangling `clusterIds` and a dangling `stackIds` are load
  errors; `nodeForTool('read_memory', { cluster })` returns the matching memory node for each of the
  three clusters and `undefined` for an unknown cluster, a missing argument and a non-object; the
  other four tools map by their node's `tool`; the ordering is kind, then date descending, then id,
  and is stable across two builds; `byId`, `byCluster` and the per-kind lists.
- **by hand, at the build** — a deliberately broken `content/adr/broken.ts` (an ADR with
  `date: "02-06-2025"`) was added and `corepack pnpm build` was run: the build fails with
  `/content/adr/broken.ts: does not match its schema ✖ Invalid ISO date → at date`. The same file
  fails `corepack pnpm check:content` with the same message. `model.maxSteps: 5` in
  `agent.config.ts` fails with `✖ must be at most 4 (D-007) → at model.maxSteps`. All three
  deliberate breakages were reverted; the committed tree has no `content/` directory, because the
  content files are C-3.
- **browser test** — `corepack pnpm test:e2e`, `tests/e2e/smoke.spec.ts` on Chromium against a local
  production build: `/` still serves the same text now that it comes from the registry.
- `corepack pnpm check` (lint, format:check, typecheck, test), `corepack pnpm build` (`/` still
  prerenders), `corepack pnpm check:content` and `corepack pnpm check:rules` all pass.

## Not verified

- The glob was exercised with one content file and with none. It has **not** been run over a real
  content set; C-3 does that.
- `traces/` does not exist yet (A-6), so the trace branch of `check:content` ran only against zero
  files. The `TraceSchema` path itself is covered by `tests/unit/schema.test.ts`, but the script's
  own trace loop is **not verified** against a real trace file. C-3 adds fixture traces under
  `tests/fixtures/`, which this script does not read.
- `import.meta.glob`'s `{ import: "default" }` option returning `undefined` under Turbopack 16.4.6
  was found by running the build; whether that is a Turbopack bug or intended was not investigated
  beyond reading `node_modules/next/dist/docs/01-app/03-api-reference/08-turbopack.md`, which
  documents the option as working.
