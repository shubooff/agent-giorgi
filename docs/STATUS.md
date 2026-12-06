# Status

The plan, not the progress. What is done lives in the GitHub issues of `shubooff/agent-giorgi`, in the open pull requests, and in `docs/log/`. The project at <https://github.com/users/shubooff/projects/4> has three views: **All issues**, **Milestones** (`origin:Roadmap`, the roadmap's tasks) and **Bugs and found issues** (`origin:Found`, what the work turned up).

## Now

The build follows the agent-v18 design (D-027, the restart of 2026-12-01), with v19's stage time and the boot's colours (D-053, D-054). `docs/ARCHITECTURE.md` and the specs describe it.

**Milestone B — Base** is done except two issues: B-7 (#100, the owner's) and #73 (wire `check:routes` into CI and drop `ci.yml`'s dead `check:rules` guard), which pull request #210 closes with #207. Of B-7, #93 is merged and the project's workflows "Item closed" and "Pull request merged" are on (every closed issue in the project is at Done; the latest reached it within seconds of closing); what remains is `CONTACT_TO` in Vercel, the Resend key's local test send once S-5 exists, and the optional "Automatically delete head branches".

**Milestone U — The board on replay**: every roadmap task is closed, U-1 to U-15. The deep QA pass, U-14, ran on 2026-12-04 (`docs/log/2026-12-04-qa-u.md`) and filed six findings; batch b-16 fixed five of them (#190 to #194). Open in U: #195 (a design-suite axe test that hung once), #187 (a flaky live-region test), #197 (the screen-reader pass the QA pass cut), #184 (the owner's: publish b-13's and b-14's design changes to the claude.ai artifacts), #207 (run the design suite in CI; pull request #210, with #73), #213 (the gate's checks overflow their row at 820, found by that first CI run), and #204 (this housekeeping).

Batches `batch/b-2` to `batch/b-16` are in `main` (b-16 as 42ba0c1). Since b-10:

- **b-10** (#166): U-8 (Trace tab, the accessible run log) and U-12 (MCP and Colophon tabs).
- **b-11** (#170): U-15 (stage time, the boot's colours) and U-10 (wires and tickets).
- **b-12** (#173): U-13 (contact draft, approve and deny, on the mock) and #151 (the design suite, `pnpm test:design`).
- **b-13** (#179): #177 (the timeline lanes take focus while they scroll) and #176 (quiet cards keep readable words).
- **b-14** (#185): #181 (the suite's axe measures contrast in the columns) and #180 (the board behind the open drawer keeps its contrast).
- **b-15** (#189): U-14, the milestone U QA pass.
- **b-16** (#198): #190 to #194, five of the pass's findings.
- **b-17** (#205): #204, housekeeping after milestone U (docs, roadmap, status and the project's Origin field), which the owner asked for on 2026-12-05.

Batches b-18 (#208), b-19 (#209) and the CI pull request #210 reached `main` on 2026-12-05: U's flaky tests (#195, #187); `check:routes` and the design suite in CI (#73, #207); and milestone S's first batch, S-1 (the live endpoint and adapter, with #165), S-2 (the old review's security fixes) and S-3 (the evaluator), reviewed with `/code-review high` and `/security-review` (D-034). Live runs happen only under local `next dev` (D-065). No real model request has run yet: the first is the owner's, with the key in the main checkout.

Batch b-20 (#221) reached `main` on 2026-12-05 as 2b1e5bd: S-4 (the input gate, its lists approved by the owner without the topic word `about`), S-5 (contact dispatch and `POST /api/contact`) and #174 (the scripted contact sequence), reviewed with `/code-review high` and `/security-review`. Contact delivers on production: the WAF rate limit on `/api/contact` (3 requests per IP in 600 s, 429) and `CONTACT_SEND=on` are set, and the owner's first message from agent-giorgi.vercel.app arrived (B-7, #100, closed).

Batch b-21 (#226) reached `main` on 2026-12-05 as 77de494: W-1 (the MCP server at `/api/mcp`), W-2 (`/llms.txt` and Markdown negotiation of `/`), W-3 (`/resume`, JSON-LD and the OG image) and #217 (the boot's skip rule), reviewed with `/code-review high` and `/security-review`. All of it answers on production (checked with curl; #228 closed).

Batch b-22 (#237) reached `main` on 2026-12-05 as aa3dd6c: W-4 (#125, the performance budgets of spec 09 §9, D-071, checked by `node scripts/perf-budget.mjs`), W-5 (#126, the README), #231 (a flaky timeline test at 820) and #213 (the gate's check row, D-072), reviewed with `/code-review high`.

Batch b-23 (#246) reached `main` on 2026-12-05 as f460866: S-6 (#120, recorded traces; six chips play runs recorded with the owner's key, D-074) and #233 (rule 17's check), with #239 (the byte budget in CI, D-073) merged into `main` beside it, reviewed with `/code-review high` and `/security-review`.

Batch b-24 (#252) reached `main` on 2026-12-06 as 43ac60d: #248 (contact grounding, D-075) and Y-1 (#130, the shared limits, D-076, pulled forward by the owner with Upstash Redis), reviewed with `/code-review high` and `/security-review`. Production keeps `LIVE_AGENT` unset and answers 503 `live-off`.

Batch b-25 (#256) reached `main` on 2026-12-06 as cc31997: Y-2 (#131, live mode in the ask box, D-077), reviewed with `/code-review high` and `/security-review`. The committed `livePrompts` stays `false`.

**The current batch is `batch/b-26`** (milestone Y): Y-3 (#132, the abuse pass of spec 06 §6, against the local live endpoint with the owner's key, which the owner approved on 2026-12-06), then the fixes of what it finds.

Open beside it: S-7, W-6 (the owner's real content), W-7, #229 and #242 (both wait on an owner decision), #197, #184 and #152.

The old graph build is on the archive tags (`archive/batch-m1`, `archive/a-agent-runtime`, `archive/r-2-artifact-stage`, `archive/r-3-content-blocks`, `archive/r-4-contact-card-and-approval`). The ports of milestones B and U are done; S-1 and S-5 port the agent runtime and the contact path from `archive/a-agent-runtime`, and S-2 fixes the old runtime review's findings that spec 04 lists (D-033).

## How work runs

1. One issue, one branch, one pull request into the current batch branch. Copilot is asked to review it once when it opens (D-036), but has reviewed no pull request here yet, so a task merges into its batch on CI alone, by its author, once `static` and `test` are green on a head that contains the batch's current head. A task depends only on what is already in its batch branch.
2. A batch is three to five tasks, opened as a draft pull request into `main` when it starts and reviewed once when it is ready. The review workflow finds no usable review token and reviews nothing (on b-16's batch it skipped the review steps), so every batch is reviewed by the fallback: `/code-review high` from a fresh session, posted as a comment, each finding fixed by a commit or answered (spec 10 §5.3, §5.4). The owner merges a batch into `main`, or the orchestrating session does when D-038's conditions hold.
3. A session reads this file, the issue, the spec the issue names, and the decisions that spec cites; `docs/specs/00-conventions.md` before writing code. A worktree installs with `corepack pnpm install --ignore-scripts` before its first commit (spec 10 §2).
4. Every pull request says how it was verified. Every session adds `docs/log/YYYY-MM-DD-<slug>.md`.
5. Three check levels: **commit level** (git hooks), **pull request level** (CI's `static`, `test` and `browser`, plus the touched design boards run locally by the author), **milestone level** (the deep pass, spec 09).
6. Behaviour change updates the spec in the same pull request. Architectural change adds an entry to `docs/DECISIONS.md` naming what it supersedes.

## Next

| Milestone | What it delivers | Gate to the next |
|---|---|---|
| B Base | The restart's documents, the scaffold and tooling on `main`, contracts v2, content, tools, the pinned v18 design and boards | `pnpm check` and `pnpm build` pass in CI on `main`; one import gives validated content by id; 24 boards pinned |
| U The board on replay | The server-rendered board at three widths, run state, replay, gate, loop, cards, timeline, drawer and its four tabs, ask box and slash commands, wires, boot, contact approval on a mock | A chip plays a fixture end to end by keyboard at all three widths, every board state matches, and the deep pass is done |
| S Agent runtime and contact | Live endpoint and adapter, the security fixes, evaluator, input gate, contact dispatch, recorded traces | The chips play traces recorded from the model; contact delivers locally; the security review is clean |
| W Machine protocols and launch | MCP, `/llms.txt`, Markdown, `/resume`, performance, README, real content, deep QA | Launch (owner) |
| Y Public live prompts | Shared limits, live mode in the ask box, abuse pass | Live prompts on (owner) |

## Waiting on the owner

1. **Accept milestone U's pass** (#189): the proposed severities of its findings (none proposed blocking), its eight clips (`fit`, `contact`, `mcp-skills` and the boot at 1440 and 390, recorded at about 25 fps), and then the tag `milestone/u` on the accepted commit, which the next pass diffs from (spec 10 §8; #189 called it `u-done`).
2. **#184**: publish b-13's and b-14's design changes (D-060, D-062) back to the claude.ai design artifacts; the pinned source leads them.
3. **Real content** in place of the samples (W-6).
4. **#229 and #242**: whether the head script handles a key pressed before hydration, and the gate row's layout where even the narrowest gaps do not fit.
5. **The batches' open questions**:
   - whether `get_lab`'s "after launch" card should also recede during a run, as a quiet card does (#179, review finding 6; spec 07 §3.7);
   - whether the open timeline bar, the one part of the board that does not recede behind the drawer, should (#185, D-062 item 2);
   - whether a boot cut during its assembly should still open the welcome pane; spec 02 §12 reads as no, and it does not (#198).

## What has been verified, and how

Chromium only, everywhere below: Safari and Firefox have not run, and no screen reader has (#197).

| Claim | How |
|---|---|
| CI is green on `main` | `static`, `test`, `browser` and the Vercel deployment passed on `main` at `42ba0c1` (run 47435588366, 2026-12-04): lint, format, type-check, secrets, `check:rules` and the workflow check; the unit tests; an unflagged build, then the flagged build and the browser suite. Pull request #210 adds `check:routes` over the unflagged build and the design suite over every active board on the flagged one to `browser`, green on the branch (run 47487865293, head `528b47e`, 2026-12-05): `browser` 6 min 55 s, `check:routes` under 1 s, the design suite 69 s. Not in CI: the two design checks (the commit hook runs those). |
| `pnpm check` and `check:rules` pass | Run by this housekeeping session on 2026-12-05, on its branch of `batch/b-17`, whose application code is `main`'s at `42ba0c1`: `corepack pnpm check` (lint, format, type-check, 810 unit tests in 39 files) and `check:rules` pass (`docs/log/2026-12-05-204-housekeeping.md`). b-16's fixes reported the same 810 on `ca7c1de`. |
| Every active board matches (spec 08 §5.1 and §5.4) | `pnpm test:design --build` over the 24 boards against a flagged local production build: 219 passed in 58.7 s on `ca7c1de` (b-16's fixes log), and 219 passed in 58.8 s on this session's branch on 2026-12-05 (`--build --port 3371 --boards-port 4371`). In CI since #210 (#207), every push: 219 passed in 69 s on the runner (run 47487865293, head `528b47e`, 2026-12-05), with Chromium's font hinting off so the runner lays text out as macOS does; the first run without it failed four gate regions at 820, filed as #213. Pixels (§5.2) and motion (§5.3) are not built; U-10's `tests/e2e/motion.spec.ts` reads the tickets' timings against the motion tokens in CI's `browser` job. |
| Rule 19: no test route in an unflagged build | `pnpm check:routes --build` on `ca7c1de`: 11 of 11 assertions (b-16's fixes log). In CI since #210 (#73), over `browser`'s unflagged build: 11 assertions in under 1 s on the runner (run 47487865293, head `528b47e`, 2026-12-05). |
| Milestone U's deep pass | U-14 on 2026-12-04 (`docs/log/2026-12-04-qa-u.md`), at `2d7554b`: boards, axe (0 serious or critical), keyboard and the exploratory session on a local flagged build; performance on the production alias, standing in for the preview behind Vercel Authentication by a decision for that pass. Lighthouse 13.6.0, mobile preset, median of three: LCP 0.94 s against 2.0 s, CLS 0.004 against 0.05; `/` transferred 222,019 bytes of JavaScript, the number W-4's budget starts from. |
| Every project item has its Origin, and closed issues reach Done by themselves | Read from the project through GraphQL on 2026-12-05: 64 items, 41 `Roadmap` and 23 `Found` (#204 and #207 among them; re-read by the batch's review), none without Origin; every closed issue's Status is Done, and the five closed last (#190 to #194) reached it 3 to 7 seconds after closing. |
| AI SDK 7 emits `start-step` and `finish-step` (with `usage`) | Context7, `ai@7.0.0` documentation, 2026-12-01. Not run: S-1 runs it. |
