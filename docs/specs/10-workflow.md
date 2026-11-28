# Spec 10 — Workflow: branches, pull requests, CI and review

> Roadmap tasks: **F-4** (this spec and the workflow files), F-5 (the `package.json` scripts CI
> calls), F-6 (owner: the `CLAUDE_CODE_OAUTH_TOKEN` secret), P-8 (the deep pass), P-9 (owner: make
> the repository public and add the ruleset).
> Decisions: **D-025** (tasks merge into a batch branch on CI alone; each batch is reviewed once
> before `main`), **D-023** (the repository is public from 2026-11-28 and CI is the gate; supersedes
> D-017) and **D-024** (a ruleset protects `main`, and Copilot reviews alongside Claude).
>
> **Read this first.** This spec was drafted while the repository was private. It is public now, so
> every "once the repository is public" and "from P-9" below describes the current state, and every
> "while the repository is private" describes a state that has ended. Section 6's rules for when
> Actions cannot run still apply to any outage.
> Assumes spec 00 (conventions) for the rules table and the script names, spec 09 (quality and
> testing) for the three levels, the time budget and the milestone deep pass, spec 08 for the board
> manifest, and spec 06 section 3 for the review token.

This spec is how work moves from an issue to `main`. One rule holds all of it together: **nothing
reaches `main` without one review by a Claude session that did not write it, and only the owner
merges into `main`.** Tasks are grouped into batches so that one review covers several of them
(D-025).

## 1. The life of a task

1. **Pick an issue.** Read it, the spec it names, and the decisions that spec cites.
2. **Set the status** to `In progress`: `python3 tools/project_item.py <n> --status "In progress"`.
   The project's fields and their values are listed once, in `AGENTS.md`, "Issues and the project".
3. **Branch.** From the current batch branch, which `docs/STATUS.md` names under "Now":
   `git fetch origin && git checkout -b <id>-<slug> origin/batch/<name>`. A task reviewed alone
   (see "Batches" below) branches from `origin/main` instead.
   The name is the issue's ID and a short slug, all lower case: `g-3-graph-reducer`,
   `f-4-workflow`. One issue, one branch, one pull request.
4. **Work.** Commit as often as is useful. Never commit to `main`.
5. **Check.** Run the pull request level that CI cannot run here: `pnpm check` locally if CI is
   blocked, the browser smoke, and the boards whose regions the diff touches (spec 09 section 1).
6. **Log.** Add `docs/log/YYYY-MM-DD-<slug>.md` in the format of `docs/log/README.md`: what was
   done, how it was verified. One file per session, never an edit to another entry.
7. **Push and open the pull request** into the batch branch (`--base batch/<name>`). Title is the
   issue title (`<ID> · <title>`). The body starts with `Refs #<n>` and follows section 3. It is
   `Refs`, not `Closes`: GitHub ignores closing keywords in a pull request whose base is not the
   default branch, so the issue is closed by the batch pull request instead.
8. **Set the status** to `In review`: `python3 tools/project_item.py <n> --status "In review"`.
9. **Merge into the batch.** When CI is green on the pull request, the session that wrote it
   merges it into the batch branch (see "Batches"). No review happens here. The issue stays open
   and `In review`: GitHub closes an issue only when its pull request reaches `main`.
10. **The batch is reviewed and the owner merges it** into `main` (section 5). `Done` follows from
    the project's workflows (section 9) and is never set by hand or by a script.

**A task reviewed alone** (the list is under "Batches") differs in four steps: it branches from
`origin/main` (step 3); its pull request goes into `main` and its body starts with `Closes #<n>`
(step 7); it is reviewed there by Claude and Copilot (section 5) and the session fixes the
findings; and it is never merged by a session: the owner merges it (step 9 does not apply).

A session that cannot finish a task says so in the pull request and leaves the issue open. It does
not merge, and it does not close the issue.

### Batches

