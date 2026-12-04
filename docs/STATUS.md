# Status

The plan, not the progress. What is done lives in the GitHub issues of `shubooff/agent-giorgi`, in the open pull requests, and in `docs/log/`.

## Now

**Restart on the agent-v18 design (D-027, 2026-12-01).** The graph build was paused on 2026-11-28 and is superseded. The design is `docs/design/concepts/agent-v18.html`: context cards, an input gate, the agent loop, a run timeline, the tool cards and a drawer. The decisions that settle it are D-027 to D-035; `docs/ARCHITECTURE.md` and the specs describe it.

Milestone **B — Base** is done except B-7 (the owner's) and #73. Milestone **U — The board on replay** is under way.

Batches `batch/b-2` to `batch/b-15` are in `main` (b-15, the milestone U deep QA pass U-14, as 34c7f3c). **The current batch is `batch/b-16`**: five of the pass's findings, #190 (Start again's form carry fills a later draft), #191 (`approve()` leaves the card in sending when the send rejects), #192 (the boot overlay can leave `data-boot` on `<html>`), #193 (a whitespace-only `NEXT_PUBLIC_SITE_ORIGIN` fails the build; ruled: it reads as absent, a real non-URL still throws) and #194 (`check:routes` can fail on a mention of a server variable's name). #190 and #191 both touch the contact approval, built side by side; the second to merge brings the batch into its branch first. The owner chose to fix the pass's findings (2026-12-05). Left for a later batch: #195 (a design-suite axe test hung past its timeout) with #187, and #197 (the milestone's screen-reader pass). Waiting on the owner: the pass's proposed severities, its clips, the `u-done` tag, #184 and B-7 (#100); #73 changes `.github/` and goes to `main` alone.

The orchestrating session merges a batch into `main` itself when D-038's conditions hold.

What the old build left, and where:

- `main` has no application code yet. The scaffold, schemas, replay player, reducer and the tooling are on the tag `archive/batch-m1`; the agent runtime and the contact path are on `archive/a-agent-runtime`; the contact approval module is on `archive/r-4-contact-card-and-approval`; the answer accumulator and the timeline seed are on `archive/r-2-artifact-stage` and `archive/r-3-content-blocks`. Port tasks copy from those tags (D-033). Every other old branch was deleted.
- The old runtime's security review found four required and six lesser problems; spec 04 lists them and S-2 fixes them.
- No MCP server was built.

## How work runs

1. One issue, one branch, one pull request into the current batch branch, reviewed once by Copilot and merged there by its author once CI is green. A task depends only on what is already in its batch branch. A batch is three to five tasks, opened as a draft pull request into `main` when it starts, reviewed once by Claude and Copilot, and merged into `main` by the owner or, under D-038's conditions, by the orchestrating session.
2. A session reads this file, the issue, the spec the issue names, and the decisions that spec cites. `docs/specs/00-conventions.md` before writing code.
3. Every pull request says how it was verified. Every session adds `docs/log/YYYY-MM-DD-<slug>.md`.
4. Three check levels, named the same everywhere: **commit level** (git hooks), **pull request level** (CI's `static` and `test`, about a minute each, plus the touched design boards), **milestone level** (the deep pass, spec 09).
5. Behaviour change updates the spec in the same pull request. Architectural change adds an entry to `docs/DECISIONS.md` naming what it supersedes.

## Next

| Milestone | What it delivers | Gate to the next |
|---|---|---|
| B Base | The restart's documents, the scaffold and tooling on `main`, contracts v2, content, tools, the pinned v18 design and boards | `pnpm check` and `pnpm build` pass in CI on `main`; one import gives validated content by id; 24 boards pinned |
| U The board on replay | The server-rendered board at three widths, run state, replay, gate, loop, cards, timeline, drawer and its four tabs, ask box and slash commands, wires, boot, contact approval on a mock | A chip plays a fixture end to end by keyboard at all three widths, every board state matches, and the deep pass is done |
| S Agent runtime and contact | Live endpoint and adapter, the security fixes, evaluator, input gate, contact dispatch, recorded traces | The chips play traces recorded from the model; contact delivers locally; the security review is clean |
| W Machine protocols and launch | MCP, `/llms.txt`, Markdown, `/resume`, performance, README, real content, deep QA | Launch (owner) |
| Y Public live prompts | Shared limits, live mode in the ask box, abuse pass | Live prompts on (owner) |

## Waiting on the owner

1. **Switch on "Item closed" and "Pull request merged"** in the project's Workflows page. Both are off, which is why closed issues never reached Done. They cannot be set through the API (B-7).
2. Add `CONTACT_TO=<the owner's address>` to `.env.local` and to the Vercel project before S-5.
3. Review the input gate's lists in spec 04 before S-4 merges (D-030).
4. Look at the corrected boards when B-6 has them.
5. Real content in place of the samples (W-6).

## What has been verified, and how

| Claim | How |
|---|---|
| The inventory behind the restart (which code, specs, issues and branches survive) | Read on 2026-12-01: the code and docs of `batch/m1` and the four open pull-request branches, every issue, pull request, milestone, label, branch and ruleset through `gh`, and `agent-v18.html` in full. Nothing was run. |
| AI SDK 7 emits `start-step` and `finish-step` (with `usage`) on `result.stream` | Context7, `ai@7.0.0` documentation, 2026-12-01. Not run. |
| The sync tool matches issues by ID in any state | Read in `tools/sync_roadmap_issues.py` (`load_issues`), 2026-12-01. |
| CI on `main` | The `static`, `test` and `browser` jobs passed on `main` on 2026-11-28; every application step skips itself while there is no `package.json`. |
| Everything else | Nothing of the new design is built, so nothing else is verified. No spec claims a measured number. |
