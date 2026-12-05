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

**First run: U-14, 2026-12-04** (session log `2026-12-04-qa-u.md`), which corrected the commands, selectors and steps below against the v18/v19 application. A command that has not been run since says so. Fix this file in the pass's own pull request whenever a step turns out wrong (W-7 brings it in line with the final board).

Always the project's pinned `agent-browser` (`corepack pnpm exec agent-browser`, or `node_modules/.bin/agent-browser`, the same binary), never the global one: the global install is older than the pin (`AGENTS.md`, `docs/HARNESS.md` §1). Run `corepack pnpm exec agent-browser skills get core --full` once first.

**zsh does not split words.** `AB="pnpm exec agent-browser"; $AB open …` fails in zsh with "command not found", and so does `set -- $W`. Put the command in a small wrapper script (a file in the scratchpad that `cd`s to the checkout and `exec`s `node_modules/.bin/agent-browser --session "${ABS:-qa-$MS}" "$@"`), set `AB=<that file>`, and every `$AB` below means it. The wrapper runs as a child process, so it sees only exported variables: step 0 exports `MS`, and a step gets its own browser session with `ABS=<name>` as a prefix on each call (`ABS=dogfood $AB open …`) or `export ABS=<name>` for the step (and `unset ABS` after it).

## Where each step runs

Fixed, and the reason the pass has two targets:

- **The local production build with `NEXT_PUBLIC_E2E=1`** — everything that needs `/?state=` or `/e2e/states`: boards, interactions, the run-state accessibility pass, the clips. The route exists nowhere else; `pnpm check:routes` proves it (rule 19). Until S-6 records `traces/`, it is also the only build where a chip plays a run (D-047: `QUERY_FIXTURES` reaches the page only in a flagged build); see step 4 for what that means for the exploratory session.
- **The batch's preview deployment** — performance, real response headers, the MCP endpoint and exploratory testing (spec 09 §8). Nothing else. Preview deployments sit behind Vercel Authentication: read `corepack pnpm exec agent-browser skills get vercel` (the pinned agent-browser's guide to protected Vercel deployments: a short-lived token on this browser's own requests, nothing changed for anyone else). Never change Vercel settings, and never bypass the protection. **If the preview is protected and no access is arranged, stop and ask the owner.**

**A substitute target is a per-pass decision**, never this file's default. Only the owner or the orchestrating session makes it, for one pass, and the report records who decided, what stood in, and why it was safe. It is safe only when the substitute serves the milestone's application code (for the production alias, built from `main`: `git diff --stat origin/main <batch head>` touches no application path) and no deployed step can spend or send anything. **Never the production alias from milestone S on**: there the deployed steps hit the live endpoint (`POST /api/agent`: real model budget, production rate limits) and `/api/contact` (real mail to the owner). U-14's substitute was the orchestrator's decision for that pass: the public production alias `https://agent-giorgi.vercel.app`, because the batch differed from `main` by docs only and milestone U has no live endpoint and no contact send.

## Two rules for the whole pass

1. **Fix nothing.** Every finding becomes a GitHub issue. A pass that fixes as it goes stops being a measurement of the milestone.
2. **Keep the boxes.** The steps are 82 minutes; the cap is 90, so there are 8 minutes of reserve. Spend the reserve before cutting anything. Then cut from the end: the last unfinished step goes, and it is named in the report. Step 7's report and issues are what the pass is *for*, so if step 6 runs long, stop step 6.

## Step 0 — Preconditions, build and serve — 8 minutes

All three preconditions must hold. If any does not, stop and say which.

