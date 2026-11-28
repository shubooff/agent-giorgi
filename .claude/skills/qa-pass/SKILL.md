---
name: qa-pass
description: Run the milestone deep QA pass for agent://giorgi-shubitidze — every board and interaction, accessibility, performance on a preview deployment, an exploratory session, recorded clips and a full code review — inside 90 minutes, filing every finding as an issue. Use when a milestone's issues are closed and the owner has given the go-ahead, or when asked for "the deep pass", "the QA pass", "the milestone review" or task P-8.
metadata:
  spec: docs/specs/09-quality-and-testing.md
  level: milestone
  budget: 82 minutes of steps, 8 minutes of reserve, 90 minute cap
---

# The milestone deep pass

Spec: `docs/specs/09-quality-and-testing.md` §8. This is the playbook for the one expensive level. The cheap levels run without it.

**Untested.** The application does not exist yet; no command here has been run against it. The `agent-browser` syntax was checked against the project's pin by `pnpm exec agent-browser --help`, `record --help` and `skills list`, but the URLs, selectors, board ids and fixture names come from the specs, not from a run. Expect to correct them the first time, and fix this file in the same pull request.

Always `pnpm exec agent-browser`, never the bare binary: the global install is older than the project's pin (`AGENTS.md`, `docs/HARNESS.md` §1).

## Where each step runs

Fixed by R6, and the reason the pass has two targets:

- **The local production build with `NEXT_PUBLIC_E2E=1`** — everything that needs a fixture route or `/e2e/states`: boards, interactions, the run-state accessibility pass, the clips. The routes exist nowhere else; `tests/e2e/no-fixture-in-prod.spec.ts` exists to prove it.
- **The preview deployment** — performance, real response headers, the MCP endpoint, and exploratory testing. Nothing else.

## Two rules for the whole pass

1. **Fix nothing.** Every finding becomes a GitHub issue. A pass that fixes as it goes stops being a measurement of the milestone.
2. **Keep the boxes.** The steps are 82 minutes; the cap is 90, so there are 8 minutes of reserve. Spend the reserve before cutting anything. Then cut from the end: the last unfinished step goes, and it is named in the report. Steps 7's report and issues are what the pass is *for*, so if step 6 runs long, stop step 6.

## Step 0 — Preconditions, build and serve — 8 minutes

All three preconditions must hold. If any does not, stop and say which.

1. **The owner has given the go-ahead for this pass.** Their own words in this session or on the issue — not an inference from closed issues. Without it, do not start: this pass costs over an hour.
2. **The milestone's issues are closed.** `gh issue list --repo shubooff/agent-giorgi --milestone "<milestone>" --state open` is empty, or holds only `Owner`-kind issues the owner said to ignore.
3. **A preview deployment URL,** from the latest pull request's Vercel check (`gh pr view <n> --json statusCheckRollup`), on the milestone's head commit (`gh pr view <n> --json headRefOid`).

Then set up both targets. The build is inside this box, which is why the box is 8 minutes:

```bash
MS=M2                                   # the milestone
PREVIEW=https://…                       # the preview deployment
OUT=qa/$MS                              # git-ignored (R23)
mkdir -p "$OUT"/{screenshots,videos,reports}

NEXT_PUBLIC_E2E=1 pnpm build            # the fixture routes exist only with this
NEXT_PUBLIC_E2E=1 pnpm start &          # local test target, port 3000
LOCAL=http://localhost:3000

pnpm exec agent-browser --session qa-$MS open "$LOCAL"
```

If the preview is protected by Vercel Authentication, read `pnpm exec agent-browser skills get protected-vercel-deployments` first.

Start the `docs/log/` entry now, not at the end, and append as you go. A pass that runs out of time still has a report.

## Step 1 — Boards and interactions — 15 minutes

The whole design suite, every board in the manifest, against the local test build.

```bash
pnpm test:design 2>&1 | tee "$OUT/reports/design.txt"
```

That is spec 08 §5's four checks for all sixteen boards (D1–D8, M1–M4, N1–N3, R1) — 5.1 layout and style, 5.2 pixel comparison, 5.3 interaction and motion, 5.4 accessibility — and so interactive checks 1, 2 and 3 of spec 09 §4. Read the failures, not the count: record the board, the region, expected and actual.

Then the screenshots the owner will look at. The manifest names each board's route; these are spec 03 §7's fixtures (`adr-run`, `stack-run`, `harness-run`, `contact-run`, `eval-fail-run`, `tool-error-run`) and `/e2e/states` for N1–N3:

