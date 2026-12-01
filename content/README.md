# content/

What the agent answers from, and the one source for the board, the tools, the MCP server, `/llms.txt`, the Markdown view and `/resume`. The shapes are spec 01 section 1.4's; this folder holds data only and declares no types.

| Path | Holds | Schema |
|---|---|---|
| `about.ts` | The one about item: story, principles, what he is doing now, the contact block | `AboutSchema` |
| `skills/` | One skill area per file, each skill with its level, and the projects that prove the area | `SkillSchema` |
| `projects/` | One project per file, anonymised unless the owner marks the client publishable | `ProjectSchema` |
| `roles/` | One role per file, with its years as written and the projects that prove it | `RoleSchema` |
| `lab/` | Side projects, one per file. Empty at launch: `get_lab` is `later` (D-029) | `LabSchema` |

Each `.ts` file default-exports one object. The registry (`src/lib/content/registry.ts`) globs them, parses each with `ContentItemSchema`, and throws on the first failure with the file's path and the failing field, so a bad file fails `pnpm build`.

Ids carry their kind (`skill-…`, `project-…`, `role-…`, `lab-…`, `principle-…`, plus `about` and `contact`), are unique across all kinds, and are permanent: the agent cites them in its answer and the evaluator's grounding check compares them with what the tools returned. Every `proof` id must name a project. A dangling reference is a load error, not an empty list.

## The `sample` flag

Every item here is `sample: true` (D-016): reworded from the v18 prototype's placeholder profile, not yet the owner's own content. Every surface that shows an item shows a `SAMPLE` tag, and `pnpm check:content` fails while any sample remains. `pnpm check:content --allow-samples` validates without the gate.

## Replacing a sample (W-6)

1. Edit the item in place, keeping its `id` where the subject is the same, so citations and traces keep working.
2. Set `sample: false` and put in the real years.
3. Fill a project's `client` only where the owner has said the name may be published.
4. Keep figures as strings the content states; nothing on screen is computed from another field (rule 3).
5. Set `identity.sample` to `false` in `agent.config.ts` once the identity text is the owner's own.
6. Run `pnpm check:content` with no flag. It passes when nothing is a sample.

Removing an item or changing an id makes the traces that cite it stale; `tests/unit/traces.test.ts` reports them, and S-6's recorder re-records them.