1. **The owner has given the go-ahead for this pass.** Their own words in this session or on the issue — not an inference from closed issues. Without it, do not start: this pass costs over an hour.
2. **The milestone's issues are closed.** `gh issue list --repo shubooff/agent-giorgi --milestone "<milestone>" --state open` is empty, or holds only `Owner`-kind issues the owner said to ignore.
3. **A preview deployment URL on the milestone's head commit.** The preview URL from the batch pull request's Vercel check (`gh pr view <n> --json statusCheckRollup,headRefOid`). If it is protected and no access is arranged, stop and ask the owner; a substitute is a per-pass decision, never assumed (see "Where each step runs"). Confirm it serves the commit before measuring, by something that names the commit: the commit's Vercel status (`gh api repos/shubooff/agent-giorgi/commits/<sha>/status --jq '.statuses[]|select(.context=="Vercel")|.state,.target_url'`) is `success`, and its `target_url` is that commit's own deployment (for the preview, the batch pull request's Vercel check on `headRefOid` names it the same way). Then check that the page carries something the commit's build has and an older build does not (U-14: the `--behind` custom property b-14 added to the stylesheet). The top bar's `untagged` is not such a thing: every build without a release tag shows it (D-048). If it does not yet, wait for the deployment rather than test an older build.

Then set up both targets. The build is inside this box:

```bash
export MS=U                             # the milestone letter: U, S, W or Y; exported for the wrapper
PREVIEW=https://…                       # the batch's preview deployment (or this pass's recorded substitute)
OUT=qa/$MS                              # git-ignored
mkdir -p "$OUT"/{screenshots,videos,reports}

PORT=3311                               # not 3000 (the preview pane), 3210 or 4173 (the suite's defaults)
NEXT_PUBLIC_E2E=1 NEXT_PUBLIC_SITE_ORIGIN=http://127.0.0.1:$PORT corepack pnpm build
NEXT_PUBLIC_E2E=1 node_modules/.bin/next start -p $PORT &   # run it in the background
LOCAL=http://127.0.0.1:$PORT
# wait for the server to answer at all, at most 60 s: 000 means "not up yet", never "not flagged"
for i in $(seq 60); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$LOCAL/")
  [ "$code" != 000 ] && break; sleep 1
done
[ "$code" = 000 ] && echo "the server did not come up in 60 s: read its output before going on"
curl -s -o /dev/null -w '%{http_code}\n' "$LOCAL/e2e/states"   # 200 is a flagged build; 404 is not
```

In a worktree, install with `corepack pnpm install --ignore-scripts` (`AGENTS.md`). The build took under a minute in U-14. Stop only the server you started.

If the preview is protected by Vercel Authentication, read `corepack pnpm exec agent-browser skills get vercel` first. If it gives no way in that this session may use, stop and ask the owner (see "Where each step runs").

Start the `docs/log/` entry now, not at the end, and append as you go. A pass that runs out of time still has a report.

## Step 1 — Boards and interactions — 15 minutes

The whole design suite, every board in the manifest, against the local test build.

```bash
corepack pnpm test:design --port $PORT --boards-port 4261 2>&1 | tee "$OUT/reports/design.txt"
```

That runs spec 08 §5.1 (layout and style) and §5.4 (axe, with the contrast waivers) for all 24 boards — the eight states `boot`, `idle`, `welcome`, `running`, `answer`, `trace`, `mcp`, `colophon` at 1440, 820 and 390 (`<state>@<width>`), 219 tests in U-14. **§5.2 (pixels) and §5.3 (motion) are not built**: `--pixels` refuses with exit 2 (#151) and no board names an interaction yet, so the suite does not claim them. Part of interactive checks 2 and 3 is covered outside it: `tests/e2e/motion.spec.ts` (U-10) reads each ticket's timing from the page against the motion tokens, and checks the static wires and the absence of tickets and the heartbeat under reduced motion. It runs in `pnpm test:e2e`, in CI's `browser` job on every pull request: cite that job's result on the milestone's head (or run `corepack pnpm test:e2e`) and say which part of checks 2 and 3 it covers. The clips (step 5) are the feel evidence, check 4. `/e2e/states` is not compared by the suite (it is only its guard that the build is flagged); this step screenshots it and step 2 runs axe on it. The run took 9 minutes in U-14 because the Mac slept for 487 s in the middle of one test (#195; `pmset -g log` shows it): keep the machine awake, its lid open and on power through the pass, and if a test runs minutes past its timeout, check `pmset -g log` for a sleep before calling it a hang. Playwright's own "Test timeout … exceeded" line still comes first: look below it for the suite's `fired … late` note, which names the step and how late its timer fired (spec 08 §5.7). The tests take seconds each, so start it in the background and take the screenshots meanwhile. Read the failures, not the count: record the board, the region, expected and actual, and re-run a single failing board with `--board <id>` before calling it a finding.

Then the screenshots the owner will look at, from the manifest's routes:

```bash
# bash, or the wrapper script ($AB) from the top of this file
for W in "1440 900" "820 1180" "390 844"; do
  w=${W% *}; h=${W#* }
  for S in boot idle welcome running answer trace mcp colophon; do
    $AB batch "set viewport $w $h" "set media dark" \
      "open $LOCAL/?state=$S" "wait 1500" \
      "screenshot --full $OUT/screenshots/$S@$w.png"
  done
done
$AB batch "set viewport 1440 900" "open $LOCAL/e2e/states" "wait 1500" \
  "screenshot --full $OUT/screenshots/e2e-states.png"
```

The state route is `/?state=<state>[&pause=<index|last>][&fixture=<name>]` (`src/lib/replay/fixture-states.ts`); the fixtures are `tests/fixtures/*.json`. The drawer is fixed at 1440 and 820, so a `--full` screenshot there is the viewport.

And the rule-24 failures on screen, one per check (spec 03 §9.1's fixtures), plus the contact run:

```bash
for F in gate-length-run gate-injection-run gate-on-topic-run gate-personal-data-run \
         eval-schema-run eval-grounding-run eval-tool-use-run eval-completion-run \
         tool-error-run contact-run; do
  $AB batch "set viewport 1440 900" "open $LOCAL/?state=answer&fixture=$F" "wait 1500" \
    "screenshot $OUT/screenshots/$F.png"
done
```

Read the words rather than squint at the images: `[data-region=gate]`'s text and `[data-part=drawer-status]` (spec 02 §7.6). Each gate fixture shows `refused · <check>` on the gate and `refused · <check>: <detail>` on the status line; `eval-schema`, `eval-grounding` and `eval-completion` show `failed · <check>: <detail>`; `eval-tool-use` shows `ungrounded · <detail>` — that is the verdict spec 01 and spec 04 give a failed `tool-use`, not a missing label. `tool-error-run` names no failing check: its tool card shows the error and the run still ends with its verdict. `contact-run` ends `awaiting approval`.

Two findings this step produces that the suite does not report as failures:

- A region marked **expected-fail that now passes**: the marker is stale and the pull request that built the region forgot to flip it to `enforced`. (`grep -c '"expected-fail"' design/manifest.ts`; since b-10 the only hit is the type's own declaration.)
- A region that is `enforced` but whose pull request never showed it running, and whose batch review did not re-run it (spec 09 §7.6).

## Step 2 — Accessibility and keyboard — 7 minutes

axe on every state. The states are on the **local** build, because their route does not exist on the deployed site; `/` and its MCP tab are checked on the deployed site too, since they are what a visitor actually gets (`/resume` joins them once W builds it). Set the viewport for each width explicitly; a record without its width cannot say which width passed.

```bash
# local: the eight states and /e2e/states, at 1440 and at 390; each record names its width
for W in "1440 900" "390 844"; do
  w=${W% *}; h=${W#* }
  $AB set viewport $w $h
  for S in boot idle welcome running answer trace mcp colophon e2e-states; do
    if [ "$S" = e2e-states ]; then U="$LOCAL/e2e/states"; else U="$LOCAL/?state=$S"; fi
    $AB open "$U"; $AB wait 1500
    $AB a11y --json | jq -c --arg s "$S" --arg w "$w" '{s:$s, w:($w|tonumber), counts:.data.counts,
      v:[.data.violations[]|{id,impact,n:(.nodes|length)}]}' >> "$OUT/reports/a11y-local.jsonl"
  done
done
# deployed: what a visitor gets, / and its MCP tab, at both widths
# (/resume, /llms.txt and /api/mcp come with milestones S and W)
for W in "1440 900" "390 844"; do
  w=${W% *}; h=${W#* }
  $AB set viewport $w $h
  $AB open "$PREVIEW/"; $AB wait 2500
  $AB a11y --json | jq -c --arg w "$w" '{s:"/", w:($w|tonumber), counts:.data.counts,
    v:[.data.violations[]|{id,impact,n:(.nodes|length)}]}' >> "$OUT/reports/a11y-preview.jsonl"
  $AB click '#tab-mcp'; $AB wait 1000
  $AB a11y --json | jq -c --arg w "$w" '{s:"/ MCP tab", w:($w|tonumber), counts:.data.counts,
    v:[.data.violations[]|{id,impact,n:(.nodes|length)}]}' >> "$OUT/reports/a11y-preview.jsonl"
done
```

The result is under `.data` (`violations`, `incomplete`, `counts`, `axeVersion`); an empty `violations` with `counts.passes` above zero is a real pass, not a parse miss. Serious and critical violations are findings; moderate ones are a list in the report, not issues, unless the owner asks.

Then the keyboard pass by hand, because axe does not do it (spec 07 §5, spec 03 §3.4, §5.1 and §8.2). Record what you pressed and what happened:

Read focus with `$AB eval` on `document.activeElement` after each `$AB press <Key>`; it is faster and more exact than screenshots.

- `/` outside a text field focuses the ask box (`[data-region=ask] input`) **and the slash arrives in it**; the command chips (`[data-command]`, five) replace the suggestion chips. Typing `/` inside the contact message stays a slash there.
- Every suggestion chip (`[data-region=ask] [data-chip-id]`; the drawer's welcome pane has chips with the same attribute) and every tool card (`[data-region=tools] [data-tool]`) is reachable by Tab and starts its run by Enter; `get_lab` is `aria-disabled` and starts nothing. At 390 the ask region shows only three chips; the contact run is the `draft_contact` card.
- The drawer's tabs move with Left and Right, Home and End; only the selected tab is in the tab order; each tab controls its panel.
- With an approval pending (play the contact chip, or open `answer` with the contact fixture): focus is on the first empty field, or on **Approve and send** when the draft is valid; `Esc` does **not** close the drawer and does **not** deny; **Deny** is the way out.
- `Esc` otherwise leaves the ask box, then closes the drawer on desktop and tablet; focus returns to what opened it.
- At 390: the drawer sits at the end of the page, always expanded, with no toggle and no focus trap; its tabs still switch panels by arrow keys. At no width does the drawer trap focus. (`data-drawer` may read `closed` at 390: the attribute is the desktop state, and the layout ignores it there.)
- The REPLAY badge is visible at 1440, 820 and 390 (rule 4).

Then the screen-reader pass of a replay. Spec 09 §7.6 gives it to **a session, by hand, recorded in `docs/log/`**, at U-8 and then at **each milestone pass**: it is this step's, not the owner's. Play a replay with the platform's screen reader (VoiceOver with Safari on macOS) and record what is announced: the run's progress, the gate and loop states, the drawer's tabs and the answer, the REPLAY badge, the contact approval. If it cannot be done in this pass, it is a cut step: name it in the report as cut, with the reason, and file it as an issue in the milestone.

## Step 3 — Performance — 7 minutes

On the preview deployment, not locally: lab numbers from a dev machine are not the budget.

The budgets and what each number is are spec 09 §9 (W-4, D-071). One script measures them all; Lighthouse is pinned as a dev dependency (13.6.0), its default mobile preset (simulated throttling) is the lab mobile run the budgets mean, and Chromium is Playwright's unless `CHROME_PATH` is set:

```bash
node scripts/perf-budget.mjs --build --url "$PREVIEW" --out "$OUT/reports"
```

It builds `/` unflagged (the flagged build of step 0 is refused, so run it in a worktree whose `.next` you can replace, or after the boards), counts the JavaScript the document of `/` loads, then runs Lighthouse three times against `$PREVIEW/` and judges the medians: LCP ≤ 2.0 s, CLS ≤ 0.05, the scripts ≤ 760,000 bytes uncompressed and ≤ 240,000 transferred. It prints every run, keeps the reports in `$OUT/reports/lighthouse-deployed-<n>.json`, and exits 1 when a figure is over. **The median of three runs**, never the best one. `--serve --port <n>` runs the same over a local `next start`; that is a local number, recorded as one.

`$AB vitals "$PREVIEW/" --json` (at 1440 × 900 and 390 × 844, three each) adds TTFB, FCP and the CLS entries, but it is **unthrottled**: it is not the lab mobile number, so report it beside Lighthouse, never instead of it. (There is no GNU `timeout` on macOS; do not wrap the runs in it.)

Record every figure even when it passes: the budgets only ever go down, and the next pass needs today's numbers. A figure well under its budget is a reason to propose lowering it (about 5 % headroom, spec 09 §9).

While on the deployed site, check what the local build cannot show: the cache headers spec 06 expects (`curl -sI`), that `/?state=answer` serves the plain idle page (no `FIXTURE`, drawer closed), and that `/e2e/states` and `/e2e/fixtures/<name>` answer 404. `Vary: Accept` with `Accept: text/markdown`, `/llms.txt`, `/resume` and `/api/mcp` belong to milestones S and W: in U they answer 404 or plain HTML, which is not a finding.

## Step 4 — Exploratory session — 10 minutes

```bash
corepack pnpm exec agent-browser skills get dogfood
```

Follow it against the **preview** (spec 09 §8), output directory `$OUT/dogfood`, in its own `--session`. Scope it to the milestone so it does not wander: the board, the drawer, the ask box and contact for U; the live endpoint and contact for S; the whole site, MCP and `/llms.txt` included, for W. Until S-6, every chip and tool card on a deployment ends in `error · trace '<id>' could not be loaded: no recorded run yet` — D-047, not a finding — so the run behaviour below cannot be explored there. Exploring it on the local flagged build instead is a per-pass decision like a substitute target: the report says who made it and why (U-14 made it, for this reason). The rest of the session stays on the preview.

Hard stop at 10 minutes.

Things the suites cannot do: a chip clicked twice quickly (the replay restarts cleanly: poll `[data-part=run-state]` and the trace count every 3 s and compare with a single click), a slash command typed during a run, a free question with live mode off (it starts no run, D-031), the browser's Back button during a run (open the page in a fresh tab first, or Back leaves the session's earlier page), resizing across 1024 and 768 px mid-run (`set viewport` while the run plays), the contact draft (Approve disabled while a field is empty or invalid; the mock answers `not sent`), Start again, and — from S — `POST /api/agent` with a body carrying anything besides `{ prompt }`.

## Step 5 — Clips — 5 minutes

Interactive check 4, feel (spec 09 §4), on the local test build. One clip per featured run — the `featuredQueries` of `agent.config.ts` — at 1440 and at 390. Start from `idle` and play each run by its own control, so the pacer and the choreography run as a visitor sees them — a paused state would hold the tickets. The fit run takes about 18 s to `answered`, the contact run about 12 s to `awaiting approval`. The controls (`agent.config.ts`, `src/components/`):

- **The ask chips**, `ui.ask.chips`: `fit`, `projects`, `skills`, `about`, `contact`, each `[data-region=ask] [data-chip-id="<id>"]`. At 390 only the first three chips show (`ask.css`), so there `about` and `contact` play from their tool cards, `[data-region=tools] [data-tool=get_about]` and `[data-region=tools] [data-tool=draft_contact]`.
- **`roles`** has no chip: its tool card, `[data-region=tools] [data-tool=get_roles]`.
- **`mcp-skills`** has no chip either: it plays only from the MCP tab's **Replay an MCP call** (`McpReplay`). Open the tab (`#tab-mcp`), then press `#panel-mcp .btns button`. That clip *is* the MCP replay clip: record it once per width, not again as a separate clip.

```bash
# not run yet (U-14 had no ffmpeg on PATH); the syntax is the pinned agent-browser's documentation
$AB set viewport 1440 900
$AB open "$LOCAL/?state=idle"
$AB record start "$OUT/videos/<query>-1440.webm" --fps 60 --cursor
$AB click '[data-region=ask] [data-chip-id="<query>"]'   # or the tool card, or: click '#tab-mcp', then click '#panel-mcp .btns button'
# wait for the run to finish, then
$AB record stop
```

Also one clip of the boot (open `$LOCAL/` in a fresh session; the boot runs once per tab). `record start` captures the page already open, so open it first. 60 fps because this is motion work.

`agent-browser record` needs `ffmpeg` on `PATH`; `corepack pnpm exec agent-browser doctor` says whether it is there. It was not on this machine in U-14, and nothing is installed for the pass. Since 2026-12-05 it is: `doctor` reports ffmpeg 9.1 at `/opt/homebrew/bin/ffmpeg` with the `.webm` and `.mp4` encoders, so the commands above should now run at 60 fps; no clip has been recorded with them yet, so the first pass that does fixes what is wrong here. If `doctor` says it is missing, use what U-14 used instead: a short Node script with Playwright's own `recordVideo` (`browser.newContext({ recordVideo: { dir, size } })`, then `page.video().path()` after `context.close()`), which uses the ffmpeg Playwright already keeps in `~/Library/Caches/ms-playwright/ffmpeg-*`. Its frame rate is Playwright's fixed rate (about 25 fps), not 60: say so beside the clips.

Clips are evidence, not a verdict: "recorded, awaiting the owner" until the owner answers.

## Step 6 — Code review — 20 minutes

`/code-review high` over the milestone's whole diff. The base is the **previous milestone tag**:

```bash
git tag --list 'milestone/*'                     # the owner creates these after each accepted pass (spec 10 §8)
git log --oneline milestone/<previous>..HEAD     # confirm the range is this milestone
```

Then `/code-review high milestone/<previous>..HEAD`. High, not max or ultra: those cost much more and the owner has not asked for them. If no tag exists yet — the first pass — the base is the **parent of the milestone's first commit** (`git rev-parse <first>^`), so the range starts with that commit; say in the report which range was reviewed. Find the first commit from the batch merges: `git log --first-parent --oneline origin/main`, then each batch pull request's `Closes #<n>` lines (`gh pr view <n> --json body`) name the tasks it carried. Where that batch also carried another milestone's task, its own commits may be left out with `^<sha>`, and the report says so. For U: the first commit is U-1's `5f80e8c`, its parent `ff9bc12`, so the range is `ff9bc12..2d7554b`. U-14 reviewed `ef8f872..2d7554b`, which is that range less `ef8f872`, B-5's commit, carried in the same batch b-4 (`ff9bc12..2d7554b ^ef8f872`).

The review comes back with its findings unverified. Before filing, read each in the code and reproduce what can be reproduced in the browser; the issue says which were reproduced and which are read only.

Review findings are findings of this pass and go through step 7 like any other.

`/security-review` is **not** part of this pass; the runtime's batch gets it (D-034).

## Step 7 — Report and issues — 10 minutes

### The report

A new file in `docs/log/` (`YYYY-MM-DD-qa-<milestone>.md`). The `check:rules` row for rule 11 fails any log file without the words "How it was verified", so the heading is not optional. Never edit an earlier entry.

Nothing under `qa/` is committed. The log entry carries the summary, the numbers and the evidence paths.

```markdown
### 2026-00-00 — Deep QA pass, milestone <letter>

Commit <sha> · local test build `NEXT_PUBLIC_E2E=1` · preview <url> (or the substitute, who decided it and why it was safe) · owner's go-ahead <date>

**What was done**

The milestone-level pass of `docs/specs/09-quality-and-testing.md` §8: all 24 boards and
`/e2e/states`, their interactions, accessibility and the keyboard, performance, an exploratory
session, clips, and `/code-review high` over `milestone/<previous>..HEAD`. <n> findings, each filed.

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
- Screen reader: <ran in step 2, recorded above, or cut: why, and the issue that carries it>.
- Lighthouse: <ran with the pinned dependency, or skipped and why>.
- BotID in production: not verifiable from here (spec 06).
```

Severity: **blocking** means the milestone is not done. The owner decides that, so propose it and say you are proposing.

### The issues

One per finding, with the evidence path in the body:

```bash
gh issue create --repo shubooff/agent-giorgi --milestone "<the milestone title of the pass's issue>" \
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

Finally: write the issue numbers back into the Findings table, commit the log entry (and any correction to this file), and open a pull request with it into the current batch branch: its title is the pass's issue title, its body starts `Refs #<n>` and has the five headings of `docs/specs/10-workflow.md` §3. The pass changes no application code. When the owner accepts the pass they create the tag `milestone/<letter>` (spec 10 §8), which is the next pass's review base — ask for it in the pull request.

## If you run out of time

Say so, in the report and to the owner: which step stopped where, what did not run, and what the next pass should start with. An honest partial pass is useful; one that claims coverage it did not reach is not (rule 11).