A batch is a group of tasks that depend on each other, usually three to five, reviewed together.
The owner's words (2026-11-28): "do multiple prs and then review once to work fast and cost less".

- **The batch branch** is `batch/<name>` (`batch/m1`, `batch/m2-graph`), created from `origin/main`
  by the session that starts the batch: `git push origin origin/main:refs/heads/batch/<name>`.
  `docs/STATUS.md` names the current batch and its tasks. One batch is open at a time unless two
  share no files.
- **A task merges into the batch on CI alone.** The authoring session merges its own pull request
  once `static` and `test` are green **on a head that contains the batch branch's current head**:
  if the batch has moved since the checks ran, merge `origin/batch/<name>` into the task branch,
  push, and wait for the checks again. Nothing on GitHub enforces this (the ruleset covers `main`
  only), so it is this rule that keeps the batch green. Then, locally, `git merge --no-ff
  origin/<id>-<slug>` on the batch branch and push. Local, not through GitHub, so the merge commit
  carries the repository's configured address; GitHub then shows the pull request as merged.
- **The batch branch is built on every push** (`ci.yml` runs on `batch/**`). If it goes red, the
  session whose merge broke it fixes it before any other task merges.
- **The batch pull request** goes from `batch/<name>` to `main`, opened by the orchestrating
  session when the batch's tasks are in. Its title is `Batch <name>: <ID>, <ID>, …`. Its body has
  one `Closes #<n>` line per task, taken from the merged task pull requests
  (`gh pr list --base batch/<name> --state merged`) and not from memory, then the five headings of
  section 3, summarising the tasks' own descriptions. This is the pull request Claude and Copilot
  review (section 5).
- **No task pull request may be open against a batch when it merges.** Before the batch merges into
  `main`, `gh pr list --base batch/<name> --state open` must be empty: each open one is merged into
  the batch or closed first. GitHub retargets an open pull request to `main` when its base branch
  is deleted, and there it would get no review, because reviews are requested only when a pull
  request opens.
- **Findings** on the batch are fixed by commits pushed to the batch branch, each reply naming the
  commit. Nobody rewrites the batch branch's history.
- **The owner merges the batch** with a merge commit, so each task's commits stay visible on
  `main`. The batch branch is deleted afterwards.
- **Reviewed alone, never batched:** a task that touches `/api/agent`, `/api/contact` or anything
  under `.github/`. It branches from `origin/main` and opens its pull request into `main`, as a
  batch of one. If it needs work that is still in an open batch, it waits for that batch to merge.
  A pull request that changes `claude-code-review.yml` also carries the `skip-review` label and is
  reviewed by a separate session (section 6).
- **Size.** If a batch's diff passes about 1,500 changed lines of code before its tasks are all in,
  open the batch pull request with what is there and start a new batch for the rest. A review of a
  very large diff reads less carefully.

What this costs: a problem is found after later tasks have built on it, so a fix can touch more
code. Keeping a batch to one dependency group is what limits that.

## 2. Branches and commits

- Branch off the batch branch (or `origin/main` for a task reviewed alone), never off another
  task's branch.
- `main` takes changes only through a pull request: a batch, or a task reviewed alone. The
  bootstrap commits made before this spec existed are the one recorded exception.
- A commit message says what changed in the imperative, and ends with the
  `Co-Authored-By:` line for the model that wrote it.
- `lefthook` runs the commit level on staged files (spec 09 section 1) and `pnpm check:secrets`
  pre-push, so rule 10 is enforced before a secret can reach the remote as well as after.
- Rebase or merge `main` into the branch if `main` has moved and the pull request conflicts. Never
  force-push over someone else's commits; a session's own branch is its own to rewrite.
- Secrets are never committed. `.env*` files other than `.env.example` are never read (rule 10).

## 3. What a pull request says

The description has these five headings, in this order, and no others:

```markdown
Closes #<n>

## What changed
## How it was verified
## Not verified
## Deferred at this level
## Open questions
```

