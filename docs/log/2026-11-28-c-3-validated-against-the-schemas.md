### 2026-11-28 — C-3 Sample content, validated against the real schemas (#10)

The C-3 branch was written before `src/lib/schema/` existed, so this entry records taking it over
after C-1 (#8) and C-2 (#9) merged. The content itself is the earlier session's; `docs/log/`'s own
rule says not to edit its entry, so this is a second file.

## What was done

- `origin/batch/m1` merged into the branch, which brought the real schemas, the registry and
  `agent.config.ts`.
- `tests/unit/content.test.ts` — the claims C-3 makes about the content set: every committed file
  parses through `ContentItemSchema`, three ADRs, two case studies, the stack matrix covering every
  `category` and every `depth`, every item `sample: true`, every case study's `client` null, every
  ADR with both variants and a consequence, and no empty memory cluster.
- `tests/unit/fixtures.test.ts` — every fixture parsed through `TraceSchema`, plus the index table
  of spec 03 section 7.1 asserted against the files, the D-002 node-per-tool rule, `callId`
  answering, `itemCount` equal to the source ids, the four `EvalCheck` names in D-019's order with a
  verdict consistent with them, and `queryId` naming a featured query.
- **`adr-run` lengthened** on the orchestrator's ruling: it now makes a `read_memory` on
  `enterprise-ecommerce` and then the `search_adrs` call, both before the text, and emits a
  `topology-card` as well as the `adr-card`. 8 events became 11.
- **`contact-run`'s approval carries no draft** on the same ruling: `approval-request` has no
  `draft`, the `contact-card` has `draft: null` and the `tool-call`'s `input` is `{}`, because no
  model ran and the replay form starts empty. The previous placeholder draft text is gone.
- `content/_draft/` deleted. Its data is `agent.config.ts`, which C-2 shipped.
- `content/README.md` updated for both of those.

Spec changes in this pull request: spec 03 section 7.1's table now carries `adr-run`'s eleven-event
layout and `contact-run`'s empty draft; section 5's scripted table says `draft: null` on the card;
spec 04 section 6's `tool-use` row passes for a validated `contact_dispatch` call that raised an
approval, with an edge case explaining why a contact run is `verified` while its phase is
`AWAITING_APPROVAL`.

## How it was verified

- **unit test** — `corepack pnpm test`: 169 cases over six files, including the two new suites.
  `tests/unit/registry.test.ts` loads the real registry, so the 24 content files are parsed by the
  real `ContentItemSchema` on every run.
- **read only, then run** — `corepack pnpm check:content` reports "agent.config.ts, 24 content
  item(s) and 0 trace file(s) validate; cross-references resolve". That is the real schemas and the
  real registry, not the earlier session's hand-written checker. Every id, `clusterIds` and
  `stackIds` reference resolves.
- **unit test** — the fixture index table is asserted from the files themselves, so spec 03 section
  7.1 cannot drift from them again.
- `corepack pnpm check` (lint, format:check, typecheck, test), `corepack pnpm build` (24 content
  files in the build graph through the registry, `/` still prerenders) and `corepack pnpm test:e2e`
  (three Chromium specs against a local production build) all pass. `corepack pnpm check:rules`
  passes.

## Not verified

- Nothing renders this content yet, so the issue's "the tag is visible wherever an item is shown"
  is still not met: the `SAMPLE` tag needs the M3 stage and `/resume`. Said plainly rather than
  closed.
- The fixtures have **not** been played through a replay player, a reducer or a stage — none of
  those exist yet (R-1, G-3). They are proven to be valid `Trace` objects at the promised indexes,
  and nothing more.
- `traces/` is still empty (A-6), so the chips have no recorded run to play.
- The content's prose was not re-read line by line for voice or accuracy in this session; it was
  validated structurally. P-7 is where the owner replaces it.
