---
name: qa-pass
description: Run the milestone deep QA pass for agent://giorgi-shubitidze — every board and interaction, accessibility, performance on a preview deployment, an exploratory session, recorded clips and a full code review — inside 90 minutes, filing every finding as an issue. Use when a milestone's issues are closed and the owner has given the go-ahead, or when asked for "the deep pass", "the QA pass", "the milestone review" or task P-8.
metadata:
  spec: docs/specs/09-quality-and-testing.md
  level: milestone
  budget: 90 minutes
---

# The milestone deep pass

Spec: `docs/specs/09-quality-and-testing.md`, section 8. This skill is the playbook for the one expensive level. The cheap levels run without it.

**Untested.** The application does not exist yet. No command below has been run against it. Every command's syntax was checked against `agent-browser` 0.39.1 (`agent-browser --help`, `agent-browser skills list`), but the URLs, selectors and fixture names come from the specs, not from a run. Expect to correct them the first time, and fix this file in the same pull request when you do.

## Two rules that hold for the whole pass

1. **Fix nothing.** Every finding becomes a GitHub issue. A pass that fixes as it goes stops being a measurement of the milestone.
2. **Keep the time boxes.** Total is 90 minutes. When a step runs over, stop it, write down where it stopped, and move on. Cut from the end: the last unfinished step is the one that goes. A cut step is named in the report, never silently skipped.

## Preconditions — 5 minutes

All three must hold. If any does not, stop and say which.

1. **The owner has given the go-ahead for this pass.** Not an assumption from the roadmap, not an inference from closed issues — the owner's own words in this session or in the issue. Without it, do not start: this pass costs an hour.
2. **The milestone's issues are closed.** `gh issue list --repo shubooff/agent-giorgi --milestone "<milestone>" --state open` returns nothing, or only `Owner`-kind issues the owner has said to ignore.
3. **A preview deployment URL.** From the latest pull request's Vercel check, or `gh pr view <n> --json statusCheckRollup`. This is the only level that needs a deployment.

Then set up:

```bash
MS=M2                     # the milestone
PREVIEW=https://…         # the preview deployment
OUT=qa/$MS                # everything this pass produces
mkdir -p "$OUT"/{screenshots,videos,reports}
agent-browser --session qa-$MS open "$PREVIEW"
```

If the preview is protected by Vercel Authentication, read `agent-browser skills get protected-vercel-deployments` before going further. Check that the deployment is the milestone's head: `gh pr view <n> --json headRefOid`, against the commit the deployment names.

Write the report file now, not at the end, and append to it as you go. A pass that runs out of time still has a report.

## Step 1 — Boards and interactions — 18 minutes

