# 08 — Design to code

> Roadmap tasks: F-2 (this spec), F-7 (pinning the artifacts and filling the manifest), G-1 (the
> generated tokens), and every task that builds a screen (G-4 to G-10, R-2 to R-5, P-3, P-4).
> Decisions: D-010 (inspectable choreography), D-012 (our own graph view), D-016 (`SAMPLE` tag),
> D-017 (the repository is private, so Actions minutes are metered).
> Assumes spec 03 for the fixture replay URL, spec 07 for the tokens and the choreography table,
> spec 09 for the three check levels and their budgets, and spec 10 for the pull request rules.

The design lives in two Claude artifacts. This spec says how they become files in the repository,
how the tokens become code, how a board becomes a check, and what a session does when a check fails.

It is deliberately lighter than the equivalent in `M2 Next.js`: about a dozen boards instead of
ninety-two, no Docker browser, and no pixel gate on a local run. The reason is in
`docs/HARNESS.md` section 5.

---

## 1. Source of truth

Two artifacts, named in `docs/design/BRIEF.md`:

1. **The design system** — tokens (including a machine-readable `tokens.json`), type and component
   anatomy.
2. **The canvas** — one named board per row of brief section 6, at a fixed size.

Where a board and a spec disagree, neither silently wins. The owner decides; until then the region
carries a waiver (section 4) naming the disagreement, so the check passes and the question stays
visible.

Claude Design now lives inside Claude as a Design artifact type. The standalone `claude.ai/design`
closes by 2026-12-14, so the artifact links are the only addresses that matter and no export from
the old site is kept.

---

## 2. What is pinned into `design/`

```
design/
  source/
    source.json              artifact url, version id, pulled-at, sha256 of every file below
    design-system/
      tokens.json             unchanged
      README.md               the design system's notes
    canvas/
      canvas.json             the board index: name, file, width, height
      *.html                  one file per board, unchanged
  manifest.ts                one entry per board (section 4)
  reference/                 CI-rendered board images, pixel check only (section 5.2)
```

**Pulling is a session step, not a script.** The artifacts are private claude.ai pages that only a
Claude session can read, so no script can fetch them. The session:

1. Reads the artifact with the Artifact tool's `read` action, `paths` for the files it needs and
   `out_dir` set to `design/source/design-system/` or `design/source/canvas/`.
2. Runs `pnpm design:source --record --design-system-version <v> --canvas-version <v>` with the two
   version ids the read printed. Both are required, so new hashes never sit beside an old version.
   The script writes `source.json` from the files that are on disk; it does not fetch anything.

`pnpm design:source --check` fails when any file under `source/` no longer matches its recorded
sha256, when `canvas.json` and the manifest disagree about the set of boards or any board's name or
size, or when an `expected-fail` region does not name an issue. It runs in CI at the per-commit
level, because it is a few hashes and costs no browser.

Formatter and linter ignore `design/source/` and `design/reference/`, so the pinned copies stay byte
for byte.

---

## 3. Tokens into code

`pnpm design:tokens` reads `design/source/design-system/tokens.json` through a Zod schema and writes
two files, each between generated markers so the rest of the file is hand-written:

- `src/app/tokens.css` — the CSS custom properties.
- `src/lib/motion/tokens.ts` — a frozen, typed object: durations as numbers of milliseconds,
  easings as strings, the stage spring, and the numeric motion values. The interaction checks read
  their expected values from here and from nowhere else.

The schema fails the generation, not the page, when:

- a token named in brief section 3 is missing;
- a signal colour has no `-dim` partner;
- a duration is not an integer number of milliseconds;
- a colour is not parseable.

`pnpm design:tokens --check` regenerates into memory and fails on any difference from the committed
files. It runs in CI at the per-commit level. A session never hand-edits either generated block; the
rule that catches an attempt is the `--check`.

---

## 4. The board manifest

`design/manifest.ts`, typed, one entry per board of `canvas.json`. An unlisted or extra board fails
`design:source --check`.