- **What changed** — the behaviour now in the branch, file by file where that helps. Not a diary.
- **How it was verified** — what ran, and what it ran against: the command, the commit it ran
  against, and the target (mocks, a local production build, a preview deployment). Three things are
  named every time: which **design boards** ran (`pnpm test:design --board <id>`) and who ran them,
  which **review path** reviewed the pull request (section 5), and anything that ran **locally
  because CI could not run it**. Nothing claimed as working that was not run; nothing measured that
  was not measured.
- **Not verified** — everything the session could not run, and why. An empty section says "all of
  the above ran".
- **Deferred at this level** — what was cut to stay inside the time budget (spec 09 section 5), one
  line each with the reason. A check nobody can see was skipped is worse than one that failed.
- **Open questions** — what the session could not decide. A session does not decide for the owner:
  it writes the assumption it worked against and carries on.

`.github/pull_request_template.md` is this shape, so the headings are already there.

## 4. CI per push

`.github/workflows/ci.yml`, on every push to a pull request and to `main`. It runs **the fast part
of the pull request level** (spec 09 section 1). The rest of that level — the browser smoke and the
touched design boards — runs in the authoring session until the repository is public; the milestone
level runs in the deep pass. While the repository is private its minutes are metered (D-017), and
running everything on every push is what emptied them in the reference project in three days.

| Job | Runs | Timeout |
|---|---|---|
| `static` | `ruby .github/check-workflows.rb`, then `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm check:secrets`, and `pnpm check:rules` when that script exists | 10 min |
| `test` | `pnpm test` | 10 min |
| `browser` | `pnpm build`, then `pnpm test:e2e` — **only once the repository is public** | 20 min |

Shape:

- `static` runs the four scripts `pnpm check` groups (spec 00 section 2) as **separate steps**, not
  as `pnpm check`, and every step runs even after an earlier one failed, so one run reports every
  problem instead of stopping at the first.
- `pnpm check:secrets` is rule 10's only automated enforcement (R22), so `static` checks out the
  whole history (`fetch-depth: 0`) for it. `lefthook` runs the same script pre-push.
- `ruby .github/check-workflows.rb` runs **ungated**, before anything else, because it is what
  stops a later pull request quietly loosening `permissions`, unpinning an action or dropping
  `persist-credentials: false`. Ruby ships with the runner image.
- Both fast jobs **pass by skipping** while the repository has no `package.json` at its root. The
  composite action `.github/actions/setup` reports `app=false`, every pnpm step skips, and the job
  is green with a notice. F-5 scaffolds the application and the same jobs start doing work with no
  edit here.
- **Trace and content validation.** D-005's promise — a contract change that breaks a recorded
  trace fails the build — reaches CI through `pnpm test`, which includes the `traces-validate`
  check (spec 09 section 7.3). The full `pnpm check:content` is release only (spec 00 section 2)
  and is not a step here.
- `browser` is gated on `!github.event.repository.private`, which fails closed when the field is
  absent. Actions minutes on standard runners stop being metered when the repository goes public,
  so this job switches itself on at launch (P-9), and from then it runs **on every pull request
  push** with a 20-minute timeout: a build, a browser download and the smoke suite do not fit in
  ten. `repository` is absent from a `workflow_dispatch` payload, so this job would skip on a manual
  run if that trigger is ever added.
- **Still missing from `browser`,** and to be added with F-7: the touched design boards (R19). It
  needs spec 08's region-to-board manifest and a changed-files step, so until then the author and
  the reviewing session run those boards by hand (sections 3 and 5).
- **The JavaScript byte budget** (spec 09 section 2) needs build output, and nothing builds in CI
  while the repository is private. Before launch it is therefore run by the authoring session and
  named in the description; from P-9 it runs in `browser`.
