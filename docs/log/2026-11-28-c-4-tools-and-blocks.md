### 2026-11-28 — C-4 Tools and the block registry (#11)

## What was done

- `src/lib/agent/tools.ts` — `readMemory`, `getStack` and `searchAdrs`, pure functions over the
  registry with no model and no network. Each parses its own output before returning it, so a tool
  cannot leak an unvalidated shape (rule 1). `inspect_github` is A-7 and `contact_dispatch` is A-5;
  neither function is here, and neither is faked.
- `src/lib/agent/blocks.ts` — `blockFor`, one map from tool name to a pure builder, with an entry
  for all five tools: `topology-card`, `stack-matrix`, `adr-card`, `repo-card`, `contact-card`. A
  builder reads only its arguments, so a block cannot hold anything the tool did not return
  (D-003). An empty result returns `undefined` and the caller emits no `block` event.
- `BlockContext` (`{ id, durationMs }`) is the third argument: the block id has to be unique within
  a run and the duration comes from the measured wrapper, and a pure builder can mint neither.
- Schema changes needed to make the block registry honest: a read tool's rows now carry `sample`
  (`.extend({ sample: SampleSchema })` on the block's own row schema, so the shape stays declared
  once), and `read_memory`'s `cluster` is nullable for an unknown cluster.

Spec changes in this pull request: spec 01 section 4 records the `sample`-carrying tool rows and why,
the nullable `cluster`, `tag` as an exact match rather than a substring, the `blockFor` signature
with `BlockContext` and `UiBlock | undefined`, which tools arrive when, and that `repo-card` and
`contact-card` are never samples. Spec 00 section 5 now distinguishes the tool's snake_case slug
from the camelCase function, which spec 04 section 4 was already using.

## How it was verified

- **unit test** — `tests/unit/tools.test.ts`, 20 cases (189 in the suite, up from 169), run with
  `corepack pnpm test`: each of the three tools called with a valid input against the real content,
  its output parsed by its own output schema, and the block it produces parsed by `UiBlockSchema`;
  `sourceIds` asserted equal to the ids in the output for all three; the block's `id` and
  `durationMs` asserted to be the caller's values; each input schema asserted to reject an invalid
  input. Edge cases: an unknown cluster returns `{ cluster: null, items: [], itemCount: 0 }` and no
  block; `get_stack` with both filters applies both; a query matching nothing returns nothing and no
  block; `search_adrs` honours `limit` and matches a title substring case-insensitively.
  `read_memory`'s items are asserted equal to `registry.byCluster`, and a stack item's `title` to
  its `name`.
- **unit test** — the `repo-card` and `contact-card` builders are exercised from outputs parsed by
  `InspectGithubOutputSchema` and `ContactDispatchOutputSchema`, so the two builders whose tools do
  not exist yet are still covered.
- **unit test** — `blockFor` has an entry for every `ToolNameSchema` option, which is the check that
  catches a tool added without a block decision.
- `corepack pnpm check` (lint, format:check, typecheck, test), `corepack pnpm build`,
  `corepack pnpm check:content` and `corepack pnpm check:rules` pass.

## Not verified

- **No AI SDK code**, by design: nothing wraps these in `tool()` and no `streamText` call exists.
  That is A-1 and A-2. So the tools have never run inside a model loop.
- Nothing renders a block yet, so "the block validates" means it parses against `UiBlockSchema`, not
  that it draws correctly. R-3 and the design boards are where that is checked.
- `inspect_github` and `contact_dispatch` as functions: not written, not verified. Only their
  builders are.
- The `measured` wrapper of spec 04 section 3.2 does not exist, so `durationMs` reaching a block
  from a real measurement is **not verified** — the test passes a value and asserts it arrives.