| Field | Meaning |
|---|---|
| `board` | the board's file name under `design/source/canvas/` |
| `name` | the board's name, exactly as the canvas and brief section 6 give it (`D2 · desktop run in progress`) |
| `title` | a short human label for the summary |
| `width`, `height` | from `canvas.json`, never typed by hand |
| `route` | the URL that reaches the board's state, including the fixture and pause parameters (section 4.1) |
| `viewport` | `{ width, height }` the page is set to; equal to the board's size for the eight desktop and four mobile boards, and the desktop viewport for the sheets |
| `owner` | the roadmap task or issue that makes this board pass |
| `status` | `pending` (the screen is not built: the board is listed, nothing runs), or `active` (its regions run) |
| `reason` | why a board is `pending` |
| `regions` | the named areas, section 4.2 |
| `interactions` | named interaction checks this board implies, section 5.3 |
| `waived` | typed waivers, section 4.3 |

### 4.1 Reaching a board's state

Settled, and specified in spec 03: in test builds only, `/?fixture=<name>&pause=<event index>`
replays a fixture trace from `tests/fixtures/` and stops at that event index, leaving the page in
exactly the state after that event. The parameters are read only when the build is a test build, so
production never has them.

So a manifest route looks like:

| Board | `route` |
|---|---|
| D1 | `/` |
| D2 | `/?fixture=adr-search&pause=4` |
| D3 | `/?fixture=adr-search&pause=11` |
| D4 | `/?fixture=contact&pause=6` |
| D5 | `/?fixture=eval-fail&pause=10` |
| D6 | `/?fixture=adr-search&pause=11&mode=trace` |
| D7 | `/?mode=mcp` |
| D8 | `/?focus=dock` |
| M1–M4 | the same fixtures at the mobile viewport |
| N1–N3 | a test-only page that renders every state of a component side by side |
| R1 | `/resume` |

A board whose state no fixture can produce stays `pending` with the reason, and the issue that owns
it adds the fixture.

### 4.2 Regions

A region is one named area with two selectors and a status.

| Field | Meaning |
|---|---|
| `region` | the fixed name from brief section 7.1 (`dock`, `node-adr-retriever`, `block-adr`, …) |
| `boardSelector` | how to find it on the board, normally `[data-region="<name>"]` |
| `pageSelector` | how to find it on the page, normally the same attribute; a CSS class is never a selector |
| `status` | `enforced` (its checks must pass) or `expected-fail` with `issue` |
| `issue` | required when `status` is `expected-fail` |

**Expected fail is a state in data, not in issue state.** Every region of an unbuilt screen starts as
`expected-fail` with the number of the issue that will build it. An `expected-fail` region runs as
**one** test that performs all of its checks and is marked as expected to fail: the run stays green
while any check differs, and the run fails as soon as every check passes, so the pull request that
built the screen must flip the region to `enforced` in the same pull request. One test rather than
four, because a single check of an unbuilt region often passes already (axe passes on an empty
region) and a passing expected-fail test fails the run.

An `enforced` region gets its checks as separate tests, so a failure names which check broke.

A test cannot read GitHub, so the status lives in the manifest and nowhere else. This also means one
board can enforce its `dock` while its `graph` still waits for a later task.

### 4.3 Waivers

A waiver is typed and complete or it is not a waiver:

```ts
{ region: 'block-stack', element: 'table "Stack"', property: 'letterSpacing',
  reason: 'the board draws the table with the design system default; the page uses the type token',
  approvedBy: 'owner', approvedOn: '2026-12-02', issue: 42 }
```

`reason`, `approvedBy` and `approvedOn` are required; `issue` is required when the waiver is meant to
end. `design:source --check` fails on a waiver missing any of them, and on a waiver that matches
nothing (a waiver that has quietly stopped applying is noise).

A waiver suppresses one property of one element. It never suppresses a whole region: a region that
cannot pass is `expected-fail` with an issue.

---

## 5. The four checks

### 5.1 Layout and style — the main check

One extractor, `design/extract.ts`, run on the board and on the page. It returns, for every heading,
landmark, group, link, button, form control, list item, table cell and text paragraph in the region:
its role, its accessible name, its box relative to the region's origin, and its computed font
family, size, weight, line height, letter spacing, colour, background colour, border widths and
colours, radius, padding, gap, opacity and transform.

Elements are matched **by role and accessible name**. Then:

- every board element must be found in the page;
- every page element inside a compared region must be found in the board, or be listed in the
  manifest with a reason;
