---
name: qa-pass
description: Run the milestone deep QA pass for agent://giorgi-shubitidze — all 24 design boards and their interactions, accessibility and the keyboard, performance on a preview deployment, an exploratory session, recorded clips and a full code review — inside 90 minutes, filing every finding as an issue. Use when a milestone's issues are closed and the owner has given the go-ahead, or when asked for "the deep pass", "the QA pass", "the milestone review", or tasks U-14 or W-7.
metadata:
  spec: docs/specs/09-quality-and-testing.md
  level: milestone
  budget: 82 minutes of steps, 8 minutes of reserve, 90 minute cap
---

# The milestone deep pass

Spec: `docs/specs/09-quality-and-testing.md` §8. This is the playbook for the one expensive level. The cheap levels run without it.

**Not runnable yet.** It needs the pinned boards and manifest (B-6) and the state route `/?state=` with its fixtures (U-4). The first pass is U-14. No command here has been run against the v18 application; the `agent-browser` syntax was checked against the project's pin for the graph build, and the URLs, selectors, board ids and fixture names come from specs 02, 03 and 08, not from a run. Expect to correct them the first time, and fix this file in the same pull request (W-7 brings it in line with the final board).

Always `pnpm exec agent-browser`, never the bare binary: the global install is older than the project's pin (`AGENTS.md`, `docs/HARNESS.md` §1).

## Where each step runs

Fixed, and the reason the pass has two targets:

- **The local production build with `NEXT_PUBLIC_E2E=1`** — everything that needs `/?state=` or `/e2e/states`: boards, interactions, the run-state accessibility pass, the clips. The route exists nowhere else; `pnpm check:routes` proves it (rule 19).
- **The preview deployment** — performance, real response headers, the MCP endpoint, and exploratory testing. Nothing else.

## Two rules for the whole pass

1. **Fix nothing.** Every finding becomes a GitHub issue. A pass that fixes as it goes stops being a measurement of the milestone.
2. **Keep the boxes.** The steps are 82 minutes; the cap is 90, so there are 8 minutes of reserve. Spend the reserve before cutting anything. Then cut from the end: the last unfinished step goes, and it is named in the report. Step 7's report and issues are what the pass is *for*, so if step 6 runs long, stop step 6.

## Step 0 — Preconditions, build and serve — 8 minutes

All three preconditions must hold. If any does not, stop and say which.

1. **The owner has given the go-ahead for this pass.** Their own words in this session or on the issue — not an inference from closed issues. Without it, do not start: this pass costs over an hour.
2. **The milestone's issues are closed.** `gh issue list --repo shubooff/agent-giorgi --milestone "<milestone>" --state open` is empty, or holds only `Owner`-kind issues the owner said to ignore.
3. **A preview deployment URL** on the milestone's head commit, from the batch pull request's Vercel check (`gh pr view <n> --json statusCheckRollup,headRefOid`).

Then set up both targets. The build is inside this box:

```bash
MS=U                                    # the milestone letter: U, S, W or Y
PREVIEW=https://…                       # the preview deployment
OUT=qa/$MS                              # git-ignored
mkdir -p "$OUT"/{screenshots,videos,reports}

NEXT_PUBLIC_E2E=1 corepack pnpm build   # the state route exists only with this
NEXT_PUBLIC_E2E=1 corepack pnpm start & # local test target, port 3000
LOCAL=http://localhost:3000

pnpm exec agent-browser --session qa-$MS open "$LOCAL/?state=idle"
```

If the preview is protected by Vercel Authentication, read `pnpm exec agent-browser skills get protected-vercel-deployments` first.

Start the `docs/log/` entry now, not at the end, and append as you go. A pass that runs out of time still has a report.

## Step 1 — Boards and interactions — 15 minutes

The whole design suite, every board in the manifest, against the local test build.

```bash
corepack pnpm test:design 2>&1 | tee "$OUT/reports/design.txt"
```

That is spec 08 §5's checks for all 24 boards — the eight states `boot`, `idle`, `welcome`, `running`, `answer`, `trace`, `mcp`, `colophon` at 1440, 820 and 390 (`<state>@<width>`) — plus `/e2e/states`: 5.1 layout and style, 5.2 pixel comparison, 5.3 interaction and motion, 5.4 accessibility; and so interactive checks 1, 2 and 3 of spec 09 §4. Read the failures, not the count: record the board, the region, expected and actual.

Then the screenshots the owner will look at, from the manifest's routes:

```bash
for W in "1440 900" "820 1180" "390 844"; do
  set -- $W
  for S in boot idle welcome running answer trace mcp colophon; do
    pnpm exec agent-browser --session qa-$MS batch \
      "set viewport $1 $2" "set media dark" \
      "open '$LOCAL/?state=$S'" \
      "screenshot --full $OUT/screenshots/$S@$1.png"
  done
done
pnpm exec agent-browser --session qa-$MS batch "set viewport 1440 900" \
  "open $LOCAL/e2e/states" "screenshot --full $OUT/screenshots/e2e-states.png"
```

