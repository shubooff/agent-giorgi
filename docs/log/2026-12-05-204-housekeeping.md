### 2026-12-05 — #204 Housekeeping after milestone U

The repository side of #204, the only task of batch `batch/b-17`. The project side (the Origin field on all items, the three views, #187's milestone, #184's title) was done by the orchestrating session before this one.

#### What was done

**Tools.**

- `tools/project.json` lists the field `Origin` with `Roadmap` and `Found`.
- `tools/project_item.py` takes `--origin` (its choices come from the config); the usage example for a found bug includes `--origin Found`.
- `tools/sync_roadmap_issues.py` reads each item's Origin and sets `Roadmap` on every roadmap task's item, on the ones it adds and on the ones it finds without it. It mirrors Kind and Area, which it keeps in step, because a task of the roadmap is `Roadmap` by definition. Its docstring no longer names the first plan's milestone `M0 — Foundations`; it says "the roadmap's first milestone". The tool was not run.

**`AGENTS.md`.** Issues and the project: Origin and what each value means; the three views; a found issue gets `--origin Found`; the project workflows are on. Commands: `project_item.py` shows `[--origin Found]`. Environment notes: a worktree runs `corepack pnpm install --ignore-scripts` before its first commit or push, because otherwise the hooks' `corepack pnpm` jobs start a plain install there that re-points the shared hooks; `agent-browser` is called through `corepack pnpm exec`, and ffmpeg 9.1 is installed.

**`docs/STATUS.md`**, rewritten: milestone B's two open issues and what is left of B-7; milestone U with every roadmap task closed, the QA pass and its findings, and what is still open; batches b-10 to b-17 one line each; how work runs as it does now (Copilot has reviewed nothing; batches are reviewed by the fallback); the owner's list; and the "What has been verified" table, each row naming what ran against what.

**Corrections of statements batches b-10 to b-16 made stale**, each the smallest change:

1. `docs/ROADMAP.md`, S-5's body: the card leaves its mock by passing `contactTarget={CONTACT_PATH}` in `Board` (D-057, D-059 item 2). **The body of one roadmap task changed, so the sync tool should run once this reaches `main`** (not run here).
2. `docs/specs/04-agent-runtime.md` §8: the same one-line change for S-5.
3. `docs/specs/10-workflow.md` §2: a worktree installs with `--ignore-scripts` before its first commit (it said never to install from a worktree at all); the "until B-2 lands" bullet is now about branches cut before B-2.
4. Spec 10 §4: `main` *was* without `package.json` until B-2.
5. Spec 10 §5.1: dropped "Until B-6 pins the boards there is nothing to re-run".
6. Spec 10 §7: a worktree never runs a *plain* install.
7. Spec 10 §9: the fields include Origin and the views; the workflows are on (the "until they are on" sentence went); a found issue gets Origin `Found`; owner step 1 says both workflows are on.
8. Spec 10 §10: CI does real work on `main` (run 47435588366); the batch flow is exercised (b-1 to b-16); the hooks note says what happened since.
9. `docs/specs/09-quality-and-testing.md` §1: the design boards wait for a `.github/` task to reach CI, not for spec 08 §5.6's timing, which exists since #151.
10. Spec 09 §8: U-14 ran its deployed steps on the production alias, by a decision for that pass, and its log says why.
11. Spec 09 "How this is verified": the measured CI times on `main`, and that the suites and the U pass have run against the v18 application, replacing "No check in this spec has run against the v18 application" and "unverified until U-10".
12. `docs/specs/00-conventions.md` §2, the `test:design` row: what it checks and its `--port`, `--boards-port`, `--build` and `--pixels` options, pointing to spec 08 §8.
13. `docs/ARCHITECTURE.md` §15, the tree: `src/lib/contact/` and `tests/design/`, which exist.
14. `docs/HARNESS.md` §1: Next.js docs, agent-browser and the git hooks are in use (they said "After scaffold" and "After B-2"); agent-browser is called through `corepack pnpm exec`, and ffmpeg 9.1 is installed; both project skills are rewritten for v18 (they said "being rewritten", qa-pass "in W-7"); a worktree installs with `--ignore-scripts`; the Vercel integration deploys, only the CLI waits on the owner. §2: `pnpm test:design` answers "does it match the design?" beside the skill.
15. `.claude/skills/qa-pass/SKILL.md`: the milestone tag is `milestone/<letter>`, as spec 10 §8 and D-048 name it, not `<letter>-done`; ffmpeg is installed now, so `agent-browser record` should run at 60 fps, not yet tried.

Checked and left unchanged: U-14's roadmap `After` list (U-1 to U-13 and U-15, all there), the design suite's description in spec 08 (current since #151 and D-058), `check:routes` in spec 00 and `AGENTS.md` (current since b-16's fixes: `--port` default 3150, `--port=<n>`), spec 03 §8.4 (already says S-5 passes `CONTACT_PATH`), and `AGENTS.md`'s commands against `package.json` and the scripts' defaults (3210, 4173, 3150).

#### How it was verified

- **Tools** (unit test: none exist for them; by hand): `python3 tools/project_item.py --help` lists `--origin {Roadmap,Found}`; `python3 tools/project_item.py 204 --origin Bogus` is refused by argparse with exit 2, before any network call. The sync tool's project logic ran in a scratch harness with `--dry`, the GitHub calls stubbed and the real roadmap parsed (41 tasks): an item with Kind and Area current and no Origin got `Origin unset -> Roadmap`, an item with `Roadmap` got nothing, and a missing item was planned with `Kind, Area, Origin=Roadmap, Status=Todo`. `project_item.py` ran against the project only on #204, to set In review.
- **The project** (read only, GraphQL, 2026-12-05): 63 items, 41 `Roadmap` and 22 `Found`, none without Origin; views All issues (no filter), Milestones (`origin:Roadmap`), Bugs and found issues (`origin:Found`); every closed issue at Done, #190 to #194 3 to 7 seconds after closing. The API returned no group-by field for the Milestones view, so its grouping by milestone is as the orchestrator described it, not as read.
- **`main`'s CI** (read only, `gh`): run 47435588366 on `42ba0c1`, `static`, `test` and `browser` success, Vercel success. The review workflow on `batch/b-16` (run 47435515649) ran its token check and skipped the checkout and the action.
- **Owner items**: `NEXT_PUBLIC_SITE_ORIGIN` unset in production — `curl https://agent-giorgi.vercel.app/` contains the MCP tab's "install command is printed once the site's origin is configured" text and no `mcp add`. B-7's body read with `gh`; #93 merged; `delete_branch_on_merge` is false. The open questions read from the pull requests #179, #185, #189 and #198 and the batch logs.
- **ffmpeg**: `ffmpeg -version` reports 9.1; `node_modules/.bin/agent-browser doctor` passes its Recording checks (ffmpeg 9.1 at `/opt/homebrew/bin/ffmpeg`, `.webm` and `.mp4` encoders).
- **Checks**, on this branch (application code `main`'s `42ba0c1`): `corepack pnpm check` (lint, format, type-check, 810 unit tests in 39 files), `corepack pnpm check:rules`, `corepack pnpm format:check`, and `corepack pnpm test:design --build --port 3371 --boards-port 4371` (219 passed in 58.8 s). The commit hook's `design:source --check` and `design:tokens --check` passed on each commit.

#### Not verified

- The sync tool against GitHub: not run, as `AGENTS.md` requires of a task session.
- That a worktree's hooks start a plain install without `--ignore-scripts`: taken from the orchestrator's account of this week, not reproduced.
- Safari, Firefox, a screen reader: nothing here touches the application.