- Node 24, explicitly, not from `engines.node`: that is a range, and Corepack is gone from the Node
  distribution from 25 on. pnpm comes through Corepack at the version `package.json` pins in
  `packageManager`, with the store cached by lockfile hash and `pnpm install --frozen-lockfile`.
  F-5 must set `packageManager`, or Corepack has no version to enable.
- `permissions: {}` at the top of the file, `contents: read` on each job, and
  `persist-credentials: false` on every checkout.
- A newer push to a pull request cancels that pull request's older run. Pushes to `main` each get
  a group of their own, so a run is never dropped when two commits land together.
- Third-party actions are pinned to a full commit SHA with the version in a comment. Keep it that
  way when updating one, and prove the new pin with `ruby .github/check-workflows.rb --online`.

## 5. The review

### The normal path

`.github/workflows/claude-code-review.yml` reviews a pull request **into `main`** (a batch, or a
task reviewed alone) **once**, when it is opened, reopened, or marked ready for review after being
a draft. Pull requests into a batch branch are not reviewed; they get CI. It runs Claude Code's bundled
`/code-review high` through `anthropics/claude-code-action` and comments.

- Drafts are skipped. A pull request labelled `skip-review` is skipped.
- One run per pull request; a newer run cancels the running one.
- Later pushes get **no** automatic review. For another one: mark the pull request a draft and
  ready again, or run `/code-review high --comment <n>` in a separate session.
- **The reviewing session re-runs the design boards** of every region the pull request moves to
  `enforced` (R19, `pnpm test:design --board <id>`). The author's own report is not evidence for a
  region becoming enforced. Until the boards exist (F-7) there is nothing to re-run.
- **It can only read and comment, and that is enforced by the disallow list and the permission
  mode, not by the allow list.** The job holds `pull-requests: write` because posting comments is
  its whole output, `contents: read` and never write, and `--permission-mode default`, under which
  anything no rule covers is denied. `Write`, `Edit`, `WebFetch`, `WebSearch`, `git push` and the
  two tools that read pull-request-controlled job logs are denied by name. The allow list only adds
  the inline-comment tool and read-only git, because the action's own documentation is explicit
  that an allow list "is a list of common commands, not a sandbox".
- **Fork pull requests get no automatic review, and that is correct.** `on: pull_request` (not
  `pull_request_target`) means a fork's code never runs in a job holding the secret, and the
  action's `allow_fork_prs` default of false says the same from its side. After P-9 a fork pull
  request takes the fallback path. Do not "fix" that with `pull_request_target`.

### Copilot, alongside Claude

GitHub Copilot also reviews every pull request, requested automatically by the ruleset on `main`
(section 9, D-024) when the pull request opens. It is a second, independent reviewer, not a
replacement: it runs on a different model with different habits, and it costs no Actions minutes.

- It comments only. It is not a required approval, because nothing here requires one.
- It reviews once, on open, like the Claude review. Later pushes are not re-reviewed automatically.
- Its findings are handled exactly like Claude's ("When a finding is addressed", below): fixed,
  answered or deferred, each with a reply.
- If no Copilot review appears on a pull request, the description says so under "Not verified". The
  first thing to check is the account's Copilot plan, which has not been confirmed to include
  automatic review.

### The fallback

When the `CLAUDE_CODE_OAUTH_TOKEN` secret is not set, or Actions minutes are exhausted, or the
workflow was skipped on purpose (section 6), the review still happens: **a fresh session runs
`/code-review high` on the pull request and posts the result as a pull request comment.** It must
be a session that did not write the branch. The pull request description says which path reviewed
it, under "How it was verified".

### When a finding is addressed

Every finding gets exactly one of these, from the authoring session:

1. **Fixed** — a commit on the branch, and a reply naming the commit.
2. **Answered** — a reply saying why it is not a problem, or why the code is deliberately that
   way. An answer is an argument, not "won't fix".
3. **Deferred** — a new issue, linked in the reply, when the finding is real but out of this
   task's scope. Add it to the project with its Kind, Area and Status (section 9).

