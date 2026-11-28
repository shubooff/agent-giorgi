# content/

The long-form material the agent answers from. One source for the graph, the tools, the MCP
server, `/llms.txt`, the Markdown view and `/resume` (`docs/ARCHITECTURE.md`, section 3). Shapes
and field names are fixed by `docs/specs/01-contracts-and-content.md`, section 1.3 — this folder
holds data only and declares no types.

## What each folder holds

| Folder | Holds | Schema |
|---|---|---|
| `adr/` | One architecture decision record per file, each with a `naive` and an `enterprise` variant. The toggle between the two is the point of the card, so both have to be defensible. | `AdrSchema` |
| `case-study/` | One case study per file: problem, approach, and `outcome` as label and value strings. | `CaseStudySchema` |
| `stack/` | One stack entry per file: category, depth, the year it started, one note. Every `category` value has at least one entry so the stack matrix renders a row group per column. | `StackEntrySchema` |

There was a fourth folder here, `_draft/`, holding `agent.config.draft.json`: the data for the root
`agent.config.ts`, written before the schemas existed. C-2 (#9) turned it into the real module and
C-3 deleted the folder, so `content/` is content only and nothing under it needs skipping.

Each `.ts` file is a plain data module that default-exports one object. The registry
(`src/lib/content/registry.ts`) imports them with a static glob, parses each through
`ContentItemSchema`, and throws on the first failure with the file path, so a bad file fails
`pnpm build`.

Ids are kebab-case, unique across all three kinds, and permanent: they are what the agent cites
in its prose (`[adr-003]`) and what the evaluator's grounding check compares against what a tool
returned. Renaming an id breaks the recorded traces and the fixtures that cite it.

Every `clusterIds` entry must name a memory node's `cluster` in `agent.config.ts`
(`enterprise-ecommerce`, `solutions-architecture`, `ai-harnesses`). A cluster's content is every
item that names it, which is what makes `read_memory` real (D-002). Every `stackIds` entry on a
case study must name a stack item. A dangling reference is a load error, not an empty list.

## The `sample` flag

Every item carries `sample` (D-016). It is `true` for everything in this folder today: the
material is written in the owner's voice but it is not yet the owner's own content. Each surface
that shows an item shows a `SAMPLE` tag, and the launch gate `pnpm check:content` exits non-zero
while any `sample: true` item exists — it is meant to fail for the whole of M1 to M5. Use
`pnpm check:content --allow-samples` at the pull request level — the gate and that flag are C-5
(#12); today the script reports the sample count and exits zero.

An item with `sample: false` mixed in among samples is fine and shows no tag.

## Replacing a sample with real content

This is P-7, and it is an edit rather than a rewrite:

1. Edit the item **in place**, keeping the same `id` where the subject is the same, so citations,
   traces and fixtures keep working.
2. Set `sample: false`, and put in the real `date` or `period`.
3. On a case study, fill `client` only if the owner has said that name may be published;
   otherwise leave it `null` and describe the work without naming the client or its internals.
4. Keep `outcome` values as strings taken from the content. No number is shown unless the content
   states it, and nothing is computed from another field (rule 3).
5. Also set `identity.sample` to `false` in `agent.config.ts` once the identity text is the
   owner's own.
6. Run `pnpm check:content` with no flag. It passes when nothing is a sample any more.

Deleting an item instead of editing it means checking what cites it: `traces/`,
`tests/fixtures/`, and any other item's `stackIds`.
