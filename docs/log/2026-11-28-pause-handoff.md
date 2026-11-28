### 2026-11-28 — Pause and handoff

**What was done.** The owner asked to pause cleanly and continue another time. The running sessions were told to stop at a clean point, push everything, and leave a "Paused" comment on any unfinished pull request. The orchestrating session then copied what existed only in a temporary folder into the repository (`docs/research/01` to `03`, `design/prototype/`) and wrote this note and the "Paused" section of `docs/STATUS.md`.

## State at the pause

- `main` is at the merge of pull request #54 (documents, CI, review workflow, batched reviews). No application code is in `main` yet.
- `batch/m1` is green (`static`, `test`, `browser`) and holds everything listed in `docs/STATUS.md`. Draft pull request #68 (`batch/m1` → `main`) holds the first independent review (7 required findings, all dealt with in #77) and is where the next review's comment goes.
- Every task branch is pushed. The session worktrees under `.claude/worktrees/` hold nothing unpushed and can be removed with `git worktree remove`.

| Pull request | Branch | State | What it needs |
|---|---|---|---|
| #85 R-2 stage | `r-2-artifact-stage` → `batch/m1` | ready, conflicts with the batch | merge `origin/batch/m1` in, resolve (mostly `src/app/components.css`, `page.tsx`, `/e2e/states`), CI, merge |
| #87 R-3 blocks | `r-3-content-blocks`, stacked on #85 | ready, conflicts | after #85 |
| #90 R-4 contact | `r-4-contact-card-and-approval`, stacked on #87 | draft, "Paused" comment | apply the focus ruling below; 4 browser tests then pass; write its log; update spec 03 §5 and spec 02's phase table to P3 revised |
| #88 agent runtime | `a-agent-runtime` → `main`, stacked on the batch | draft | the security review's 4 required and 6 lesser findings; finish the review's uncovered areas; a browser test of a live run now that nodes and stage exist |
| #68 batch | `batch/m1` → `main` | draft | second review, `Closes` list from `gh pr list --base batch/m1 --state merged`, merge |

A pull request that conflicts with its base gets no CI run from GitHub. That, not an outage, is why #85, #87 and #90 show no `static`, `test` or `browser` checks.

## Rulings made at the pause

- **Focus while an approval is pending (R-4).** The approve button is disabled until the form is valid, and a disabled button cannot take focus. So: when the approval is raised, focus moves to the first empty or invalid field of the contact card; when the form becomes valid, the "Approve and send" button is enabled and is the next tab stop; on the live path, where the draft arrives valid, focus moves straight to the button. `Esc` still does nothing while an approval is pending.
- **The idle zoom.** Spec 11's 0.834 and 0.766 are quoted from the prototype and do not reproduce; the graph session measured about 0.817 at 1440 × 900 from the prototype's own rule. G-11 measures the real values and corrects the spec.
- **Chips and check nodes** are `role="group"` for now: as buttons named only by a URI they failed an accessibility check. G-12 (inspector) makes them operable with a proper accessible name.
- **The badge type style** (`type.mono-badge`, 10px) renders at about 8.2px at the idle zoom, under the 9px floor. Raise it in the design system (or raise the idle zoom) and remove the test's named exclusion.
- **Vercel:** the build uses `corepack pnpm` (`vercel.json`); only `main` and `batch/*` deploy.

## What the security review of #88 found (not yet fixed)

Required: (1) `/api/agent` has no bot check, rate limit or token budget of its own, so the switch being off is its only protection; add them before the switch is ever on in a deployed environment (the roadmap's M6 tasks). (2) The test that proves the agent route cannot reach the mail function misses bare `import "…"` statements: a planted path passed. (3) The evaluator's completion check compares total output tokens across steps with the per-step limit, failing healthy runs. (4) A missing `CONTACT_TO` makes `/api/agent` answer 500 instead of the promised "live mode is off", because reading one environment value parses them all; make that variable optional for routes that do not send mail. Lesser: the text matchers of rules 4, 5 and 18 miss planted violations; no size cap on `text-delta` or echoed tool input; events emitted after `run-finish`; a dropped `tool-call` desynchronises duration attribution; `CONTACT_TO` is not validated as an address; `eval-result` and `run-finish` are not always last. Not covered by the review: live prompt injection, the production-build switch, secrets in the client bundle, killing the stream mid-run, whether the recorder refuses a non-local host.

## The design, as it stands

- Design system: the repository's pinned copy is the truth. The artifact (https://claude.ai/artifact/37L9Qo3uyUnAAQpC4cVsSR) is one version behind.
- Interactive prototype, version 5: https://claude.ai/artifact/MgLnSRG4dmZueQa9vNysmi , source in `design/prototype/`. The owner's verdict on version 5: "it looks okay now", with the reservation that he wants to see the real thing on the web. The re-audit confirmed 43 of 61 defects fixed; what remains in the prototype is listed at the end of `docs/research/03-prototype-design-audit.md` and is ruled on in P15 to P20, so the application does not copy it. The prototype itself was not corrected again.
- The camera: three attempts at a camera that follows the request were each rejected by the owner as hard to follow. The final design holds the agent still, makes one move when the stage opens, and lets packets, dimming and lighting carry the run.

## How to resume

1. `git fetch origin`, read `AGENTS.md`, `docs/STATUS.md`, this file, and `docs/research/02-rulings-prototype-and-audit.md`.
2. Unblock the stage chain: #85, then #87, then #90.
3. In parallel: fix #88 and have a separate session finish its review; build G-6 and G-11 (they share the graph's seams: `.world-packets`, `useWorldTransform`); build P-1 to P-4.
4. Then G-9, G-12, G-13, G-14, R-5, R-6, R-8; the second batch review; merge to `main`; the milestone QA pass on a preview deployment.
The owner allowed parallel Opus sessions (at most four at a time), wants decisions made by the orchestrating session, and on 2026-11-28 gave it permission to merge reviewed, green batches into `main` for that build push; ask again before relying on it in a later session.

**How it was verified.**

- `batch/m1` green: the `static`, `test` and `browser` runs on its head commit were read from the GitHub API at the pause.
- Every session worktree was checked for uncommitted files and unpushed commits: none.
- The state of each pull request was read from the GitHub API; #85 and #87 report `CONFLICTING`.
- **Not verified:** nothing in this note was run again. The findings and measurements are quoted from the sessions and reviewers that produced them.