A pull request with a finding that has none of the three is not ready to merge. The owner does not
have to guess which findings were taken seriously.

## 6. When something goes wrong

- **CI is red.** Fix it on the branch. A red check is never merged and never explained away. If
  the failure is in a check this task did not touch, say so in the pull request and open an issue
  for it; do not disable the check.
- **Actions cannot run** — the spending limit is reached, or the included minutes are exhausted.
  No job starts: every check fails in about two seconds with "The job was not started because
  recent account payments have failed or your spending limit needs to be increased". Nothing in
  the workflow files is at fault and nothing in them can fix it. Run the pull request level
  locally, write in "How it was verified" exactly what ran locally and that CI did not run, and use
  the review fallback above. Only the owner can clear it, in GitHub's Billing and plans; making the
  repository public ends the metering for good (P-9).
- **A job ends with zero steps run.** It did not run, whatever colour the check is. Treat it like a
  check that never happened: say so in "Not verified" and take the fallback path for anything it
  was supposed to prove.
- **The secret is missing.** The review workflow does not fail. Its first step looks for the token,
  and when there is none it posts a notice and the job ends with no further step — which is the case
  above. Use the fallback.
- **The pull request changes `claude-code-review.yml` itself.** Do not let that workflow review it:
  the run would use the proposed version of the reviewer, with the repository secret. Label the
  pull request `skip-review` and use the fallback. The pull request that first adds the workflow is
  the same case. Changes to CI that are not the reviewer belong in `ci.yml` or
  `.github/actions/setup`, which this rule does not touch.
  **This is a convention, not a control, and that is an accepted risk.** On a same-repository
  pull request the workflow that runs is the pull request's own version and secrets are available,
  so anyone who can push a branch here can rewrite that file, and the same person applies the
  label. With one account and one owner, nothing is gained by pretending otherwise. The moment a
  second account gets push access, the secret moves into a GitHub Environment with required
  reviewers, which is the only mechanism that puts a human in front of a secret.
- **`main` moved.** Bring it in and run the pull request level again before asking for the merge.

## 7. Sessions running in parallel

Several sessions work on different issues at the same time, each in its own worktree. They do not
coordinate at run time, so the rules are about files.

- **One file has one owner per task.** A task writes the files its issue and spec name, and
  nothing else. A session that needs a change in someone else's file writes the request in its
  pull request under "Open questions" instead of making it.
- **Append-only by file, not by line.** Session logs are one file each
  (`docs/log/YYYY-MM-DD-<slug>.md`), so two pull requests never touch the same log.
- **`docs/STATUS.md` changes only when the plan changes** — the order of work, or what waits on
  the owner. A task's own progress lives in its issue, its pull request and its log file.
- **`docs/ROADMAP.md` and `docs/DECISIONS.md`** are edited by the task that owns the change. A new
  decision is a new entry that names what it supersedes; entries are never rewritten in place.
- `tools/sync_roadmap_issues.py` is run only after `docs/ROADMAP.md` changes on `main`, by the
  session or the owner doing that change. A task session does not run it.

## 8. Deep review

Per pull request the review is one pass at `high` over that diff. The thorough pass happens
**once per milestone**, inside the deep pass that spec 09 section 8 defines (P-8 for the launch
milestone): `/code-review high` over the milestone's whole diff, which is `m<N-1>-done..HEAD`, and
`/security-review` before launch. The owner creates the tag `m<N>-done` once the pass is accepted
(R24), so the next milestone has a range to diff from; for the first milestone the range starts at
the repository's first commit. Each finding becomes an issue. This is deliberate: an hour of checks
on every pull request is what the reference project paid for and stopped doing.

## 9. The owner's steps

These cannot be done from a session.