The whole design suite, every board, both viewports, against the local production build (not the preview: the design suite compares with the pinned boards in `design/` and needs the test build's fixture routes).

```bash
pnpm test:design 2>&1 | tee "$OUT/reports/design.txt"
```

That covers the four checks of spec 08 for all sixteen boards (D1–D8, M1–M4, N1–N3, R1) and interactive checks 1, 2 and 3 of spec 09 section 4. Read the failures, not just the count. For each failure record the board, the region, the expected and the actual value.

Then the states a suite cannot judge. For each board, capture the screenshot the owner will look at:

```bash
# desktop
agent-browser --session qa-$MS set viewport 1440 900
agent-browser --session qa-$MS open "http://localhost:3000/?fixture=featured-adr&pause=3"
agent-browser --session qa-$MS screenshot "$OUT/screenshots/D2-run-in-progress.png"
# mobile
agent-browser --session qa-$MS set viewport 390 844
agent-browser --session qa-$MS open "http://localhost:3000/?fixture=featured-adr&pause=3"
agent-browser --session qa-$MS screenshot "$OUT/screenshots/M2-run-in-progress.png"
```

The board manifest in `design/` names the fixture and pause index for every board; use those, not guesses. `agent-browser batch` runs a list of these in one go.

Expected-fail regions: a region marked expected-fail that now **passes** is a finding too — the marker is stale and the pull request that built the screen forgot to flip it.

## Step 2 — Accessibility — 8 minutes

axe on every state, on the preview.

```bash
agent-browser --session qa-$MS a11y --json > "$OUT/reports/a11y-<state>.json"
```

Navigate to each state first (the fixture URLs from step 1, and `/resume` for the last), then run `a11y` on the loaded page. States to cover: desktop idle, run in progress, approval pending, finished with the stage open, evaluator failed, agent trace mode, MCP mode, `/resume`, and the mobile sheet. Serious and critical violations are findings. Moderate ones go in the report as a list, not as issues, unless the owner asks.

Also do the keyboard pass by hand, because axe does not: `Cmd+K` focuses the dock; every chip is reachable by Tab and starts its run by Enter; focus moves to `APPROVE` when a run pauses and returns to the trigger when the stage closes; `Esc` closes the stage. Record what you pressed and what happened.

A screen-reader pass is a separate, human step (spec 09, section 7.4). If it has not been done since the last pass, say so in the report rather than claiming it.

## Step 3 — Performance — 10 minutes

On the preview deployment, not locally: lab numbers from a dev machine are not the budget.

```bash
agent-browser --session qa-$MS vitals "$PREVIEW" --json > "$OUT/reports/vitals-desktop.json"
agent-browser --session qa-$MS set viewport 390 844
agent-browser --session qa-$MS vitals "$PREVIEW" --json > "$OUT/reports/vitals-mobile.json"
npx -y lighthouse "$PREVIEW" --preset=desktop --output=json \
  --output-path="$OUT/reports/lighthouse-desktop.json" --quiet
npx -y lighthouse "$PREVIEW" --output=json \
  --output-path="$OUT/reports/lighthouse-mobile.json" --quiet
```

Budgets (architecture section 10): lab mobile LCP ≤ 2.0 s, CLS ≤ 0.05, and the JavaScript byte budget for `/` from `tests/unit/budget/`. A number over budget is a finding with the measured value in it. Run each twice and report the better run; a single cold run on a preview is noise.

Record the byte count for `/` even when it passes. The budget only ever goes down, and the next pass needs today's number.

## Step 4 — Exploratory session — 15 minutes

Use the `dogfood` skill that ships inside `agent-browser`:

```bash
agent-browser skills get dogfood
```

Then follow it against the preview, with the output directory set to `$OUT/dogfood`. Scope it to the milestone's area so it does not wander: "Focus on the graph and the stage" for M2 and M3, "Focus on the live endpoint and contact" for M4, the whole app for M5.

Hard stop at 15 minutes. It finds more with more time, and that is exactly the trade this level exists to bound.

Two things to try that the suites cannot: a chip clicked twice quickly (the replay must restart cleanly, R-1), and the browser's Back button during a run.

## Step 5 — Clips — 8 minutes

Interactive check 4. One clip per featured run, desktop and mobile, for the owner to watch.

```bash
agent-browser --session qa-$MS set viewport 1440 900
agent-browser --session qa-$MS open "http://localhost:3000/?fixture=<query-id>"
agent-browser --session qa-$MS record start "$OUT/videos/<query-id>-desktop.mp4" --fps 60 --cursor
agent-browser --session qa-$MS click '[data-chip-id="<query-id>"]'
agent-browser --session qa-$MS record stop
```

`record start` captures the page already open and does not reload it, so open the page first and start the recording before triggering the run. 60 fps because this is motion work. Needs `ffmpeg` on `PATH`; `agent-browser doctor` says whether it is there.

These clips are evidence, not a verdict. In the report they are "recorded, awaiting the owner" until the owner answers.

## Step 6 — Code review — 15 minutes

`/code-review high` over the milestone's whole diff, not per pull request:

```bash
git log --oneline <milestone-base>..HEAD      # confirm the range is the milestone
```

Then `/code-review high <base>..<head>` for that range. High, not max or ultra: those cost much more and the owner has not asked for them.

Findings from the review are findings of this pass and go through step 7 like any other.

`/security-review` is **not** part of this pass. It runs once before launch (P-9).

## Step 7 — Report and issues — 11 minutes

### The report

`docs/log/<YYYY-MM-DD>-qa-pass-<milestone>.md`. Never edit an earlier log entry.

```markdown
# Deep QA pass — <milestone>

Date · commit <sha> · preview <url> · go-ahead from the owner on <date>

## What ran
| Step | Time box | Actual | Result |
|---|---|---|---|
| Boards and interactions | 18 min | 14 min | 3 failures |
| Accessibility | 8 min | 8 min | 1 serious |

## Cut, and why
- <step or board> — <reason>. Nothing else was cut.

## Findings
| # | What | Where | Evidence | Severity | Issue |
|---|---|---|---|---|---|
| 1 | <one sentence> | <file, board or URL> | <path under qa/<milestone>/> | blocking / normal / low | #<n> |

## Measured
| What | Value | Budget |
|---|---|---|
| LCP, lab mobile | 1.7 s | 2.0 s |
| CLS, lab mobile | 0.02 | 0.05 |
| JavaScript for `/` | <n> KB | <n> KB |

## Awaiting the owner
- Clips: <paths>. Feel not yet judged.
- <anything else from spec 09 section 7.4>

## Not verified
- <what did not run, and why>
```

Severity: **blocking** means the milestone is not done; the owner decides, so propose it and say you are proposing. Anything else is normal or low.

### The issues

One issue per finding, with the evidence path in the body:

```bash
gh issue create --repo shubooff/agent-giorgi \
  --title "<one line>" \
  --body "Found in the <milestone> deep QA pass (docs/log/<file>).

**What happens** …
**Expected** …
**Evidence** qa/<milestone>/screenshots/<file>
**Repro** /?fixture=<name>&pause=<n> at <viewport>"
```

Then put each one in the project:

```bash
python3 tools/project_item.py <n> --kind Bug --area App --status Todo
```

Pick the area from the issue: App, Agent, Design, Content, Docs, CI or Hosting. Do **not** run `tools/sync_roadmap_issues.py`.

Finally, write the issue numbers back into the report's Findings table, commit the report and the artefacts worth keeping (screenshots and the reports; clips are large — ask the owner before committing them), and open a pull request with the report. The pass itself changes no application code.

## If you run out of time

Say so, in the report and to the owner: which step stopped where, what was not run, and what the next pass should start with. An honest partial pass is useful. A pass that claims coverage it did not reach is not (rule 11).