- **boxes:** size and position within ±1 px;
- **computed styles:** equal exactly, except colours, which may differ by an OKLab distance of at
  most 0.004 — about one 8-bit step, the allowance for a colour the CSS pipeline reserialises;
- the colour of a border side whose width is 0 is not compared: it is invisible and the two sides
  disagree for no reason.

This check does not differ between macOS and Linux: boxes and computed styles are the same on both.
So it runs locally and in CI, at the per-pull-request level, and it is the check a session works
from.

### 5.2 Pixel comparison — milestone only

Only at the milestone level, only in CI, only on Linux, and the references are rendered in the same
CI job that compares them. Nothing is committed from a developer machine and there is no Docker
browser anywhere.

The job renders each board at its size with reduced motion and no network, writes
`design/reference/<board>/<region>.png`, screenshots the same region of the page, and compares them
with a colour-distance threshold of 0.1, anti-aliased pixels not counted, and at most 0.1 % of a
region's pixels different.

It is never a local gate. A session that wants to look at pixels takes a screenshot and reads it
(the `design-check` skill), which is a judgement, not a test.

### 5.3 Interaction and motion

Per pull request, locally and in CI. For each interaction named on a board:

- **Timing against tokens.** The interaction is performed, and every animation running on the page
  is read through `document.getAnimations()`; each one's `getComputedTiming().duration` and `easing`
  must equal the token that spec 07 section 4 gives it. An animation with no row in that table is a
  failure.
- **No forbidden property.** Each running animation's `effect.getKeyframes()` must not touch
  `width`, `height`, `top`, `left`, `filter` or `backdrop-filter`, and no transition may use
  `transition-property: all`.
- **Reduced motion.** The same interaction is run again under `prefers-reduced-motion: reduce`: no
  animation longer than 0.01 ms, and the same final `data-status` and `data-phase` on every node as
  the first run.
- **The behaviour.** Focus, `aria-expanded`, modality, scroll lock and the end state where they
  apply. The end state of an interaction must match the board that draws it: the open stage is board
  D3.

The stage spring is the exception: it has no fixed duration, so it is checked by its end transform
and by settling within 1 s.

### 5.4 Accessibility

axe per region, on each board's state and on each interaction's end state. No serious or critical
issue. A region whose axe failure waits for an issue is `expected-fail` with that issue, like any
other region.

### 5.5 Where each check runs

| Check | Local | CI per commit | CI per pull request | CI per milestone |
|---|---|---|---|---|
| `design:source --check` | yes | yes | yes | yes |
| `design:tokens --check` | yes | yes | yes | yes |
| 5.1 layout and style | yes | — | yes | yes |
| 5.3 interaction and motion | yes | — | yes | yes |
| 5.4 axe | yes | — | yes | yes |
| 5.2 pixels | **no** | — | — | yes |

While the repository is private (D-017), Actions minutes are metered, so the per-pull-request level
stays inside spec 09's five minutes and the per-milestone level runs on request.

### 5.6 Budgets

| Thing | Budget | Where the time goes |
|---|---|---|
| One region, from a session, against its board | **under 2 minutes** | the dev server is already running: serve the canvas (~3 s), open the board and the page (~10 s), `get box` and `get styles` on both sides (~8 s), read the difference |
| 5.1 over every board | **under 5 minutes** | 16 board states; each one is a page load at a fixture URL plus one extraction, about 3 s, so about 50 s of page work, plus axe per region at about 0.3 s over about 60 regions, about 20 s, inside a run that already has a build and a server |
| 5.3 over every interaction | inside the same 5 minutes | about a dozen interactions, each performed twice (moving and reduced), about 4 s each, about 90 s |
| 5.2 over every board | milestone only, no budget on a session's time | runs unattended in CI |

None of these numbers is measured: the application does not exist yet. They are the allocation the
budgets are built from, and the first task that runs the harness (F-7, then G-4) records the real
figures in its session log and corrects this table.

---

## 6. What a session does when a check fails

A failure names the element and the property, on one line, with the board's value first and the
page's second:

```
D2 · dock  button "Inspect recent ADRs"  height 32 → 36
D2 · graph  group "tool://adr-retriever"  borderColor oklab(…) → oklab(…)  distance 0.021
D3 · stage  complementary "Artifact stage"  x 920 → 880
```

That list is the work. The order is fixed:

1. **Read the whole list before changing anything.** One wrong token moves fifty elements; one wrong
   padding moves everything after it. Fix the cause, not the first line.
2. **If a token is wrong,** the design system is wrong, not the code: go to section 7. Never edit a
   generated token file.
3. **If the board is wrong,** say so in the pull request as an open question for the owner and add a
   waiver naming the disagreement. Do not change the code to match a board the owner has not
   confirmed.
4. **If the page is wrong,** fix the page and run the one region again (the skill, under two
   minutes), not the whole set.
5. **If a region cannot pass in this pull request,** mark it `expected-fail` with the issue that will
   fix it, and say in the pull request which regions were flipped and why.
6. **Never widen a tolerance** to make a check pass. The tolerances in section 5.1 change only by a
   decision entry.

---

## 7. How a design change is made

Design first, always. The order is not negotiable, because the tokens and the references are
generated from the artifacts, and code that moves first makes them disagree.

1. **Owner:** edits the design system or the canvas and says it is approved. A canvas change that
   needs a new token goes through the design system first.
2. **Session, pull:** the Artifact tool's `read` into `design/source/…`, then
   `pnpm design:source --record --design-system-version <v> --canvas-version <v>`.
   `git diff --stat design/source` lists what changed.
3. **Regenerate:** `pnpm design:tokens`. If a token moved, the whole product moved.
4. **Manifest:** add or remove entries for boards added or removed, with their owner and status.
5. **Run the checks:** 5.1, 5.3 and 5.4. Every region the change broke now fails.
6. **Issues:** one issue per screen with broken regions. A board owned by a task that has not started
   needs no issue: that task's done-when already covers it.
7. **Mark what now fails** in the manifest as `expected-fail` with the issue from step 6, so the run
   is green again and the state is honest.
8. **Commit steps 2 to 4 and 7 as one design pull request,** so the source, the generated tokens and
   the manifest never diverge and `main` stays green. The code follows in the issues' own pull
   requests, each flipping its regions back to `enforced`.

---

## 8. Commands

Added to `package.json` and to `AGENTS.md`'s commands section as each one comes into existence.

| Command | What it does |
|---|---|
| `pnpm design:source --record --design-system-version <v> --canvas-version <v>` | write `design/source/source.json` from the files on disk |
| `pnpm design:source --check` | fail on drift, on a board set that disagrees with the manifest, on an `expected-fail` region with no issue, or on an incomplete waiver |
| `pnpm design:tokens` | generate `src/app/tokens.css` and `src/lib/motion/tokens.ts` from `tokens.json` |
| `pnpm design:tokens --check` | fail when either generated file drifts |
| `pnpm test:design [--board <name>] [--region <name>]` | checks 5.1, 5.3 and 5.4; with no narrowing, every active board |
| `pnpm test:design --pixels` | check 5.2; refuses to run outside CI on Linux |

A session comparing one region by hand uses the `design-check` skill, not these commands.

---

## How this is verified

| Claim | Check | Level |
|---|---|---|
| The pinned source matches the artifacts it came from | `pnpm design:source --check` against the recorded sha256 and versions | per commit |
| The manifest lists exactly the canvas's boards, with their names and sizes | the same check, reading `canvas.json` | per commit |
| Every `expected-fail` region names an issue, and every waiver is complete | the same check | per commit |
| The code's tokens equal the design source | `pnpm design:tokens --check` | per commit |
| Each `enforced` region matches its board | check 5.1, as separate tests | per pull request |
| Each `expected-fail` region is still failing | one test marked as expected to fail; the run fails when it starts passing | per pull request |
| Motion matches the tokens and animates no forbidden property | check 5.3 | per pull request |
| Reduced motion ends in the same state | check 5.3's second run | per pull request |
| No region has a serious or critical accessibility issue | check 5.4 | per pull request |
| The built pages match the boards pixel for pixel within tolerance | check 5.2, in CI on Linux, references rendered in the same job | per milestone |
| A session can compare one region against its board in under 2 minutes | the `design-check` skill, timed and recorded in the session log the first time it is run against a real page | once, at F-7 or G-4 |
| The whole of check 5.1 fits in 5 minutes | `pnpm test:design` timed, and section 5.6 corrected with the real figure | once, at G-4 |
