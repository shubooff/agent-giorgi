# 08 — Design to code

> Roadmap tasks: F-2 (this spec), F-7 (pinning the artifacts and filling the manifest), G-1 (the
> generated tokens), and every task that builds a screen (G-4 to G-10, R-2 to R-5, P-3, P-4).
> Decisions: D-010 (inspectable choreography), D-012 (our own graph view), D-016 (`SAMPLE` tag),
> D-017 (the repository is private, so Actions minutes are metered), D-018 (R9).
> Rulings applied: R1 (attributes), R2 (scripts), R3 (level names), R4 (statuses), R5 (fixture
> names), R6 (test-only routes, and where fixture states may be checked), R7 (tokens),
> R12 (one scale transform), R19 (design checks at the pull request level), R20 (comparing board
> and page), R21 (reading animations).
> Assumes spec 00 (the script list and the rules table), spec 01 §2 (the nine node slugs),
> spec 02 (the graph, and "Attributes tests may read"), spec 03 §7 (the fixture hook and the
> fixture table), spec 07 (the tokens and the choreography table), spec 09 (the check levels and
> their budgets), spec 10 (the pull request rules).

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
carries a waiver (section 4.3) naming the disagreement, so the check passes and the question stays
visible.

Claude Design is a Design artifact type inside Claude, so the artifact links are the only addresses
that matter and nothing is exported from anywhere else.

---

## 2. What is pinned into `design/`

```
design/
  source/
    source.json              artifact url, pulled-at, sha256 of every file below
    design-system/
      tokens.json             unchanged
      README.md               the design system's notes
      motion.md               the choreography table as the design system states it
      components/
        bundle.css            the component CSS, class prefix `ag-`, written only against tokens
        <Component>/preview.html, README.md   one per component, every state
    canvas/
      canvas.json             the board index: id, name, file, width, height
      *.html                  one file per board, unchanged
  manifest.ts                one entry per board (section 4)
  extract.ts                 the one extractor, run on a board and on a page (section 5.1)
  reference/                 CI-rendered board images, for the pixel check only (section 5.2)
```

**Pulling is a session step, not a script.** The artifacts are private claude.ai pages that only a
Claude session can read, so no script can fetch them. The session:

1. Reads the artifact with the Artifact tool's `read` action, `paths` for the files it needs and
   `out_dir` set to `design/source/design-system/` or `design/source/canvas/`.
2. Runs `pnpm design:source --record`, which writes `source.json` from the files on disk and
   fetches nothing.

**On version ids (G-1).** This spec first required `--design-system-version` and `--canvas-version`
on every `--record`. A Claude Design System artifact publishes no version id a session can read, so
the recorded identity is the artifact URL and the date it was pulled, and the sha256 per file is
what actually detects drift. The two flags are not implemented; if the artifact type ever prints a
version id, it belongs beside the URL in `source.json`.

`pnpm design:source --check` fails when any file under `source/` no longer matches its recorded
sha256, when a file has been added or removed, when `canvas.json` and the manifest disagree about
the set of boards or any board's id, name or size, when an `expected-fail` region does not name an
issue, or when a waiver is incomplete. It belongs to the **commit level**: the local hook runs it,
and so does the fast part CI runs on each push (R3). It costs a few hashes and no browser.