```bash
pnpm exec agent-browser --session qa-$MS batch \
  "set viewport 1440 900" \
  "open $LOCAL/?fixture=adr-run&pause=3" \
  "screenshot $OUT/screenshots/D2-run-in-progress.png" \
  "open $LOCAL/?fixture=contact-run&pause=last" \
  "screenshot $OUT/screenshots/D4-approval-pending.png" \
  "open $LOCAL/e2e/states" \
  "screenshot $OUT/screenshots/N1-N3-states.png"
```

Repeat at `390 844` for M1–M4. Use the manifest's routes, not guesses.

Two findings this step produces that the suite does not report as failures:

- A region marked **expected-fail that now passes**: the marker is stale and the pull request that built the screen forgot to flip it to `enforced`.
- A board whose region is `enforced` but whose pull request never showed it running (spec 09 §7.4): the reviewer's re-run was skipped.

## Step 2 — Accessibility and keyboard — 7 minutes

axe on every state. The run states are on the **local** build, because their routes do not exist on the preview; `/`, `/resume` and MCP mode are checked on the preview too, since they are the states a visitor actually gets.

```bash
# local: the fixture states
for u in "/?fixture=adr-run&pause=3" "/?fixture=contact-run&pause=last" \
         "/?fixture=adr-run&pause=last" "/?fixture=eval-fail-run&pause=last" "/e2e/states"; do
  pnpm exec agent-browser --session qa-$MS open "$LOCAL$u"
  pnpm exec agent-browser --session qa-$MS a11y --json >> "$OUT/reports/a11y-local.jsonl"
done
# preview: what a visitor gets
for u in "/" "/resume"; do
  pnpm exec agent-browser --session qa-$MS open "$PREVIEW$u"
  pnpm exec agent-browser --session qa-$MS a11y --json >> "$OUT/reports/a11y-preview.jsonl"
done
```

Cover, between the two: desktop idle, run in progress, approval pending, finished with the stage open, evaluator failed, trace mode, MCP mode, `/resume`, and the mobile sheet at 390×844. Serious and critical violations are findings; moderate ones are a list in the report, not issues, unless the owner asks.

Then the keyboard pass by hand, because axe does not do it. Against the approval state, check R14's rules exactly: `Cmd+K` focuses the dock; every `[data-chip-id]` is reachable by Tab and starts its run by Enter; focus moves to `APPROVE` when an approval is pending; `Esc` does **not** close the stage and does **not** deny while one is pending — `DENY` is the way out; the desktop stage never traps focus, the mobile sheet does. Record what you pressed and what happened.

A screen-reader pass is a separate human step (spec 09 §7.4). If it has not happened since the last pass, say so rather than implying it.

## Step 3 — Performance — 7 minutes

On the preview deployment, not locally: lab numbers from a dev machine are not the budget.

```bash
pnpm exec agent-browser --session qa-$MS vitals "$PREVIEW" --json > "$OUT/reports/vitals-desktop.json"
pnpm exec agent-browser --session qa-$MS set viewport 390 844
pnpm exec agent-browser --session qa-$MS vitals "$PREVIEW" --json > "$OUT/reports/vitals-mobile.json"
```

Budgets (architecture §10): lab mobile LCP ≤ 2.0 s, CLS ≤ 0.05, and the JavaScript byte budget for `/`. **Take the median of three runs**, not the best of two: a budget check reported from its luckiest run is a budget check that lies.

Record the byte count for `/` even when it passes. The budget only ever goes down, and the next pass needs today's number.

Lighthouse is **not** run from the network here. `AGENTS.md` says a skill never authorises installing a package or calling the network. If F-5 has pinned Lighthouse as a dev dependency, run `pnpm exec lighthouse "$PREVIEW" --output=json --output-path="$OUT/reports/lighthouse-mobile.json" --quiet`; if it has not, skip it, say so in the report, and ask the owner whether to pin it. `vitals` covers LCP, CLS, TTFB, FCP and INP without it.

While on the preview, check the headers the local build cannot show: `Vary: Accept` on `/` with `Accept: text/markdown`, and the cache headers spec 06 expects.

## Step 4 — Exploratory session — 10 minutes

```bash
pnpm exec agent-browser skills get dogfood
```

Follow it against the **preview**, output directory `$OUT/dogfood`. Scope it to the milestone's area so it does not wander: the graph and the stage for M2 and M3, the live endpoint and contact for M4, the whole app for M5.

Hard stop at 10 minutes. It finds more with more time; bounding that is what this level is for.

Three things the suites cannot do: a chip clicked twice quickly (the replay restarts cleanly, R-1), the browser's Back button during a run, and `POST /api/agent` with a body carrying anything besides `{ prompt }` (R9).

## Step 5 — Clips — 5 minutes

Interactive check 4, on the local test build because it needs the fixtures. One clip per featured run, desktop and mobile.

