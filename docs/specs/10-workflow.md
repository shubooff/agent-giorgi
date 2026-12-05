# Spec 10 — Workflow: batches, pull requests, CI and review

This spec is how work moves from an issue to `main`: branches, batches, what a pull request says, what CI runs on each push, the review, what to do when something fails, and the owner's steps. One rule holds it together: **nothing reaches `main` without one review by sessions and reviewers that did not write it, and only the owner, or the orchestrating session under D-038's conditions, merges into `main`.** Tasks are grouped into short batches so that one review covers three to five of them.

Decisions: **D-034** (short batches opened as a draft pull request into `main` at creation; no stacked task pull requests; only `.github/` skips the batch; the runtime and contact batch also gets `/security-review`), which amends **D-025** (tasks merge into a batch on CI alone; one review per batch); **D-023** (the repository is public and CI is the gate); **D-024** (a ruleset protects `main`; Copilot reviews alongside Claude) as amended by **D-036** (Copilot also reviews each task pull request into a batch, once); **D-022** as amended by **D-032** (the author runs the touched boards; the reviewer re-runs them); **D-033** (the restart in place); **D-038** (the orchestrating session may merge a batch or a `.github/` task into `main` when its conditions hold; amends D-024 and D-034); **D-073** (the JavaScript byte budget per push in `browser`; amends D-071).
Roadmap tasks: B-1 (this rewrite), B-2 (the scaffold and the hooks reach `main`), B-7 (owner: the project's workflows), issues #73 and #207 (`check:routes` and the design suite in CI, one `.github/` pull request), and the milestone deep passes (spec 09).
Sections 4 and 5 describe `.github/workflows/ci.yml`, `.github/workflows/claude-code-review.yml` and `.github/actions/setup/action.yml` exactly as they are; `ruby .github/check-workflows.rb` checks the files against them. A change to either side changes both, in a `.github/` pull request (section 1.3).

## 1. The life of a task

1. **Pick an issue** from the current batch, which `docs/STATUS.md` names under "Now". Read the issue, the spec it names, and the decisions that spec cites.
2. **Set the status** to `In progress`: `python3 tools/project_item.py <n> --status "In progress"`.
3. **Branch from the batch branch**: `git fetch origin && git checkout -b <id>-<slug> origin/batch/<name>`. The name is the issue's ID and a short slug, lower case: `u-3-run-reducer`. One issue, one branch, one pull request. A task branches only once every task it depends on has merged into the batch branch (section 1.1).
4. **Work.** Commit as often as is useful. Never commit to `main`.
5. **Check.** `pnpm check`, and the boards whose regions the diff touches (`pnpm test:design --board <id>`, spec 08). The rest of the pull request level runs in CI (section 4).
6. **Log.** Add `docs/log/YYYY-MM-DD-<slug>.md` in the format of `docs/log/README.md`: what was done, how it was verified. One file per session, never an edit to another entry.
7. **Push and open the pull request** into the batch branch (`--base batch/<name>`). The title is the issue title (`<ID> · <title>`). The body starts with `Refs #<n>` and follows section 3. It is `Refs`, not `Closes`: GitHub ignores closing keywords in a pull request whose base is not the default branch, so the issue is closed by the batch pull request.
8. **Set the status** to `In review`: `python3 tools/project_item.py <n> --status "In review"`.
9. **Merge into the batch** when CI is green (section 1.1). Copilot is asked to review the task pull request once when it opens (section 5.2, D-036); if it does, answer or fix its findings before merging, as in section 5.4. **As of 2026-12-01 Copilot has reviewed no pull request here** (D-036), so a task merges on CI alone until it does. No other review happens here. The issue stays open and `In review` until the batch reaches `main`.
10. **The batch is reviewed and merged** into `main` (section 5), by the owner or by the orchestrating session under D-038's conditions (section 1.1). `Done` follows from the project's workflows (section 9) and is never set by hand or by a script.

A session that cannot finish a task says so in the pull request and leaves the issue open. It does not merge, and it does not close the issue.

### 1.1 Batches

A batch is three to five tasks that belong together, reviewed once as one pull request into `main`, and merged within a day or two of its last task (D-034), by the owner or by the orchestrating session (D-038). The owner's words (2026-11-28): "do multiple prs and then review once to work fast and cost less".

- **Starting a batch.** The orchestrating session creates the branch from `main` and opens its pull request straight away, as a **draft**, so the batch has CI from its first push:
  1. `git push origin origin/main:refs/heads/batch/<name>`. The name is the milestone letter and a number, lower case: `batch/b-1`, `batch/u-2`.
  2. On the batch branch, one commit that updates `docs/STATUS.md` to name the batch and its tasks. GitHub opens no pull request between two identical branches, so the batch needs a first commit, and this is the one it needs anyway.
  3. `gh pr create --draft --base main --head batch/<name>`, titled `Batch <name>: <ID>, <ID>, …`, with the five headings of section 3 and a `Closes #<n>` line for each task.
  One batch is open at a time, unless two share no files.
- **No stacked task pull requests.** A task's pull request always targets the batch branch, never another task's branch, and a task depends only on what is already in the batch branch. If task B needs task A, A merges into the batch first and B branches after that. A task that needs work from a different, still open batch waits for that batch to reach `main`.
- **A task merges into the batch on CI alone.** The authoring session merges its own pull request once `static` and `test` are green **on a head that contains the batch branch's current head**: if the batch has moved since the checks ran, merge `origin/batch/<name>` into the task branch, push, and wait for the checks again. Nothing on GitHub enforces this (the ruleset covers `main` only), so this rule is what keeps the batch green. Then, locally, on the batch branch: `git merge --no-ff origin/<id>-<slug>` and push. Local, not through GitHub, so the merge commit carries the repository's configured address; GitHub then shows the task pull request as merged.
- **The batch branch is built on every push** (`ci.yml` runs on `batch/**`, and the draft pull request runs it again as a pull request). If it goes red, the session whose merge broke it fixes it before any other task merges.
- **Ready for review.** When the batch's tasks are in, the orchestrating session checks the batch pull request's body against `gh pr list --base batch/<name> --state merged` (one `Closes #<n>` per merged task, taken from that list and not from memory), fills the five headings by summarising the tasks' own descriptions, and marks it ready: `gh pr ready <n>`. Marking it ready is what starts the Claude review (section 5).
- **No task pull request may be open against a batch when it merges.** Before marking the batch ready, `gh pr list --base batch/<name> --state open` must be empty: each open one is merged into the batch or closed first. GitHub retargets an open pull request to `main` when its base branch is deleted, and there it would get no review.
- **Findings** on the batch are fixed by commits pushed to the batch branch, each reply naming the commit. Nobody rewrites the batch branch's history.
- **Merging the batch.** The owner merges it, or the orchestrating session does when every condition of D-038 holds: CI green on the batch head (`static`, `test`, `browser` and the Vercel deployment); a review ran (section 5) and every finding is fixed by a commit on the batch branch or answered with a reason, each reply naming the commit; CI green again after the fixes; `gh pr list --base batch/<name> --state open` empty; the five headings filled in honestly with one `Closes #<n>` per merged task. Always `gh pr merge <n> --merge`, a merge commit, so each task's commits stay visible on `main`; never squash or rebase. Afterwards the batch branch and its merged task branches are deleted, each after `git merge-base --is-ancestor <branch> origin/main` confirms it.
- **Size.** Three to five tasks. If a batch's diff passes about 1,500 changed lines of code before its tasks are all in, mark it ready with what is there and start a new batch for the rest. A very large diff is read less carefully.

What this costs: a problem can be found after later tasks have built on it, and a short batch means more merges into `main` than a long one (D-034).

### 1.2 The runtime and contact batch

Any task that changes `/api/agent` or `/api/contact` — the two routes, and the live adapter and `dispatchContact()` that only they call — belongs to a batch of its own: no other kind of task is in it. It follows section 1.1 in every other respect, and its review has two parts (section 5): the workflow's `/code-review high`, and `/security-review` run by a separate session on the batch branch, posted as a comment on the batch pull request.

### 1.3 A `.github/` task: the one exception

A task that changes anything under `.github/` skips the batch, because the review workflow and CI run from the pull request's own copy of those files.

- It branches from `origin/main` and opens its pull request into `main`, not as a draft. Its body starts with `Closes #<n>`.
- It is reviewed there by Claude and Copilot when it opens (section 5), and the session fixes the findings. A pull request that changes `claude-code-review.yml` carries the `skip-review` label and is reviewed by a separate session instead (section 6).
- The owner merges it, or the orchestrating session under D-038's conditions; its reviewer is always a separate session (section 6), never the one that wrote it.
- If it needs work that is still in an open batch, it waits for that batch to reach `main`.

## 2. Branches, commits and hooks

- Branch off the batch branch (or `origin/main` for a `.github/` task), never off another task's branch.
- `main` takes changes only through a pull request: a batch, or a `.github/` task. The bootstrap commits made before spec 10 existed are the one recorded exception.
- A commit message says what changed in the imperative, and ends with the `Co-Authored-By:` line for the model that wrote it.
- Rebase or merge the base into the branch if it has moved and the pull request conflicts. Never force-push over someone else's commits; a session's own task branch is its own to rewrite. The batch branch is never rewritten.
- Secrets are never committed. `.env*` files other than `.env.example` are never read (rule 10).

**Hooks.** lefthook runs the commit level on staged files and `pnpm check:secrets` pre-push (spec 00 §1).

- The hooks are installed by `package.json`'s `prepare` script, which runs on `corepack pnpm install`.
- **Never run a plain `pnpm install` from a temporary worktree.** Every worktree of a clone shares one `.git/hooks`, and the installed hooks record the path of the checkout that ran the install. When that worktree is removed, every commit in every worktree fails. Only the main checkout runs a plain `corepack pnpm install`; a worktree runs `corepack pnpm install --ignore-scripts`, which skips `prepare`, **before its first commit or push**, because otherwise the hooks' `corepack pnpm` jobs may start a plain install in it (reported, not reproduced; section 10).
- **A branch cut from a commit without `package.json`** (anything before B-2 reached `main`) cannot run the hooks. Commit there with `LEFTHOOK=0` and say so in the pull request, under "How it was verified".

## 3. What a pull request says

The description has these five headings, in this order, and no others:

```markdown
Refs #<n>          (a task into its batch)
Closes #<n>        (a batch, one line per task; or a .github/ task)

## What changed
## How it was verified
## Not verified
## Deferred at this level
## Open questions
```

- **What changed** — the behaviour now in the branch, file by file where that helps. Not a diary.
- **How it was verified** — what ran, and what it ran against: the command, the commit it ran against, and the target (mocks, a local production build, a preview deployment). Three things are named every time: which **design boards** ran (`pnpm test:design --board <id>`) and who ran them, which **review path** reviewed the pull request (section 5), and anything that ran **locally because CI could not run it**. Also say whether hooks were skipped with `LEFTHOOK=0`. Nothing claimed as working that was not run; nothing measured that was not measured.
- **Not verified** — everything the session could not run, and why. An empty section says "all of the above ran".
- **Deferred at this level** — what was cut to stay inside the time budget (spec 09), one line each with the reason. A check nobody can see was skipped is worse than one that failed.
- **Open questions** — what the session could not decide. A session does not decide for the owner: it writes the assumption it worked against and carries on.

`.github/pull_request_template.md` is this shape, so the headings are already there. It starts with `Closes #`; a task pull request into its batch replaces that line with `Refs #<n>`.

## 4. CI per push

`.github/workflows/ci.yml` runs on every pull request event and on every push to `main` and to `batch/**`. A batch's push therefore runs twice, once for the push and once for its draft pull request; standard runners are not metered for a public repository (D-023), so the cost is waiting time only.

| Job | Runs | Timeout |
|---|---|---|
| `static` | `ruby .github/check-workflows.rb`, then `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm check:secrets` and `pnpm check:rules` | 10 min |
| `test` | `pnpm test` | 10 min |
| `browser` | `pnpm build`, then `pnpm check:routes`, then `node scripts/perf-budget.mjs`, then `pnpm exec playwright install --with-deps chromium`, then `pnpm test:e2e`, then `pnpm test:design --port 3100` | 20 min |

Shape:

- `static` runs the four scripts `pnpm check` groups (spec 00 §2) as **separate steps**, and each of its pnpm steps carries `!cancelled()`, so one run reports every failure instead of stopping at the first. `pnpm check:rules` is called directly, so a removed script fails the step (#73; the guard that printed "skipped" is gone).
- `static` checks out the **whole history** (`fetch-depth: 0`) for `pnpm check:secrets` (rule 23). lefthook runs the same script pre-push.
- `ruby .github/check-workflows.rb` runs **ungated**, before anything else, because it is what stops a later pull request quietly loosening `permissions`, unpinning an action or dropping `persist-credentials: false`. Ruby ships with the runner image.
- Every job starts with the composite action `.github/actions/setup`, and every pnpm step is gated on its `app` output. With no `package.json` at the root the action reports `app=false`, every pnpm step skips, and the job is green with a notice. `main` was in that state until B-2's batch merged; the same jobs have done real work since, with no edit here.
- `test` includes the validation of `traces/` against the event schema (spec 00 rule 20), which is how D-005's promise — a contract change that breaks a recorded run fails the build — reaches CI. The full `pnpm check:content` is release only and is not a step.
- `browser` is gated on `!github.event.repository.private`, which fails closed when the field is absent. The repository is public, so it runs on every push. `repository` is absent from a `workflow_dispatch` payload, so this job would skip on a manual run if that trigger is ever added. It builds twice; `check:routes` and the byte budget reuse the unflagged build, `test:design` the flagged one:
  - `pnpm build` is unflagged, and `pnpm check:routes` (rule 19, #73) runs straight after it, without `--build`, because `pnpm test:e2e` then replaces `.next` with a flagged build. The script exits 2 if `NEXT_PUBLIC_E2E` is set, so it cannot read the wrong build.
  - `node scripts/perf-budget.mjs` (#239) follows over the same build: the JavaScript byte budget of spec 09 §9 (D-071, run in CI by D-073), the uncompressed bytes of the scripts the prerendered `/` loads, read from `.next/`. Its `run` is exactly that, the byte form: no `--build`, so it reads the build just made, and no `--url` or `--serve`, so no Lighthouse and no network. It is not a package script (spec 00 §2), so it is called with `node`. The script refuses a `.next/` with `NEXT_PUBLIC_E2E` inlined and a shell with the variable set, so it cannot judge the flagged build. It carries `!cancelled()` and needs the build step (`id: build`) to have succeeded: a red `check:routes` does not hide the budget, and a failed build does not turn into a second, misleading failure.
  - `pnpm test:e2e` builds again with `NEXT_PUBLIC_E2E=1` and the site origin `http://127.0.0.1:3100` (spec 00 §2) and runs the browser smoke.
  - `pnpm test:design --port 3100` runs the design suite over **every active board** (spec 08 §5.1 and §5.4, #207) against the flagged build `test:e2e` left, without `--build`, on the port whose origin that build printed into the MCP tab; the pinned boards are served on 4173. The suite asks `/e2e/states` first and stops if the build is not flagged. Its Playwright configuration runs Chromium with `--font-render-hinting=none`, so the runner lays text out unhinted, as macOS does (#213 says why that matters).
  - The byte budget, the Chromium install, `test:e2e` and `test:design` carry `!cancelled()`, so a red `check:routes` or smoke does not hide the next suite's result; the two suites also need the install to have succeeded.
  - The smoke runs as `pnpm test:e2e` with no arguments, so no `--grep` or project filter narrows it. No job or step sets `continue-on-error`, so no failing step can leave its job green, and no `env` in the workflow (top, job or step) sets `NEXT_PUBLIC_SITE_ORIGIN`: `test:e2e` builds with `http://127.0.0.1:3100`, the origin `test:design --port 3100` serves (review of #210, finding 1).
  - **Why a step and not a job of its own.** A separate job would pay setup, a flagged build and the Chromium download again (30 to 45 s on the runner, from the step times in section 10) and add a check name the ruleset does not know; in parallel it would end the run about a minute sooner. `browser` is not a required check yet, so the wall time matters less than one build and one check name.
- **Not in CI yet**: `design:source --check` and `design:tokens --check` (run by the commit hook). Wiring them in is a `.github/` task. The performance budgets that need a deployment (lab mobile LCP and CLS, the transferred bytes; spec 09 §9) stay at the milestone level. The author still runs the touched boards locally before opening a pull request (section 1); CI's run of every board does not replace that report.
- Node 24, explicitly, not from `engines.node`: that is a range, and Corepack is gone from the Node distribution from 25 on. pnpm comes through Corepack at the version `packageManager` pins, with `COREPACK_ENABLE_DOWNLOAD_PROMPT=0` set in each step that needs it, the store cached by lockfile hash with no `restore-keys`, and `pnpm install --frozen-lockfile`.
- `permissions: {}` at the top of the file, `contents: read` on each job, and `persist-credentials: false` on every checkout.
- A newer push to a pull request cancels that pull request's older run. Pushes to `main` and to batch branches each get a group of their own, so a run is never dropped when two commits land together.
- Third-party actions are pinned to a full commit SHA with the version in a comment. Keep it that way when updating one, and prove the new pin with `ruby .github/check-workflows.rb --online`.
- The comments in `ci.yml` and `.github/actions/setup/action.yml` were refreshed with #73 and #207. `claude-code-review.yml`'s header still cites roadmap F-4: changing that file needs the `skip-review` path (section 6), so it waits for the next change to the reviewer.

## 5. The review

### 5.1 The workflow

`.github/workflows/claude-code-review.yml` reviews a pull request **into `main`** once, when it is opened, reopened, or marked ready for review after being a draft. It runs Claude Code's bundled `/code-review high --comment <n>` on Opus (`--model claude-opus-5-5`) through `anthropics/claude-code-action`, and comments.

- **Which pull requests it reviews.** The job runs only when the pull request is not a draft, has no `skip-review` label, and its base is the default branch. So: a batch is reviewed when it is marked **ready** (it was opened as a draft, which the job skips); a `.github/` task is reviewed when it opens; a task pull request into a batch branch is never reviewed by it, and gets CI only.
- One run per pull request; a newer run of the same pull request cancels the running one. Timeout 30 minutes.
- Later pushes get **no** automatic review. For another one: mark the pull request a draft and ready again, or run `/code-review high --comment <n>` in a separate session.
- **The reviewing session re-runs the design boards** of every region the batch moves to `enforced` (D-022, `pnpm test:design --board <id>`). The author's own report is not evidence for a region becoming enforced.
- **It can only read and comment, and that is enforced by the disallow list and the permission mode, not by the allow list.** The job holds `contents: read`, `pull-requests: write` (posting comments is its whole output) and `id-token: write` (with no `github_token` input the action authenticates as its GitHub App through the workflow's OIDC token). It runs with `--permission-mode default`, under which anything no rule covers is denied. `Bash(git push:*)`, `Write`, `Edit`, `NotebookEdit`, `WebFetch`, `WebSearch` and the two tools that read pull-request-controlled job logs (`mcp__github_ci__download_job_log`, `mcp__github_ci__get_workflow_run_details`) are denied by name. The allow list adds only the inline-comment tool and `git diff`, `git log` and `git show`, because the action's own documentation says an allow list "is a list of common commands, not a sandbox".
- **The secret.** The first step checks for `CLAUDE_CODE_OAUTH_TOKEN`. Without it the step posts a notice, the later steps skip, and the job ends having reviewed nothing: the fallback applies (section 5.3).
- **Fork pull requests get no automatic review, and that is correct.** `on: pull_request` (not `pull_request_target`) means a fork's code never runs in a job holding the secret, and no step sets the action's `allow_fork_prs`. A fork pull request takes the fallback path. Do not "fix" that with `pull_request_target`.

### 5.2 The runtime and contact batch, and Copilot

**`/security-review`.** The runtime and contact batch (section 1.2) gets the workflow's review and, in addition, `/security-review` run by a fresh session that did not write the batch, on a checkout of the batch branch. The session posts its findings as one comment on the batch pull request. The workflow does not run it; the orchestrating session starts it when it marks the batch ready, and the batch description names it under "How it was verified".

**Copilot.** GitHub Copilot also reviews pull requests into `main`, requested automatically by the ruleset (section 9, D-024) when a pull request opens, not on each push and not on drafts. A second ruleset does the same for every task pull request into a `batch/**` branch (D-036); it holds no other rule and blocks nothing. Neither ruleset has produced a review yet: on #140, the first task pull request after the second ruleset, none appeared, automatically or by hand. It is a second, independent reviewer on a different model, and it costs no Actions minutes.

- It comments only, and is not a required approval.
- Its findings are handled exactly like Claude's (section 5.4).
- Whether the ruleset requests it when a draft batch is marked ready, rather than only when a pull request opens, **has not been verified**. If no Copilot review appears on a batch, request one from the pull request's reviewers and say so under "Not verified". On pull request #54 none appeared, automatically or by hand, so the account's Copilot plan is the first thing to check (B-7).

### 5.3 The fallback

When the secret is not set, Actions cannot run, or the workflow was skipped on purpose (section 6), the review still happens: **a fresh session runs `/code-review high` on the pull request and posts the result as a pull request comment.** It must be a session that did not write the branch. The pull request description says which path reviewed it, under "How it was verified".

### 5.4 When a finding is addressed

Every finding, from any reviewer, gets exactly one of these from the authoring session:

1. **Fixed** — a commit on the branch, and a reply naming the commit.
2. **Answered** — a reply saying why it is not a problem, or why the code is deliberately that way. An answer is an argument, not "won't fix".
3. **Deferred** — a new issue, linked in the reply, when the finding is real but out of scope. Add it to the project with its Kind, Area and Status (section 9).

A pull request with a finding that has none of the three is not ready to merge. The owner does not have to guess which findings were taken seriously. A session never reviews its own work.

## 6. When something goes wrong

- **CI is red.** Fix it on the branch. A red check is never merged and never explained away. If the failure is in a check this task did not touch, say so in the pull request and open an issue for it; do not disable the check.
- **Actions cannot run** — an outage, or the account's spending limit. No job starts, and every check fails within seconds with a message about the job not being started. Nothing in the workflow files is at fault and nothing in them can fix it. Run the pull request level locally, write in "How it was verified" exactly what ran locally and that CI did not run, and use the review fallback. Only the owner can clear a billing block, in GitHub's Billing and plans. Standard runners are not metered for this public repository (D-023), so a billing block should not recur; it emptied the private minutes once, in November 2026.
- **A job ends with zero steps run.** It did not run, whatever colour the check is. Say so in "Not verified" and take the fallback path for anything it was supposed to prove.
- **The secret is missing.** The review job does not fail; it posts a notice and ends (section 5.1). Use the fallback.
- **The pull request changes `claude-code-review.yml` itself.** Do not let that workflow review it: the run would use the proposed version of the reviewer, with the repository secret. Label the pull request `skip-review` and use the fallback. Changes to CI that are not the reviewer belong in `ci.yml` or `.github/actions/setup`, which this rule does not touch.
  **This is a convention, not a control, and that is an accepted risk.** On a same-repository pull request the workflow that runs is the pull request's own version and secrets are available, so anyone who can push a branch here can rewrite that file, and the same person applies the label. With one account and one owner nothing is gained by pretending otherwise. The moment a second account gets push access, the secret moves into a GitHub Environment with required reviewers.
- **The hooks fail on every commit** with a missing path. They were installed from a worktree that no longer exists (section 2). Run `corepack pnpm install` in the main checkout; until `main` has a `package.json`, commit with `LEFTHOOK=0` and say so.
- **`main` moved.** Bring it into the batch branch and let CI run again before marking it ready.

## 7. Sessions running in parallel

Several sessions work on different issues at the same time, each in its own worktree. They do not coordinate at run time, so the rules are about files.

- **One file has one owner per task.** A task writes the files its issue and spec name, and nothing else. A session that needs a change in someone else's file writes the request in its pull request under "Open questions" instead of making it.
- **Append-only by file, not by line.** Session logs are one file each, so two pull requests never touch the same log.
- **`docs/STATUS.md` changes when the plan changes** — a batch starts, the order of work moves, or something waits on the owner. A task's own progress lives in its issue, its pull request and its log file.
- **`docs/ROADMAP.md` and `docs/DECISIONS.md`** are edited by the task that owns the change. A new decision is a new entry that names what it supersedes; entries are never rewritten in place.
- `tools/sync_roadmap_issues.py` runs only after `docs/ROADMAP.md` changes on `main`, by the session or the owner making that change. A task session does not run it.
- A worktree never runs a plain `pnpm install`, only `--ignore-scripts` (section 2).

## 8. Deep review

Per batch the review is one pass at `high` over the batch's diff, plus `/security-review` for the runtime and contact batch. The thorough pass happens **once per milestone**, inside the deep pass that spec 09 defines: `/code-review high` over the milestone's whole diff, `milestone/<previous letter>..HEAD`, and `/security-review` once more before launch (W-7, W-8). The owner creates the tag `milestone/<letter>` (`milestone/b`, `milestone/u`) on the commit the pass accepted, so the next milestone has a range to diff from. For milestone B, the first after the restart, the range starts at `e371530`, the last commit of `main` before it (D-033). Each finding becomes an issue; nothing is fixed during the pass.

## 9. The project and the owner's steps

**The project.** Every issue is in the project at <https://github.com/users/shubooff/projects/4>, with the fields of `tools/project.json` (Status, Kind, Area, Origin), set with `tools/project_item.py`. Origin is `Roadmap` for a task of `docs/ROADMAP.md` (the sync tool sets it) and `Found` for an issue filed during the work; the views **Milestones** (`origin:Roadmap`) and **Bugs and found issues** (`origin:Found`) split the project by it, beside **All issues**.

- A session sets `In progress` when it starts a task and `In review` when it opens the task's pull request.
- **`Done` comes only from the project's own workflows, "Item closed" and "Pull request merged"**, which the owner switched on (B-7): closed issues reach `Done` within seconds of closing (read from the project on 2026-12-05). Never set it by hand or from a script; `project_item.py` refuses it.
- A bug or gap found and not fixed: open an issue, add it to the project with its Kind, Area and Origin `Found`, and Status `Todo` when it belongs to the current milestone, otherwise `Backlog`.

**The owner's steps.** These cannot be done from a session.

1. **The project's workflows** (B-7). "Item closed → Done" and "Pull request merged → Done" at the project's Workflows page; they cannot be set through the API. Both are on.
2. **The review secret.** Spec 06 owns the account steps. One detail belongs here: the token prints across two lines, so pasting it into the `gh secret set` prompt keeps only the first. Pipe it instead — `pbpaste | tr -d '[:space:]' | gh secret set CLAUDE_CODE_OAUTH_TOKEN --repo shubooff/agent-giorgi` — and run `claude setup-token` in iTerm, not the desktop app's `!` prompt, which masks it.
3. **Actions billing**, if a block ever recurs (section 6).
4. **Copilot.** Confirm the plan includes automatic code review (section 5.2).
5. **A milestone tag after each deep pass**: `milestone/<letter>` (section 8).
6. **Merging into `main`.** Every batch and every `.github/` task, with a merge commit, unless the orchestrating session merged it under D-038.
7. **The ruleset on `main`** (D-024), which exists (id 28295549, created 2026-11-28):
   - a pull request is required before merging, with **zero** required approvals, because every pull request is opened under the owner's account and GitHub does not let an author approve their own,
   - the status checks `static` and `test` are required,
   - force pushes and deletion of `main` are blocked,
   - a Copilot code review is requested automatically when a pull request opens (not on each push, not on drafts).

   Add `browser` as a required check once it has passed on `main` with real steps. Changing the ruleset is the owner's call.
8. **The ruleset on batch branches** (D-036), which exists (id 28507936, created 2026-12-01 by a session on the owner's yes): it targets `refs/heads/batch/**` and holds only the Copilot code review rule, once when a pull request opens (not on each push, not on drafts).

## 10. How this is verified

- **The spec against the files.** Each statement in sections 4 and 5.1 is a line in `ci.yml`, `claude-code-review.yml` or `.github/actions/setup/action.yml`, read on 2026-12-01 while writing this spec. A change to either side changes both.
- **The workflow shape.** `ruby .github/check-workflows.rb` asserts, over the three files, that they parse and that their jobs, triggers, concurrency, permissions, timeouts, step guards, fork safety and action pins are what sections 4 and 5 say, and that `browser`'s six steps run in order, reuse their builds without `--build` or `NEXT_PUBLIC_E2E`, and serve the design suite on `playwright.config.ts`'s port; that the byte budget's `run` is exactly `node scripts/perf-budget.mjs` and that its `if` is exactly `${{ !cancelled() && steps.setup.outputs.app == 'true' && steps.build.outcome == 'success' }}`, whitespace aside, so no `always()` or `|| true` can widen it; that the smoke's `run` is exactly `pnpm test:e2e`; that no job or step sets `continue-on-error`; and that no `env` in `ci.yml`, at the top, on a job or on a step, sets `NEXT_PUBLIC_SITE_ORIGIN`. It runs in `static` and needs nothing installed. It checks shape, not behaviour: only a real run proves a workflow does what it says.
- **The action pins.** `ruby .github/check-workflows.rb --online` compares each pinned SHA with the tag in its comment. All four matched on 2026-11-28 and again on 2026-12-05 (#210) (`actions/checkout` v7.0.1, `actions/setup-node` v7.1.0, `actions/cache` v6.1.0, `anthropics/claude-code-action` v1.0.290).
- **CI on the public repository.** `static`, `test` and `browser` passed on `main` on 2026-11-28 (run 46157436641) with every application step skipped, because `main` had no `package.json`. Since B-2's batch they do real work: on `main` at `42ba0c1` (run 47435588366, 2026-12-04) all three passed with their application steps.
- **`check:routes` and the design suite on the runner** (#73, #207; pull request #210, run 47487865293, head `528b47e`, 2026-12-05): `static` 21 s, `test` 24 s, `browser` 6 min 55 s. Inside `browser`: setup 6 s, `pnpm build` 9 s, `pnpm check:routes` under 1 s (11 assertions, 0.5 s between its first and last line), the Chromium install 14 s, `pnpm test:e2e` 5 min 12 s (257 passed, one flaky on retry: the live-region test of #187), `pnpm test:design --port 3100` 69 s (219 passed in 1.1 min). The first run of the suite there (run 47443887356, head `5c50330`, without the hinting flag) took 93 s and failed four gate regions at 820; #213 records why.
- **The new checks of `check-workflows.rb`** (#73, #207) were each made to fail once: against `main`'s `ci.yml`, and with `--build` added to `check:routes` and to `test:design`. The three added by the review of #210 (finding 1) were each made to fail once on a mutated `ci.yml`, restored after each: `continue-on-error: true` on the design suite's step and on the `static` job; `pnpm test:e2e --grep nothing`; and `NEXT_PUBLIC_SITE_ORIGIN` set on the smoke's step, at the workflow's top and on the `browser` job. Each mutation failed its own check and no other.
- **The byte budget's step** (#239, 2026-12-05). Its two new checks and the two it widened were each made to fail on a mutated `ci.yml`, restored after each: `main`'s `ci.yml` (no step) failed the order, the exact-`run` and the gate checks; `--build` added failed the reuse and the exact-`run` checks; `--url https://example.com` the exact-`run` check; the build-success condition dropped the gate check; `NEXT_PUBLIC_E2E: "1"` on the step the reuse check; the step moved after the Chromium install the order check. Once the gate check compared the whole `if` (review of #247, finding 3), each of these failed it and nothing else: `always() || (…the gate…)`, `…the gate… || true`, the build condition dropped, `!cancelled()` dropped and the `app` condition dropped; the gate with extra spaces passed. Locally, on macOS, `node scripts/perf-budget.mjs` passed over an unflagged `corepack pnpm build` (721,433 bytes uncompressed against 760,000, 0.64 s) and exited 1 over a build made with `NEXT_PUBLIC_E2E=1` ("`.next/` is a flagged build") and in a shell with the variable set. On the runner (pull request #247, run 47554073870, head `277acf9`): `static` 21 s, `test` 25 s, `browser` 7 min 37 s; the byte budget's step about 1 s, between `check:routes` and the Chromium install, printing 9 scripts, **721,433 bytes uncompressed** (218,767 gzip -9, 188,397 brotli 11): the same figure as the macOS build of that commit.
- **The review job's permissions.** Reasoned from GitHub's permission model and the action's documentation at the pinned commit, not from a run. Not verified until a run posts a comment.
- **The batch flow of D-034.** Exercised by batches b-2 to b-16 (B-1 went to `main` alone, as #134), each merged into `main` as one pull request. That a draft batch is reviewed by the workflow when marked ready follows from the trigger list and the job's draft condition; that Copilot is requested at the same moment is not verified (section 5.2).
- **The hooks note.** On 2026-12-01 this clone's `.git/hooks/pre-commit` called lefthook through a path in a removed scratchpad checkout. Since B-2 the main checkout's install points them at a real path; in the week of 2026-12-01 the hooks were re-pointed twice after work in worktrees that had not installed with `--ignore-scripts`; that the hooks' own jobs started the install is the orchestrator's account, not reproduced. That is why a worktree installs with `--ignore-scripts` before its first commit.