And the rule-24 failures on screen, one per check (spec 03 §9.1's fixtures):

```bash
for F in gate-length-run gate-injection-run gate-on-topic-run gate-personal-data-run \
         eval-schema-run eval-grounding-run eval-tool-use-run eval-completion-run tool-error-run; do
  pnpm exec agent-browser --session qa-$MS batch "set viewport 1440 900" \
    "open '$LOCAL/?state=answer&fixture=$F'" "screenshot $OUT/screenshots/$F.png"
done
```

Each must name its failing check by its own label on the gate or the drawer's status line.

Two findings this step produces that the suite does not report as failures:

- A region marked **expected-fail that now passes**: the marker is stale and the pull request that built the region forgot to flip it to `enforced`.
- A region that is `enforced` but whose pull request never showed it running, and whose batch review did not re-run it (spec 09 §7.6).

## Step 2 — Accessibility and keyboard — 7 minutes

axe on every state. The states are on the **local** build, because their route does not exist on the preview; `/`, `/resume` and the MCP tab are checked on the preview too, since they are what a visitor actually gets.

```bash
# local: the eight states and /e2e/states
for S in boot idle welcome running answer trace mcp colophon; do
  pnpm exec agent-browser --session qa-$MS open "$LOCAL/?state=$S"
  pnpm exec agent-browser --session qa-$MS a11y --json >> "$OUT/reports/a11y-local.jsonl"
done
pnpm exec agent-browser --session qa-$MS open "$LOCAL/e2e/states"
pnpm exec agent-browser --session qa-$MS a11y --json >> "$OUT/reports/a11y-local.jsonl"
# preview: what a visitor gets
for u in "/" "/resume"; do
  pnpm exec agent-browser --session qa-$MS open "$PREVIEW$u"
  pnpm exec agent-browser --session qa-$MS a11y --json >> "$OUT/reports/a11y-preview.jsonl"
done
```

Repeat the local loop at `390 844`. Serious and critical violations are findings; moderate ones are a list in the report, not issues, unless the owner asks.

Then the keyboard pass by hand, because axe does not do it (spec 07 §5, spec 03 §3.4, §5.1 and §8.2). Record what you pressed and what happened:

- `/` outside a text field focuses the ask box **and the slash arrives in it**; the command chips show.
- Every suggestion chip (`[data-chip-id]`) and every tool card (`[data-tool]`) is reachable by Tab and starts its run by Enter; `get_lab` is `aria-disabled` and starts nothing.
- The drawer's tabs move with Left and Right, Home and End; only the selected tab is in the tab order; each tab controls its panel.
- With an approval pending (play the contact chip, or open `answer` with the contact fixture): focus is on the first empty field, or on **Approve and send** when the draft is valid; `Esc` does **not** close the drawer and does **not** deny; **Deny** is the way out.
- `Esc` otherwise leaves the ask box, then closes the drawer on desktop and tablet; focus returns to what opened it.
- At 390: the drawer sits at the end of the page, always expanded, with no toggle and no focus trap; its tabs still switch panels by arrow keys. At no width does the drawer trap focus.
- The REPLAY badge is visible at 1440, 820 and 390 (rule 4).

A screen-reader pass is a separate human step (spec 09 §7.6). If it has not happened since the last pass, say so rather than implying it.

## Step 3 — Performance — 7 minutes

On the preview deployment, not locally: lab numbers from a dev machine are not the budget.

```bash
pnpm exec agent-browser --session qa-$MS vitals "$PREVIEW" --json > "$OUT/reports/vitals-desktop.json"
pnpm exec agent-browser --session qa-$MS set viewport 390 844
pnpm exec agent-browser --session qa-$MS vitals "$PREVIEW" --json > "$OUT/reports/vitals-mobile.json"
```

Budgets (ARCHITECTURE §10): lab mobile LCP ≤ 2.0 s, CLS ≤ 0.05, and the JavaScript byte budget for `/` once W-4 has set it. **Take the median of three runs**, not the best of two.

Record the byte count for `/` even when it passes. The budget only ever goes down, and the next pass needs today's number.

Lighthouse is **not** run from the network here: a skill never authorises installing a package or calling the network (`AGENTS.md`). If it is pinned as a dev dependency, run `pnpm exec lighthouse "$PREVIEW" --output=json --output-path="$OUT/reports/lighthouse-mobile.json" --quiet`; if not, skip it, say so, and ask the owner whether to pin it. `vitals` covers LCP, CLS, TTFB, FCP and INP without it.

While on the preview, check what the local build cannot show: `Vary: Accept` on `/` with `Accept: text/markdown`, the cache headers spec 06 expects, and that `/?state=answer` serves the plain idle page.

## Step 4 — Exploratory session — 10 minutes

```bash
pnpm exec agent-browser skills get dogfood
```

Follow it against the **preview**, output directory `$OUT/dogfood`. Scope it to the milestone so it does not wander: the board, the drawer, the ask box and contact for U; the live endpoint and contact for S; the whole site, MCP and `/llms.txt` included, for W.

Hard stop at 10 minutes.

Things the suites cannot do: a chip clicked twice quickly (the replay restarts cleanly), a slash command typed during a run, a free question with live mode off (it starts no run, D-031), the browser's Back button during a run, resizing across 1024 and 768 px mid-run, and `POST /api/agent` with a body carrying anything besides `{ prompt }`.

## Step 5 — Clips — 5 minutes

Interactive check 4, feel (spec 09 §4), on the local test build. One clip per featured run, at 1440 and at 390. Start from `idle` and play the run by its chip, so the pacer and the choreography run as a visitor sees them — a paused state would hold the tickets.

```bash
pnpm exec agent-browser --session qa-$MS set viewport 1440 900
pnpm exec agent-browser --session qa-$MS open "$LOCAL/?state=idle"
pnpm exec agent-browser --session qa-$MS record start "$OUT/videos/<query>-1440.mp4" --fps 60 --cursor
pnpm exec agent-browser --session qa-$MS click '[data-chip-id="<query>"]'
# wait for the run to finish, then
pnpm exec agent-browser --session qa-$MS record stop
```

Also one clip of the boot (open `$LOCAL/` in a fresh session; the boot runs once per tab) and one of the MCP replay from the MCP tab. `record start` captures the page already open, so open it first. 60 fps because this is motion work. Needs `ffmpeg` on `PATH`; `pnpm exec agent-browser doctor` says whether it is there.

Clips are evidence, not a verdict: "recorded, awaiting the owner" until the owner answers.

## Step 6 — Code review — 20 minutes

`/code-review high` over the milestone's whole diff. The base is the **previous milestone tag**:

```bash
git tag --list '*-done'                  # the owner creates these after each accepted pass
git log --oneline <previous>-done..HEAD  # confirm the range is this milestone
```

Then `/code-review high <previous>-done..HEAD`. High, not max or ultra: those cost much more and the owner has not asked for them. If no tag exists yet — the first pass — use the first commit of the milestone and say in the report which range was reviewed.

Review findings are findings of this pass and go through step 7 like any other.

`/security-review` is **not** part of this pass; the runtime's batch gets it (D-034).

## Step 7 — Report and issues — 10 minutes

### The report

A new file in `docs/log/` (`YYYY-MM-DD-qa-<milestone>.md`). The `check:rules` row for rule 11 fails any log file without the words "How it was verified", so the heading is not optional. Never edit an earlier entry.

Nothing under `qa/` is committed. The log entry carries the summary, the numbers and the evidence paths.

```markdown
### 2026-00-00 — Deep QA pass, milestone <letter>

Commit <sha> · local test build `NEXT_PUBLIC_E2E=1` · preview <url> · owner's go-ahead <date>

**What was done**

The milestone-level pass of `docs/specs/09-quality-and-testing.md` §8: all 24 boards and
`/e2e/states`, their interactions, accessibility and the keyboard, performance, an exploratory
session, clips, and `/code-review high` over `<previous>-done..HEAD`. <n> findings, each filed.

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
| 1 | <one sentence> | <board id, route or file> | qa/<milestone>/… (not committed) | blocking / normal / low | #<n> |

**Not verified**

- Cut or skipped: <step or board> — <why>. Nothing else was cut.
- Feel (check 4): clips recorded at `qa/<milestone>/videos/`, awaiting the owner.
- Screen reader: <when it last ran, or that it has not>.
- Lighthouse: <ran with the pinned dependency, or skipped and why>.
- BotID in production: not verifiable from here (spec 06).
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
**Repro** /?state=<state> at <width>, on a local build with NEXT_PUBLIC_E2E=1"
```

Then put each in the project. `Bug` is a valid kind:

```bash
python3 tools/project_item.py <n> --kind Bug --area App --status Todo
```

Areas: App, Agent, Design, Content, Docs, CI, Hosting. Do **not** run `tools/sync_roadmap_issues.py`.

Finally: write the issue numbers back into the Findings table, commit the log entry only, and open a pull request with it into the current batch branch. The pass changes no application code. When the owner accepts the pass they create the `<milestone>-done` tag, which is the next pass's review base — ask for it in the pull request.

## If you run out of time

Say so, in the report and to the owner: which step stopped where, what did not run, and what the next pass should start with. An honest partial pass is useful; one that claims coverage it did not reach is not (rule 11).
