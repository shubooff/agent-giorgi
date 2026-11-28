### 2026-11-28 — C-3 Sample content, and the R-1 fixture traces

## What was done

Data only. No application code: `package.json`, `agent.config.ts` and everything under `src/`
are still F-5's and C-1's to write.

- **`content/adr/`** — three decision records, each with a `naive` and an `enterprise` variant and
  the consequences of the enterprise choice: `adr-001` tag-based cache invalidation between a
  headless storefront and a commerce backend, `adr-002` idempotent order placement with no retry
  of a payment whose outcome is unknown, `adr-003` typed tool calls, a deterministic evaluator and
  an approval gate on every write.
- **`content/case-study/`** — `case-headless-storefront` (route-by-route migration off a
  monolithic commerce platform) and `case-agent-harness` (the harness of `adr-003`). Both have
  `client: null`; no client, employer, product codename or hostname is named, and every `outcome`
  value is a string from the content with no figures.
- **`content/stack/`** — 19 entries, one file each, covering all seven `category` values and all
  three `depth` values.
- Every item carries `sample: true`, so `pnpm check:content` is meant to fail until P-7 (D-016).
- **`content/_draft/agent.config.draft.json`** — the config as data for C-2 (#9), because
  `agent.config.ts` imports the schema this session may not write. Identity, links (GitHub, and a
  LinkedIn placeholder carrying `TODO #9`), model limits, the nine nodes and eight edges of spec
  01 section 2, four featured queries, feature switches.
- **`tests/fixtures/`** — the six traces of spec 03 section 7.1: `adr-run` (8 events),
  `stack-run` (7), `harness-run` (10), `contact-run` (6), `eval-fail-run` (8), `tool-error-run`
  (7). Each is a `Trace` envelope whose `events` is the `AgentEvent` array. `adr-run` carries
  `outputTokens: null` so the trace view's empty-cell case has a fixture. `contact-run` follows
  D-018 and ends at `run-finish` in `AWAITING_APPROVAL`. `eval-fail-run` cites `adr-003`, which
  no tool returned in that run, so grounding fails and the verdict is `failed`.
- **`content/README.md`** — what each folder holds, the `sample` flag, and the P-7 replacement
  steps.

## How it was verified

- **read only** against `docs/specs/01-contracts-and-content.md`, `docs/specs/03-replay-and-stage.md`
  section 7 and `docs/specs/04-agent-runtime.md` section 6, field name by field name. No Zod
  schema exists yet, so nothing was parsed by the real contract.
- **Throwaway script** (in the session scratchpad, not committed; it reimplements the parts of
  spec 01 that C-1 will own) over all 24 content files, the draft config and all six fixtures.
  It passed with no findings and covered: required and unexpected keys per shape, so a
  `z.strictObject` violation is caught; every enum, regex (`IdSchema`, `SlugSchema`, `UriSchema`,
  ISO dates, `since`), and every `min`/`max` length including `summary` ≤ 400, `note` ≤ 200,
  `identity.summary` ≤ 280, `chip` ≤ 48, `prompt` ≤ 300; id uniqueness across all three kinds;
  every `clusterIds` entry naming a memory node's cluster and every `stackIds` entry naming a
  stack item; the six `.superRefine` checks of spec 01 section 1.2; per fixture — `seq`
  contiguous from 0, `atMs` never decreasing, `run-start` first, `run-finish` last, every
  `callId` answered by an earlier `tool-call`, every `nodeSlug` a config node, `read_memory`
  lighting the node for its `cluster` (D-002), `itemCount` equal to `len(sourceIds)`,
  `durationMs` inside 10–999 ms, every id in a `sourceIds`, a block or a `[id]` citation existing
  in the content, each block's rows equal field by field to the content item they came from, each
  topology card's items equal to the cluster's membership, `sample` on a block matching its
  sources, the four `EvalCheck` names in D-019's order, verdict consistent with the checks, and
  the exact event indexes spec 03 section 7.1 promises for each of the six files.
- **not verified**: the real Zod schemas (they do not exist — the C-1 session validates this
  branch before the batch merges), `pnpm check:content`, `pnpm build`, the registry's load and
  ordering, and anything on screen. No `SAMPLE` tag was seen rendered; there is no app yet.

## Not verified

The issue's "done when" — "the registry returns them and the tag is visible wherever an item is
shown" — cannot be met in this session: there is no registry and no page. It needs C-2 (#9) and
the M3 stage work. This pull request stays a **draft** until the schema session has validated it.

## Left undone, and open questions

- Nine places where specs 01 and 03 disagree or are silent are listed in the pull request body,
  with the reading taken in each. The two worth a spec edit by their owners: `adr-run`'s "one
  memory read" cannot coexist with its promised event indexes and a passing grounding check, and
  spec 03 section 5's "empty `draft`" cannot satisfy `ContactDraftSchema`.
- `content/_draft/agent.config.draft.json` lives under `content/`, so C-5's
  `scripts/check-content.mjs` must glob `content/**/*.ts` rather than every file under
  `content/`, or skip `_draft/`. No issue filed: C-5 (#12) has not been written yet.
- No new issues were opened.