```bash
pnpm exec agent-browser --session qa-$MS set viewport 1440 900
pnpm exec agent-browser --session qa-$MS open "$LOCAL/?fixture=adr-run"
pnpm exec agent-browser --session qa-$MS record start "$OUT/videos/adr-run-desktop.mp4" --fps 60 --cursor
pnpm exec agent-browser --session qa-$MS click '[data-chip-id="adr-run"]'
pnpm exec agent-browser --session qa-$MS record stop
```

`record start` captures the page already open and does not reload it, so open the page first and start recording before triggering the run. 60 fps because this is motion work. Needs `ffmpeg` on `PATH`; `pnpm exec agent-browser doctor` says whether it is there.

Clips are evidence, not a verdict: "recorded, awaiting the owner" until the owner answers.

## Step 6 — Code review — 20 minutes

`/code-review high` over the milestone's whole diff. The base is the **previous milestone tag** (R24):

```bash
git tag --list 'm*-done'                 # the owner creates these after each accepted pass
git log --oneline m<N-1>-done..HEAD      # confirm the range is this milestone
```

Then `/code-review high m<N-1>-done..HEAD`. High, not max or ultra: those cost much more and the owner has not asked for them. If no `m<N-1>-done` tag exists yet — the first pass — use the first commit of the milestone and say in the report which range was reviewed.

Review findings are findings of this pass and go through step 7 like any other.

`/security-review` is **not** part of this pass; it runs once before launch (P-9).

## Step 7 — Report and issues — 10 minutes

### The report

A new entry in `docs/log/`, in the format `docs/log/README.md` fixes (R28): a `###` heading, **What was done**, **How it was verified**. The `check:rules` row for rule 11 fails any log file without the words "How it was verified", so the heading is not optional. Never edit an earlier entry.

Nothing under `qa/` is committed — it is git-ignored (R23). The log entry carries the summary, the numbers and the evidence paths.

```markdown
### 2026-00-00 — Deep QA pass, <milestone>

Commit <sha> · local test build `NEXT_PUBLIC_E2E=1` · preview <url> · owner's go-ahead <date>

**What was done**

The milestone-level pass of `docs/specs/09-quality-and-testing.md` §8: all sixteen
boards and their interactions, accessibility, performance, an exploratory session,
clips, and `/code-review high` over `m<N-1>-done..HEAD`. <n> findings, each filed.

**How it was verified**

| Step | Box | Actual | Target | Result |
|---|---|---|---|---|
| Boards and interactions | 15 min | 14 min | local test build | 3 failures |
| Accessibility and keyboard | 7 min | 7 min | local + preview | 1 serious |
| Performance | 7 min | 6 min | preview | within budget |

Measured: LCP (lab mobile, median of 3) 1.7 s against 2.0 s; CLS 0.02 against 0.05;
JavaScript for `/` <n> KB against <n> KB.

Findings:

| # | What | Where | Evidence | Severity | Issue |
|---|---|---|---|---|---|
| 1 | <one sentence> | <board, route or file> | qa/<milestone>/… (not committed) | blocking / normal / low | #<n> |

**Not verified**

- Cut or skipped: <step or board> — <why>. Nothing else was cut.
- Feel: clips recorded at `qa/<milestone>/videos/`, awaiting the owner.
- Screen reader: <when it last ran, or that it has not>.
- Lighthouse: <ran with the pinned dependency, or skipped and why>.
- BotID in production: not verifiable from here (R25).
```

Severity: **blocking** means the milestone is not done. The owner decides that, so propose it and say you are proposing.

### The issues

One per finding, with the evidence path in the body:

```bash
gh issue create --repo shubooff/agent-giorgi \
  --title "<one line>" \
  --body "Found in the <milestone> deep QA pass (docs/log/<file>).

**What happens** …
**Expected** …
**Evidence** qa/<milestone>/screenshots/<file> (not committed; re-made by the repro)
**Repro** <route> at <viewport>, on a local build with NEXT_PUBLIC_E2E=1"
```

Then put each in the project. `Bug` is a valid kind (R27):

```bash
python3 tools/project_item.py <n> --kind Bug --area App --status Todo
```

Areas: App, Agent, Design, Content, Docs, CI, Hosting. Do **not** run `tools/sync_roadmap_issues.py`.

Finally: write the issue numbers back into the Findings table, commit the log entry only, and open a pull request with it. The pass changes no application code. When the owner accepts the pass they create the `m<N>-done` tag, which is the next pass's review base (R24) — ask for it in the pull request.

## If you run out of time

Say so, in the report and to the owner: which step stopped where, what did not run, and what the next pass should start with. An honest partial pass is useful; one that claims coverage it did not reach is not (rule 11).