**What runs today (G-1).** G-1 pinned the design system and implemented the hash side of
`--record` and `--check`; the canvas, `canvas.json`, the manifest comparison, the
expected-fail-needs-an-issue check and the waiver check arrive with F-7 (#7), and until then the
script prints that they did not run rather than passing silently. `lefthook.yml` runs
`design:source --check` and `design:tokens --check` at pre-commit. They are **not** part of
`pnpm check`, whose contents spec 00 §2 fixes, and not yet a step of CI's `static` job, because
`ci.yml` is under `.github/` and a task touching it is reviewed alone (D-025).

Formatter and linter ignore `design/source/` and `design/reference/`, so the pinned copies stay byte
for byte.

---

## 3. Tokens into code

`pnpm design:tokens` reads `design/source/design-system/tokens.json` through a Zod schema and writes
two files **in full** — neither has a hand-written part, so each carries a "generated, do not edit"
header and `--check` compares the whole text, which catches an edit of any line. (This spec first
said "between generated markers"; there was nothing to put outside them. G-1.)

- `src/app/tokens.css` — the CSS custom properties, including the derived `--delay-after-*` group
  (spec 07 §2.4), each emitted as `var(--duration-<name>)` so no delay value is typed twice, plus
  `color-scheme: dark` and one `.type-<style>` class per type style.
- `src/lib/motion/tokens.ts` — a frozen, typed object exported as `tokens`: durations and delays in
  milliseconds, easings as strings, the stage spring's parameters, the sizes of spec 07 §2.2 as
  numbers, and the numeric motion values. The interaction checks read their expected values from
  here and nowhere else, and `layout.ts` imports `tokens.size` rather than holding constants.

Neither generated file is formatted by `oxfmt`: the generator is their formatter and
`design:tokens --check` is the single authority on their contents, so both are in
`.oxfmtrc.json`'s ignore list beside `design/source/`.

**The component CSS.** `design/source/design-system/components/bundle.css` is copied to
`src/app/components.css`, which `src/app/globals.css` imports into Tailwind's `components` layer so
a utility class still overrides an `ag-` class. It is changed only where the application needs it,
each change named in its header; it is not formatted either, so `git diff --no-index` against the
pinned original shows exactly those changes. `globals.css` holds the reset, the canvas dot grid,
the focus ring, the reduced-motion rule and the `@theme inline` block that maps Tailwind's
namespaces onto the tokens.

Spec 07 §2.5 lists what the generator refuses. `pnpm design:tokens --check` regenerates into memory
and fails on any difference from the committed files; it runs at the commit level beside
`design:source --check`. A session never hand-edits either generated block, and the `--check` is
what catches an attempt.

---

## 4. The board manifest

`design/manifest.ts`, typed, one entry per board of `canvas.json`. An unlisted or extra board fails
`design:source --check`.

| Field | Meaning |
|---|---|
| `id` | the board id: `D1`…`D8`, `M1`…`M4`, `N1`…`N3`, `R1`. This is what `--board <id>` takes (R2, R4) |
| `board` | the board's file name under `design/source/canvas/` |
| `name` | the board's name as the canvas gives it (`D2 · desktop run in progress`), for the summary only — never typed at a prompt |
| `width`, `height` | from `canvas.json`, never typed by hand |
| `route` | the URL that reaches the board's state (section 4.1) |
| `viewport` | `{ width, height }` the page is set to. **Pinned together with the camera state that puts the world layer's `z` at 1** (section 5.1) |
| `owner` | the roadmap task or issue that makes this board pass |
| `status` | `pending` (the screen is not built: the board is listed, nothing runs) or `active` (its regions run) |
| `reason` | why a board is `pending` |
| `regions` | the named areas (section 4.2) |
| `interactions` | the named interaction checks this board implies, and the steps that reach the board's state from its route (section 4.1) |
| `waived` | typed waivers (section 4.3) |

### 4.1 Reaching a board's state

There are exactly **two** test-only routes, both owned by spec 03 and present only when
`NEXT_PUBLIC_E2E=1` (R6):

- `/?fixture=<name>&pause=<index|last>` — replays a fixture and stops at that event's `seq`.
- `/e2e/states` — every node, block, top strip and dock state side by side.

**Fixture names are spec 03 §7's and only those (R5):** `adr-run`, `stack-run`, `harness-run`,
`contact-run`, `eval-fail-run`, `tool-error-run`.

Anything else is reached **by interaction from `/`**, named in the entry's `interactions`. There are
no `?mode=` or `?focus=` parameters.

| Board | `route` | How the state is reached |
|---|---|---|
| D1 | `/` | — |
| D2 | `/?fixture=adr-run&pause=4` | — |
| D3 | `/?fixture=adr-run&pause=last` | — |
| D4 | `/?fixture=contact-run&pause=last` | the run finishes with the approval pending, phase `AWAITING_APPROVAL`, the stage open on the contact card (R9) |
| D5 | `/?fixture=eval-fail-run&pause=last` | — |
| D6 | `/?fixture=adr-run&pause=last` | click the `Agent trace` tab |
| D7 | `/` | click the `MCP` tab |
| D8 | `/` | press `Cmd+K` |
| M1–M4 | the same fixtures at the mobile viewport | M4 as D4 |
| N1–N3 | `/e2e/states` | — |
| R1 | `/resume` | — |

**Where fixture states may be checked (R6).** The hook never exists on a production or preview
deployment, so no check at any level may reach for it there. Every board check runs against a
**local production build** with the flag: `next build && next start` with `NEXT_PUBLIC_E2E=1`. A
preview deployment is for the owner to look at, never for a board check.

A board whose state no fixture can produce stays `pending` with the reason, and the issue that owns
it adds the fixture to spec 03 §7's table.

### 4.2 Regions

A region is one named area with two selectors and a status.

| Field | Meaning |
|---|---|
| `region` | the fixed name from brief section 7.1 (`dock`, `node-tool_adr_retriever`, `block-repo`, …) |
| `boardSelector` | how to find it on the board, normally `[data-region="<name>"]` |
| `pageSelector` | how to find it on the page, normally the same attribute. A CSS class is never a selector |
| `status` | `enforced` (its checks must pass) or `expected-fail` with `issue` |
| `issue` | required when `status` is `expected-fail` |
| `hidden` | page elements inside the region that are visually hidden and that no board draws, each with its reason (section 5.1) |

Region names use the **node slugs of spec 01 §2** (R1): `node-agent`,
`node-memory_enterprise_ecommerce`, `node-memory_solutions_architecture`,
`node-memory_ai_harnesses`, `node-tool_nextjs_stack`, `node-tool_adr_retriever`,
`node-tool_github_inspector`, `node-tool_contact_dispatch`, `node-eval_engineering_standards`.

**D-026 adds nineteen more node regions and seven surfaces.** The node ones follow the same rule,
from spec 11 §2.1's slugs: `node-chip_adr_001` and the other nine chips, `node-check_schema`,
`node-check_grounding`, `node-check_tool_use`, `node-check_completion`, `node-output_answer`,
`node-registry_content`, `node-proto_mcp`, `node-proto_llms`, `node-proto_markdown`. The surfaces
are named for what they are, like `dock` and `strip`: `minimap`, `viewcontrol`, `palette`,
`inspector`, `reading`, and the three new block regions `block-sequence`, `block-code`,
`block-waterfall`.

**None of them has a board yet.** F-7 draws them; until it does, every one of these regions is
`expected-fail` with the issue that builds it, and what holds in the meantime is spec 11 §11's named
tests, which do not need a board. A board the canvas does not contain is not listed in the manifest
at all — §4's "an unlisted or extra board fails `design:source --check`" is unchanged.

**Expected fail is a state in data, not in issue state.** Every region of an unbuilt screen starts as
`expected-fail` with the number of the issue that will build it. An `expected-fail` region runs as
**one** test that performs all of its checks and is marked as expected to fail: the run stays green
while any check differs, and the run fails as soon as every check passes, so the pull request that
built the screen must flip the region to `enforced` in the same pull request. One test rather than
four, because a single check of an unbuilt region often passes already (axe passes on an empty
region) and a passing expected-fail test fails the run.

An `enforced` region gets its checks as separate tests, so a failure names which check broke.

A test cannot read GitHub, so the status lives in the manifest and nowhere else. One board can
enforce its `dock` while its `graph` still waits for a later task.

### 4.3 Waivers

A waiver is typed and complete or it is not a waiver:

```ts
{ region: 'block-stack', element: 'table "Stack"', property: 'letterSpacing',
  reason: 'the board draws the table with the design system default; the page uses the type token',
  approvedBy: 'owner', approvedOn: '2026-12-02', issue: 42 }
```

`reason`, `approvedBy` and `approvedOn` are required; `issue` is required when the waiver is meant to
end. `design:source --check` fails on a waiver missing any of them, and on a waiver that matches
nothing — a waiver that has quietly stopped applying is noise.

A waiver suppresses one property of one element. It never suppresses a whole region: a region that
cannot pass is `expected-fail` with an issue. It also cannot absorb a wholesale role mismatch; that
is what brief section 7.3's anatomy contract is for (section 5.1).

**One role the contract gains (D-026).** An item chip and a check node are plain `<button>`s named
by their URI, so their matched role is `button`, not `group` (spec 11 §6). Every other node of the
world is still a `group` named by its URI. The anatomy contract names both, so a chip drawn as a
group on a board and built as a button on the page is a mismatch the check reports rather than a
difference a waiver hides.

---

## 5. The four checks

### 5.1 Layout and style — the main check

One extractor, `design/extract.ts`, run on the board and on the page. For every element it collects,
it returns the element's role, its accessible name, its `data-part` where it has one, its box
relative to the region's origin, and its computed font family, size, weight, line height, letter
spacing, colour, background colour, border widths and colours, radius, padding, gap, opacity and
transform.

**What it collects, and what it skips.** It walks landmarks, headings, groups, links, buttons, form
controls, tabs, tables and their cells, list items and text paragraphs. It skips an element that is
`display: none`, `visibility: hidden`, `aria-hidden="true"`, `inert`, of zero area, or clipped to
under 2 px in either dimension by its own or an ancestor's clip. Clipping is how the accessible run
log is hidden on desktop (spec 03 §8), so that `<ol>` is skipped there and compared on boards M1 and
M2, where it is the visible timeline. A page element that is visually hidden for another reason and
that no board draws must be listed in the region's `hidden` with its reason, or the check fails and
names it.

**Matching (R20).** By region first, then by role and accessible name, and by `data-part` where a
role cannot be named. ARIA prohibits naming the `paragraph` role and `listitem` takes no name from
its contents, so the node caption, the telemetry line, the message line and the verdict line are
matched by `data-part` — which is why spec 07 §6 requires it on each of them. An element with
neither an accessible name nor a `data-part` is reported as unmatched; it is never paired by
position.

Then:

- every board element must be found in the page;
- every page element inside a compared region must be found in the board, or be listed in the
  region's `hidden` or the manifest's `waived` with a reason;
- the result reports **unmatched counts per side** (`board-side 4 unmatched, page-side 0`), so a
  board drawn with different markup reads as a board problem and not as a style difference.

**Boxes (R20).** Containers and controls are compared at ±1 px in size and position. **Text is not
compared by box.** A text element's width and height follow font shaping and platform rounding, so
for a text element the check compares its computed font properties and its colour, and its box only
in the axis the layout fixes (a full-width paragraph's `x` and `width`, never its `height`). The
earlier claim that boxes are identical across operating systems is withdrawn: it is not true of
text, which is also why the pixel check is restricted to one platform (section 5.2).

**Fonts.** Every font a compared region uses is self-hosted through `next/font`, and the extractor
asserts with `document.fonts.check` that the family it is comparing actually loaded. A region whose
font did not load fails rather than comparing fallback metrics.

**Normalisation before comparing.** Values that render identically must compare equal:

- `letter-spacing: normal` and `line-height: normal` are resolved against the computed font;
- `gap: normal` becomes `0px`;
- lengths are rounded to 0.5 px;
- `font-family` is compared as the first available family, not as the stack.

**Colour.** Compared in OKLab at a distance of at most 0.004 — about one 8-bit step, the allowance
for a colour the CSS pipeline reserialises. **Alpha is compared exactly**, and the dock's 80 %
surface is therefore compared as an alpha colour on both sides: a board that flattens it must be
fixed or waived, not absorbed by the distance. The backdrop blur itself is not a compared property.
The colour of a border side whose width is 0 is not compared: it is invisible, and the two sides
disagree for no reason.

**The camera's scale (R12, as amended by D-026).** The world layer carries one
`translate(…) scale(…)` — the camera's — so a node's rendered box is its design box times the
camera's `z` while its computed padding, border width and radius stay at design size. The
version-1 `--graph-scale` custom property, its width steps and its resize observer are gone.

A board entry therefore **names the camera state it is compared at**, and the check **reads the
world layer's `transform` and asserts `z` is exactly 1** before comparing any `node-*` region.
There are two ways to get there, and a board entry uses one of them:

- `interactions` ends with the camera parked at `z` 1 — double-clicking a single node frames it at the
  ceiling: a double-click frames one node and a manual zoom reaches `value.camera-zoom-max`; or
- the test drives the camera to a known frame first, which it can do because the camera has no mode and no automatic move to fight (spec 11 §4).

If neither can put `z` at 1 for a state, that state's `node-*` regions are `expected-fail` with the
issue that owns them, rather than compared at a fraction. **A region is never compared while a
camera move is in flight**: the check waits for the layer's `transform` to stop changing, which is
the same wait spec 11 section 11 uses for settle time.

This check depends on no platform-specific pixel rendering once text boxes are out of it, so it runs
locally and in CI, and it is the check a session works from.

### 5.2 Pixel comparison — milestone level only

Only at the milestone level, only in CI, only on Linux, and the references are rendered in the same
CI job that compares them. Nothing is committed from a developer machine and there is no Docker
browser anywhere.

The job renders each board at its size with reduced motion and no network, writes
`design/reference/<id>/<region>.png`, screenshots the same region of the page, and compares them
with a colour-distance threshold of 0.1, anti-aliased pixels not counted, and at most 0.1 % of a
region's pixels different.

It is never a local gate. A session that wants to look at pixels takes a screenshot and reads it
(the `design-check` skill), which is a judgement, not a test.

### 5.3 Interaction and motion

For each interaction named on a board, using the collector of **R21**:

1. **A collector is installed in the page before the action.** It listens for `transitionrun` and
   `animationstart` on `document` (both bubble) and also reads `getAnimations()` on each frame,
   recording for each animation its target's `data-*` attributes, its property or animation name,
   its `getComputedTiming()` and its `getKeyframes()`. Reading `getAnimations()` once after the
   action is a race at both ends — a short transition has already finished, and one that needs a
   frame to start has not begun — and that race is what makes such a check intermittently flaky.
2. **The action is performed**, then the assertions run over everything collected:
   - the collection is **non-empty** where spec 07 §4 says something animates. "Nothing animated"
     can never pass as "nothing forbidden animated";
   - each collected animation's `duration`, `delay` and `easing` equal the tokens spec 07 §4 gives
     that step, the delay computed from the table's order (spec 07 §2.4);
   - no collected animation's keyframes touch `width`, `height`, `top`, `left`, `filter`,
     `backdrop-filter`, `stroke-dashoffset` or `clip-path`, and no transition declares
     `transition-property: all`;
   - **the collection is scoped to the region under test** (its subtree, plus the stage root and the
     app root where the row names them), so a font-loading transition, a development overlay, a
     user-agent animation or the idle heartbeat firing in another region does not fail the check;
   - an animation inside the scope with no row in spec 07 §4 is a failure.
3. **Reduced motion.** The same interaction under `prefers-reduced-motion: reduce`: nothing
   collected has a duration above zero, **and nothing collected has infinite iterations** — a
   heartbeat zeroed to `0s` but still looping would otherwise pass. Spec 07 §4.3 implements this as
   `animation: none` rather than a zeroed duration, so no object is created at all. The end state
   must equal the first run's `data-status` and `data-phase` on every node.
4. **Two animations are exempted by name**, and only two (D-026). The **stage spring** — the
   animation whose target is the stage root — is asserted by spec 07 §4.5's three assertions:
   present, correct end state, settled within `motion.duration.stage-settle-cap` measured by reading
   the computed `transform` until it stops changing. The **camera** — the `transform` of the world
   layer — never appears in the collector at all, because it is a retargeted spring in a
   `requestAnimationFrame` loop and not an `Animation`; it is asserted by spec 07 §4.6's four
   assertions, sampled frame by frame. For the camera, **absence from the collector is expected**,
   which is the opposite of the stage spring's rule, so the two are listed separately rather than as
   one "springs" exemption.
5. **The behaviour.** Focus, `aria-expanded`, modality, scroll lock and the end state where they
   apply. The end state of an interaction must match the board that draws it: the open stage is
   board D3. A smooth `scrollIntoView` is not an `Animation`, so the mobile scroll behaviour is
   **unchecked** (spec 07 §4.4).

### 5.4 Accessibility

**One axe run per board state**, scoped with an `include` list to that state's compared regions —
not one run per region. axe is built to run once per page state, and a run is 0.5–3 s, so sixty
per-region runs would consume spec 09's whole pull request budget on their own. No serious or
critical issue. A region whose axe failure waits for an issue is `expected-fail` with that issue.

### 5.5 Where each check runs (R3, R19)

| Check | Commit level (local hook, and the fast part CI runs per push) | Pull request level | Milestone level |
|---|---|---|---|
| `design:source --check` | yes | yes | yes |
| `design:tokens --check` | yes | yes | yes |
| 5.1 layout and style | — | the touched boards, by the author, re-run by the reviewer when a region flips to `enforced` | every board |
| 5.3 interaction and motion | — | the touched boards' interactions | every interaction |
| 5.4 axe | — | the touched boards' states | every state |
| 5.2 pixels | **no** | **no** | yes, in CI on Linux |

**At the pull request level the author runs `pnpm test:design --board <id>` for the boards whose
regions the pull request builds or touches, and reports the result in the pull request description.
The author's own report is not evidence, so the reviewing session re-runs those boards whenever a
pull request changes a region's status to `enforced` (R19).** Once the repository is public, CI runs
the touched boards on each push. **The design suite is not in CI at all until its duration has been
measured** (section 5.6), because D-017 means Actions minutes are metered today.

### 5.6 Budgets

| Thing | Budget | Where the time goes |
|---|---|---|
| One region, from a session, against its board | **under 2 minutes** | the local build is already serving: serve the canvas (~3 s), open the board and the page (~10 s), `get box` and `get styles` on both sides (~8 s), read the difference |
| 5.1 over the boards one pull request touches | inside spec 09's pull request budget | typically one to three boards: a page load at a fixture URL plus one extraction each, about 3 s per board state |
| 5.1 over every board | **under 5 minutes**, milestone level | 16 board states at about 3 s of page work, about 50 s; plus one axe run per state at 0.5–3 s, about 16–50 s |
| 5.3 over every interaction | inside the same 5 minutes | about a dozen interactions, each performed twice (moving and reduced), about 4 s each, about 90 s |
| 5.2 over every board | no budget on a session's time | runs unattended in CI |

**None of these numbers is measured:** the application does not exist yet. They are the allocation
the budgets are built from. The first task that runs the harness (F-7, then G-4) records the real
figures in its session log and corrects this table, and the suite enters CI only once that figure
exists (section 5.5).

---

## 6. What a session does when a check fails

A failure names the element and the property, on one line, with the board's value first and the
page's second:

```
D2 · dock  button "Inspect recent ADRs"  height 32 → 36
D2 · graph  group "tool://adr-retriever"  borderColor oklab(…) → oklab(…)  distance 0.021
D2 · node-tool_adr_retriever  p [data-part="telemetry"]  fontSize 11px → 12px
D3 · stage  complementary "Artifact stage"  x 920 → 880
D3 · block-repo  board-side 4 unmatched, page-side 0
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
5. **If the failure is an unmatched count on the board side,** the board's markup does not follow
   brief section 7.3's anatomy contract. That is a design fix, not a waiver.
6. **If a region cannot pass in this pull request,** mark it `expected-fail` with the issue that will
   fix it, and say in the pull request which regions were flipped and why.
7. **Never widen a tolerance** to make a check pass. The tolerances in section 5.1 change only by a
   decision entry.

---

## 7. How a design change is made

Design first, always. The tokens and the references are generated from the artifacts, so code that
moves first makes them disagree.

1. **Owner:** edits the design system or the canvas and says it is approved. A canvas change that
   needs a new token goes through the design system first.
2. **Session, pull:** the Artifact tool's `read` into `design/source/…`, then
   `pnpm design:source`. `git diff --stat design/source` lists what changed.
3. **Regenerate:** `pnpm design:tokens`. If a token moved, the whole product moved.
4. **Manifest:** add or remove entries for boards added or removed, with their owner and status.
5. **Run the checks:** 5.1, 5.3 and 5.4 for the boards the diff touches. Every region the change
   broke now fails.
6. **Issues:** one issue per screen with broken regions. A board owned by a task that has not started
   needs no issue: that task's done-when already covers it.
7. **Mark what now fails** in the manifest as `expected-fail` with the issue from step 6, so the run
   is green again and the state is honest.
8. **Commit steps 2 to 4 and 7 as one design pull request,** so the source, the generated tokens and
   the manifest never diverge and `main` stays green. The code follows in the issues' own pull
   requests, each flipping its regions back to `enforced`.

---

## 8. Commands, and the token names spec 02 switches to

The scripts are spec 00's (R2); this spec adds none.

| Command | What it does |
|---|---|
| `pnpm design:source` (`--record` is the default) | write `design/source/source.json` from the files on disk: the artifact URL, the date pulled, and a sha256 per file |
| `pnpm design:source --check` | fail on drift, on a board set that disagrees with the manifest, on an `expected-fail` region with no issue, or on an incomplete waiver |
| `pnpm design:tokens` | generate `src/app/tokens.css` and `src/lib/motion/tokens.ts` |
| `pnpm design:tokens --check` | fail when either generated file drifts |
| `pnpm test:design [--board <id>] [--region <name>]` | checks 5.1, 5.3 and 5.4. `--board` takes the manifest's board **id** (`D2`), never its name, which contains a middle dot. With no narrowing, every active board |
| `pnpm test:design --pixels` | check 5.2; refuses to run outside CI on Linux |

A session comparing one region by hand uses the `design-check` skill, not these commands.

**Token names (R7).** Spec 07 §2 is the single definition. Spec 02's draft uses a few names that are
not in it; these are the replacements, and spec 02 switches to the right-hand column:

| Spec 02 draft name | Spec 07 token | Note |
|---|---|---|
| `packet-out` | `motion.duration.packet` | one fixed token |
| `packet-in` | `motion.duration.packet` | the same token; the direction is the animation's, not the duration's |
| `packet-out` "scaled by the edge's `length`" | `motion.duration.packet`, unscaled | a scaled duration matches no token and spec 09 compares it exactly (R7) |
| `status` | `motion.duration.status` | adopted from spec 02 |
| `pill` | `motion.duration.pill` | adopted from spec 02. The pill's width is fixed to the widest phase word, so nothing animates a width |
| `eval-flash` | `motion.duration.eval-flash` | adopted from spec 02; it is the `run-finish` row of spec 07 §4.1 |
| `graph-shift` | `motion.duration.graph-shift` | adopted from spec 02 |
| `dim` | `motion.duration.dim` | already the same |
| `stage` | `motion.spring.stage.*` | the spring's parameters |
| `ease-dim` | `motion.easing.exit` | spec 07's name for the same curve |
| `ease-shift` | `motion.easing.standard` | spec 07's name for the same curve |
| `--stage-w` | `size.stage-w` (`--size-stage-w`) | 520 px, settled by R9 |
| the contact node's expanded height | `size.contact-panel-h` (`--size-contact-panel-h`) | 48 px of reserved space, R13 |
| node sizes held in `layout.ts` | `size.node-<kind>-w`, `-h` | imported from the generated tokens |
| the graph's fit-to-container scale | — | **removed by D-026.** There is no `--graph-scale`, no width steps and no observer: the camera decides what is on screen (spec 11 §4) |
| the graph's shift when the stage opens | — | **removed by D-026.** Opening the stage reframes the camera; `motion.duration.graph-shift` now times the reading view and the opening sequence's title |
| the camera's one move, the stage shift | `motion.duration.camera-settle-cap`, `motion.spring.camera.*` | a cap and a spring, not a duration and an easing (spec 07 §4.6) |
| the pacer's cost per event | a sum of duration tokens | not tokens of their own; `MIN_STEPS` in `src/lib/replay/pacer.ts`, and spec 11 §5.1 gives the compositions |

---

## How this is verified

| Claim | Check | Level |
|---|---|---|
| The pinned source matches the artifacts it came from | `pnpm design:source --check` against the recorded sha256 and versions | commit |
| The manifest lists exactly the canvas's boards, with their ids, names and sizes | the same check, reading `canvas.json` | commit |
| Every `expected-fail` region names an issue, and every waiver is complete and still matches | the same check | commit |
| The code's tokens equal the design source, delays included | `pnpm design:tokens --check` | commit |
| Each `enforced` region of a touched board matches its board | check 5.1, as separate tests, run by the author and re-run by the reviewer when a region flips (R19) | pull request |
| Each `expected-fail` region is still failing | one test marked as expected to fail; the run fails when it starts passing | pull request |
| The camera's `z` is 1, and no move is in flight, for every compared `node-*` region | check 5.1 reads the world layer's `transform` and waits for it to stop changing before comparing (section 5.1) | pull request |
| The camera itself ends where it should, settles and is smooth | spec 07 §4.6's four assertions, outside the collector by name (section 5.3 item 4) | pull request |
| Every compared region's fonts loaded | `document.fonts.check` in the extractor | pull request |
| Motion matches the tokens, including delays, and animates no forbidden property | check 5.3 over the collector of R21, scoped to the region | pull request |
| Reduced motion ends in the same state, with nothing collected above zero and nothing looping | check 5.3's second run | pull request |
| The stage spring is present, ends on D3's transform and settles inside its token cap | check 5.3 item 4 | pull request |
| No board state has a serious or critical accessibility issue | check 5.4, one axe run per state | pull request |
| Every board passes | checks 5.1, 5.3 and 5.4 over the whole manifest | milestone |
| The built pages match the boards pixel for pixel within tolerance | check 5.2, in CI on Linux, references rendered in the same job | milestone |
| Fixture states are never reached on a deployment | the checks run against a local production build with `NEXT_PUBLIC_E2E=1` (R6); spec 03's `pnpm check:routes` covers the 404 over an unflagged build | pull request |
| A session can compare one region against its board in under 2 minutes | the `design-check` skill, timed and recorded in the session log the first time it runs against a real page | once, at F-7 or G-4 |
| The whole of check 5.1 fits in 5 minutes | `pnpm test:design` timed, section 5.6 corrected, and only then may the suite enter CI | once, at G-4 |