1. **The review secret** (F-6). Spec 06 section 3 owns the steps. One detail belongs here, because
   it is specific to this workflow: the token prints across two lines, so pasting it into the
   `gh secret set` prompt keeps only the first line. Pipe it instead —
   `pbpaste | tr -d '[:space:]' | gh secret set CLAUDE_CODE_OAUTH_TOKEN --repo shubooff/agent-giorgi`
   — and run `claude setup-token` in iTerm, not the desktop app's `!` prompt, which masks it.
2. **Actions billing.** No job can start while the account's spending limit is reached (section 6).
   GitHub's Billing and plans is the only place this clears.
3. **The project's workflows.** Switch on "Item closed → Done" and "Pull request merged → Done" at
   <https://github.com/users/shubooff/projects/4> → Workflows. They cannot be set through the API,
   and until they are on, `Done` is never reached. Nothing else sets `Done`.
4. **A milestone tag after each deep pass** (R24): `m<N>-done` on the commit the pass accepted, so
   section 8's next review has a range.
5. **The ruleset on `main`** (D-024). The owner asked for it on 2026-11-28, to be added by a
   session once this spec's pull request is merged, so that the checks it requires exist. One
   ruleset:
   - require a pull request before merging, with **zero** required approvals: every pull request is
     opened under the owner's account, and GitHub does not let an author approve their own,
   - require the status checks `static` and `test`,
   - block force pushes and deletion of `main`,
   - request a Copilot code review automatically when a pull request opens (not on each push, not
     on drafts).

   Add `browser` as a required check once it has passed on `main` at least once. Changing the
   ruleset afterwards is the owner's call.

## 10. How this is verified

- **The spec against the files.** Each statement in sections 4 and 5 is a line in
  `.github/workflows/ci.yml`, `.github/workflows/claude-code-review.yml` or
  `.github/actions/setup/action.yml`. A change to either side changes both.
- **YAML and workflow shape.** `ruby .github/check-workflows.rb` asserts, over the three files,
  that they parse and that their jobs, triggers, concurrency, permissions, timeouts, step guards,
  fork safety and action pins are what sections 4 and 5 say. It runs in `static` and needs nothing
  installed. It checks shape, not behaviour: only a real run proves a workflow does what it says.
- **The action pins.** `ruby .github/check-workflows.rb --online` compares each pinned SHA with the
  tag in its comment, dereferencing annotated tags. All four matched on 2026-11-28
  (`actions/checkout` v7.0.1, `actions/setup-node` v7.1.0, `actions/cache` v6.1.0,
  `anthropics/claude-code-action` v1.0.290), checked independently by the review session as well.
- **The review job's permissions.** Reasoned from GitHub's permission model and the action's own
  documentation at the pinned commit, **not** from a run: posting a pull-request comment needs
  `pull-requests: write`, and `id-token: write` is needed because with no `github_token` input the
  action authenticates as its GitHub App through the workflow's OIDC token. Not verified until a
  run posts a comment.
- **CI skipping cleanly.** The `static` and `test` jobs are green on a pull request in a
  repository with no `package.json`. Not proven yet: on F-4's own pull request no job started,
  because the account's Actions spending limit was reached (section 6). The first run after the
  owner clears it is the proof.
- **CI doing work.** F-5's CI half is `static` and `test` only while the repository is private,
  because `browser` is the only job that builds or starts a browser and it is switched off. So:
  F-5 is done when `pnpm check`, `pnpm build` and `pnpm test:e2e` pass locally **and** `static` and
  `test` pass in CI with real steps. (`docs/ROADMAP.md`'s F-5 says "pass locally and in CI" without
  that distinction; the orchestrator owns that file.)
- **The review path.** The first pull request opened after the owner sets the secret gets exactly
  one Claude review, with no owner action. Until then, each pull request names the fallback session
  that reviewed it.
- **The browser job.** It is skipped on every run while the repository is private — the one thing
  CI has confirmed so far — and appears by itself on the first pull request after P-9 makes the
  repository public.
