# 08 — Design to code

> Roadmap tasks: B-6 (pin the v18 design system and the 24 boards, fill the manifest), U-1 (the generated tokens), every task that builds a region (U-2, U-5 to U-13), each of which flips its regions to `enforced`, and #151 (the design suite, `pnpm test:design`, and the extractor, D-058).
> Decisions: **D-027** (the agent-v18 layout), **D-032** (named fixture states; the boards are the eight states at three widths), **D-022** as amended by D-025 and D-034 (the author runs the touched boards; the batch review re-runs them), **D-010** as amended by D-027 (inspectable choreography, no exception), **D-016** (`SAMPLE` tag), **D-023** (CI is the gate).
> Lessons carried from the graph build's rulings: comparing board and page by role, name and `data-part`, never text boxes (R20); reading animations with a collector installed before the action (R21); test-only routes are checked on a local build, never a deployment (R6).
> Assumes spec 00 (the scripts and the rules), spec 02 (the regions, the attributes tests may read), spec 03 (the state route and its presets), spec 07 (the tokens, the components and the choreography), spec 09 (the levels and their budgets), spec 10 (the pull request rules).

The design lives in two Claude artifacts: the v19 design system and the canvas of boards (both made by B-6 from `agent-v19.html`, v18 with its corrections). This spec says how they become files in the repository, how the tokens become code, how a board becomes a check, and what a session does when a check fails. It is deliberately light: twenty-four boards, no Docker browser, and no pixel gate on a local run.

---

## 1. Source of truth

1. **The design system** — <https://claude.ai/artifact/D83pnsedzWnELbRa2oMk2o>, "Agent Giorgi v19": the tokens of spec 07 §2 (a machine-readable `tokens.json`), the README, `motion.md` and the Geist font files. B-6 made it from v18's page values with spec 07 §7's corrections; it publishes no component CSS. The graph build's system (<https://claude.ai/artifact/37L9Qo3uyUnAAQpC4cVsSR>, "Agent Giorgi", version `1795879576-fe3b`) is kept as it was and is no longer the source.
2. **The canvas** — <https://claude.ai/artifact/6CdDbV5VMsicxyYJfSFMA1>, "Agent Giorgi v19 boards". It holds all **24 boards = 8 states × 1440, 820 and 390**, captured by B-6 from `agent-v19.html`'s `#state=` fixtures: 1440 × 900, 820 × 1180, and at 390 the whole phone scroll, except `boot@390`, which is the 390 × 844 viewport the overlay covers. The canvas installs the v19 design system (`designSystems[]` in `canvas.json`, a copy of its `tokens.json` under `ds/agent-giorgi-v19/`). The v18 canvas (<https://claude.ai/artifact/HGk4E4MDxxzfBq8j4jdfZr>, twelve boards) is kept as it was and is no longer the source.

`docs/design/concepts/agent-v19.html` is the prototype the boards were captured from (v18 with the corrections, listed in `docs/design/concepts/README.md`). It is a reference for behaviour the boards cannot show, never a board itself.

Where a board and a spec disagree, neither silently wins. The owner decides; until then the region carries a waiver (section 4.3) naming the disagreement, so the check passes and the question stays visible.

---

## 2. What is pinned into `design/`

```
design/
  source/
    source.json              both artifact URLs, the design system's version, pulled-at, sha256 of every file below
    design-system/
      tokens.json             unchanged
      README.md               the design system's notes
      components/…            the component CSS and previews the design system publishes
    canvas/
      canvas.json             the board index, unchanged
      *.html                  one file per board, unchanged, plus every runtime file a board loads
  manifest.ts                one entry per board (section 4)
  extract.ts                 the one extractor, run on a board and on a page (section 5.1)
  reference/                 CI-rendered board images, for the pixel check only (section 5.2)
```

**Pulling is a session step, not a script.** The artifacts are private claude.ai pages that only a Claude session can read, so no script can fetch them. The session:

1. Reads each artifact with the Artifact tool's `read` action, `paths` for the files it needs and `out_dir` set to `design/source/design-system/` or `design/source/canvas/`.
2. Runs `pnpm design:source --record`, which writes `source.json` from the files on disk and fetches nothing.

**A board must render offline from `design/source/canvas/`.** Each board loads `./support.js`, its width's stylesheet `assets/v19-<width>.css` by a relative path, and the two Geist fonts by absolute `/_blob/<id>` paths from an `@font-face` in its `<helmet>`; nothing else, and no Google Fonts. B-6 pinned every one of them, and `source.json` records how the paths map (`pathMap`):

- the artifacts keep their files under `project/`; pinning drops that prefix (`project/Main.dc.html` → `canvas/Main.dc.html`, `project/tokens.json` → `design-system/tokens.json`);
- `./support.js` is the canvas type's `artifact-type/dc-runtime.js` (React and the board runtime), which the canvas page serves to every board under that name; it is pinned as `canvas/support.js`;
- `/_blob/<id>` is an uploaded asset; it is pinned as `canvas/_blob/<id>`, with no extension, so a plain static server rooted at `design/source/canvas/` serves the board's absolute path unchanged (Chrome loads a font served as `application/octet-stream`).

So the board server is `python3 -m http.server --directory design/source/canvas` and nothing more (the `design-check` skill). A board that still needs the network is not pinned; it is a B-6 failure, not a skill problem.

**Version ids.** The graph build found that a design system artifact publishes no version a session can read. The Artifact tool's `read` reports the version it read, and the canvas names the design system's version in `canvas.json` (`designSystems[].version`), so `source.json` records both beside their URLs; the sha256 per file is still what detects drift.

**How the boards were captured** (B-6, for the next capture). The prototype runs in an iframe of the board's size inside headless Chrome, a state is opened by `#state=`, and after it settles the overlay, the top bar, the board and the live region are serialized as they are; the page's stylesheet is resolved for that viewport (media queries that match are unwrapped and the rest dropped, `vw` and `vh` become pixels, `html` and `body` become `.ag-root`) into one stylesheet per width. This is the v18 canvas's capture style, done from the stylesheet's text rather than the CSS object model, which had dropped the drawer's border. A phone board is re-laid at its full height before it is serialized, so no scrollbar takes width.

`pnpm design:source --check` fails when any file under `source/` no longer matches its recorded sha256, when a file has been added or removed, when `canvas.json` and the manifest disagree about the set of boards or any board's id or size, when an `expected-fail` region names no issue, or when a waiver is incomplete or names a region the board does not list. Whether a waiver still matches an element needs the board's DOM, so `pnpm test:design` checks that when it runs the board (section 4.3). It runs at the **commit level** (the pre-commit hook, spec 00 §1) and costs a few hashes and no browser.

Formatter and linter ignore `design/source/` and `design/reference/`, so the pinned copies stay byte for byte.

---

## 3. Tokens into code

`pnpm design:tokens` reads `design/source/design-system/tokens.json` through a Zod schema and writes two files **in full**, each with a "generated, do not edit" header, so `--check` compares the whole text:

- `src/app/tokens.css` — the custom properties of spec 07 §2, including the derived `--delay-after-*` group emitted as `var(--duration-<name>)`, `color-scheme: dark`, and one `.type-<style>` class per type style. The custom properties sit outside every layer, so they beat Tailwind's `theme` layer; the type classes sit in its `components` layer, so a utility on the same element still overrides them (`type-body text-xs` is 12px), as the component CSS below does. `globals.css` puts its reset and focus ring in the `base` layer for the same reason.
- `src/lib/motion/tokens.ts` — the frozen `tokens` object: durations and delays in milliseconds, easings as strings, the numeric values. The interaction checks read their expected values from here and nowhere else.

Neither generated file is formatted by `oxfmt`: the generator is their formatter and `design:tokens --check` is the single authority on their contents.

**The design system's component CSS**, if the pinned design system publishes one, is copied to `src/app/components.css` and imported into Tailwind's `components` layer, so a utility still overrides it. It is changed only where the application needs it, each change named in its header, and is not formatted, so `git diff --no-index` against the pinned original shows exactly those changes. `globals.css` holds the reset, the focus ring, the reduced-motion rule and the `@theme inline` block that maps Tailwind's namespaces onto the tokens. The generator and this arrangement are ported from `archive/batch-m1` (U-1).

Spec 07 §2.8 lists what the generator refuses. `pnpm design:tokens --check` regenerates into memory and fails on any difference; it runs at the commit level beside `design:source --check`. A session never hand-edits a generated file.

---

## 4. The board manifest

`design/manifest.ts`, typed, one entry per board of `canvas.json`. An unlisted or extra board fails `design:source --check`.

| Field | Meaning |
|---|---|
| `id` | `<state>@<width>`, for example `answer@1440` (spec 00 §5). The eight states of D-032 — `boot`, `idle`, `welcome`, `running`, `answer`, `trace`, `mcp`, `colophon` — at 1440, 820 and 390. This is what `--board <id>` takes |
| `board` | the board's file name under `design/source/canvas/` (`Main.dc.html` is `answer@1440`) |
| `name` | the board's title in the canvas (`Desktop · answer`), for the summary only — never typed at a prompt |
| `width`, `height` | from `canvas.json`, never typed by hand: 1440 × 900, 820 × 1180, and 390 × the phone board's whole scroll |
| `route` | `/?state=<state>` (section 4.1) |
| `viewport` | the board's `width` and `height`. A phone board is a whole scroll, so its viewport is that tall and the page lays out its full length, as the capture did |
| `owner` | the roadmap task that makes this board pass |
| `status` | `pending` (listed, nothing runs: the screen is not built, or every region still waits on an issue) or `active` (its regions run). A `pending` board enforces no region and an `active` one enforces at least one, which `design:source --check` asserts (D-043) |
| `reason` | why a board is `pending` |
| `regions` | the named areas (section 4.2) |
| `interactions` | the named interaction checks this board implies (spec 09 §7.2) |
| `waived` | typed waivers (section 4.3) |

### 4.1 Reaching a board's state

There are exactly **two** test-only routes, both present only when `NEXT_PUBLIC_E2E=1` (D-032, rule 19), and spec 03 owns them:

- `/?state=<name>&pause=<index|last>` — opens one of the eight design states (spec 03 §9.2). A state is a preset: a fixture, a pause index and the drawer's tab. `pause` overrides the preset's index, and `fixture=<name>` replaces the preset's fixture (the rule-24 fixtures reach the page this way). Under the route the pacer's costs are zero and tickets in flight at the pause are held, so a state renders the same every time.
- `/e2e/states` — every component state on one page, for the states no single board shows (a tool `error`, a `denied` card, a refused gate, a failed verdict).

Every board's route is `/?state=<state>`, at the board's viewport, with nothing clicked first. `boot` holds the overlay part-way (spec 03 §9.2); every other state opens with the boot not run.

**Interactions are not checked through a paused state**, because the route zeroes the pacer and holds tickets. An interaction check opens `/?state=idle` (or the state its row names), installs the collector, and then acts as a visitor does: a chip by `[data-chip-id]`, a tool card by `[data-tool]`, a tab by `[data-tab]`, a key. The fixture it plays is the chip's recorded run; the rule-24 fixtures are reached with `fixture=`.

**Where states may be checked (R6).** The route never exists on a production or preview deployment, so no check at any level reaches for it there. Every board check runs against a **local production build** with the flag — `pnpm test:e2e`'s build, or `next build && next start` with `NEXT_PUBLIC_E2E=1` — or CI's equivalent. A preview deployment is for the owner to look at.

### 4.2 Regions

A region is one named area of v18 with two selectors and a status.

| Field | Meaning |
|---|---|
| `region` | the fixed name from the table below |
| `boardSelector` | how to find it on the board. The boards are captured v18 markup and carry no `data-region`, so this is v18's own id, element or `aria-label` |
| `pageSelector` | `[data-region="<name>"]` on the page. A CSS class is never a selector on either side |
| `status` | `enforced` (its checks must pass) or `expected-fail` with `issue` |
| `issue` | required when `status` is `expected-fail` |
| `axeExpectedFail` | on an `enforced` region only: the issue its axe run waits for (section 5.4). Check 5.1 stays enforced; only that region's axe test is expected to fail (D-059) |
| `hidden` | page elements inside the region that are visually hidden and that no board draws, each a selector with its reason (the live region, for example) |
| `textFromRun` | elements whose text the run writes, each a selector with its reason: compared by style, not by characters (section 5.1) |

`design/manifest.ts` keeps `hidden` and `textFromRun` per region name (`HIDDEN`, `TEXT_FROM_RUN`) and gives them to every board's region of that name; a selector that matches nothing on a board costs nothing. `BOARD_IDS` maps v19's ids to the page's attributes for matching (section 5.1). D-058.

| Region | On the board | What it is (spec 07) |
|---|---|---|
| `top-bar` | `header` | §3.1, with the version tag and the REPLAY badge |
| `context` | `[aria-label="What the agent always knows"]` | §3.2, the seven cards |
| `ask` | `[aria-label="Ask"]` | §3.3, the input and chips |
| `gate` | `#guard` | §3.4 |
| `agent` | `#agent` | §3.5, the loop and step counter |
| `timeline` | `#run` | §3.6 |
| `tools` | `[aria-label="Tools: the portfolio"]` | §3.7, the six cards |
| `drawer` | `#drawer` | §3.9 to §3.11, whichever tab the state selects |
| `boot` | `#boot` | §3.12; only on the `boot` boards |

The `board` region (spec 02 §2) is the grid itself; it is compared only for the boxes of the regions inside it, never as one region. The wires and tickets are `aria-hidden` and skipped by the extractor (section 5.1); a ticket frozen on the `running` boards is checked by the interaction check, not by this one. `/e2e/states` puts each component state in its own `data-region` (spec 03 §9.3); the manifest's entry for that page lists them.

**Expected fail is a state in data, not in issue state.** B-6 lists every region of every board as `expected-fail` with the number of the issue that will build it. An `expected-fail` region runs as **one** test that performs all its checks and is marked as expected to fail: the run stays green while any check differs, and fails as soon as every check passes, so the pull request that built the region must flip it to `enforced` in the same pull request. One test rather than four, because one check of an unbuilt region often passes already (axe passes on an empty region). An `enforced` region gets its checks as separate tests, so a failure names which broke. A test cannot read GitHub, so the status lives in the manifest and nowhere else.

### 4.3 Waivers

A waiver is typed and complete or it is not a waiver:

```ts
{ region: 'drawer', element: 'tab "Answer"', property: 'letterSpacing',
  reason: 'the board draws mono-badge at 0.08em; the pinned token is 0.06em',
  approvedBy: 'owner', approvedOn: '2026-12-02', issue: 142 }
```

`reason`, `approvedBy` and `approvedOn` are required; `issue` is required when the waiver is meant to end. `element` and `property` say it in words; **`match` says it to the suite** (D-058): a CSS selector tried against each drawn element of the region on the board and on the page, the compared properties it suppresses (`design/extract.ts`'s `COMPARED_PROPERTIES`, or a group of `PROPERTY_GROUPS` such as `padding` or `box`, or `color-contrast` for an `incomplete` axe result, section 5.4), and, for a waiver listed on boards of several widths that holds at only some, `widths`:

```ts
match: { selector: '[data-part="version"]', properties: ['text'] }
```

`design:source --check` fails on a waiver missing any of the required fields or naming a region the board does not list. `pnpm test:design` fails on a waiver without `match`, and on a **stale** one, whose selector matches no drawn element of its region on that board — a waiver that has quietly stopped applying is noise; and on an **unused** one, which matches elements on that board but absorbs no difference there (D-059). A waiver that holds only at some widths says so with `widths`, so that it is checked only where it applies. A waiver suppresses the properties it names on the elements it matches. It never suppresses a whole region (that is `expected-fail` with an issue), and it cannot absorb a role mismatch, which is a board that does not follow the anatomy and is a design fix, except where a decision or a spec settles the page's role: the version tag is not a link while no release exists (D-048), and the colophon's source row is the repository link (spec 03 §5.5, D-058). The roles the page adds where a board draws plain text are not mismatches at all: the column heads and the timeline's title are headings with the board's text (D-041), the timeline's lanes a figure and its bars images (D-044), and the trace view's buttons a group (spec 03 §7). `ROLES_THE_PAGE_ADDS` in the manifest lists them, each scoped like a waiver (D-059): a region, a page-side `selector`, the `role`, its reason, and, where the element is drawn on only some boards, `states` and `widths`. Only an element the entry's selector matches may carry its role; the same role anywhere else is a mismatch. On each board where an entry holds, the suite fails it when it matches no drawn page element (stale) or excuses no pair (unused).

---

## 5. The four checks

### 5.1 Layout and style — the main check

One extractor, `design/extract.ts`, run on the board and on the page. For every element it collects it returns the role, the accessible name, the `data-part` where there is one, the box relative to the region's origin, and the computed font family, size, weight, line height, letter spacing, colour, painted text fill (`-webkit-text-fill-color`: behind the open drawer a word recedes by its fill, its colour unchanged, D-062), background colour, border widths and colours, radius, padding, gap, opacity and transform.

**Opacity and filters are effective, not own (D-043).** An element's `opacity` is compared as its own times every ancestor's up to the document, and its `filter` as the list of every non-`none` filter on it and its ancestors, on both sides. A board can dim a whole column on a wrapper outside the region (until D-062 the open drawer set 0.5 on the columns of the welcome, answer, trace and MCP boards at 1440 and 820; it now leaves them opaque and recedes their colours, which the comparison of colours sees), and a comparison of the region's own subtree would pass while the two differ on screen. The same holds for a by-hand check (the design-check skill).

**What it collects, and what it skips.** It collects every element the region draws: one whose visible box, after the viewport and every clip on the way to the document (an ancestor's `overflow`, the `clip` of the element or an absolutely positioned ancestor, and the bounding box of either's `clip-path` basic shape; D-059), is at least 2 px each way, whose `visibility` is `visible` and whose effective opacity is above 0. It skips the subtree of an element that is `display: none` or `inert`, and scripts, styles and line breaks; an element that is not drawn is not compared but its children are still walked. **`aria-hidden` decoration inside a region is collected** with no role (the gate's posts, a skeleton, the event ticks, the axis): the boards draw it without the attribute, and it is drawn (D-058). The wires and tickets are outside every region. A page element in the accessible tree but not drawn (clipped under 2 px or at opacity 0) that no board draws must be listed in the region's `hidden` with its reason, or the check fails and names it.

**Matching (R20).** By region first, then by role and accessible name, and by `data-part` where a role takes no name, using spec 02 §2's names (`run-state`, `replay-badge`, `version`, `card-line`, `gate-verdict`, `round`, `think`, `meter`, `run-meta`, `drawer-status`), and by `data-context`, `data-tool`, `data-step` and `data-check` for the cards, steps and checks. The boards are v18's markup, which has none of these, so on the board side they are matched by v18's id where it has one (`#state`, `#ver`, `#cx-profile`, `#guard-t`, `#round`, `#think`, `#meter`, `#run-meta`, `#dstat`, `#t-skills`, `#st-plan`) and by position inside a matched parent where it has not; the manifest's `BOARD_IDS` maps each v19 id to the page attribute it stands for. A key pairs only where it is unique on both sides of the region. Inside a matched parent the children pair in this order (D-058): text that is not the run's and occurs once among the siblings on each side, whatever its tag; then by the longest common subsequence of tag and first class (a pinned `type-*` class is not read, since the boards lack them), then of tag where the classes allow it; then what is left in order where both sides hold as many. Two siblings whose classes are both set and differ never pair. An element with neither a name, a `data-part` nor a mapping that none of these pairs is reported as unmatched; it is never paired by position across the whole region.

Then:

- every board element must be found in the page;
- every page element inside a compared region must be found in the board, or be listed in `hidden` or in a waiver with its reason;
- the result reports **unmatched counts per side** (`board-side 4 unmatched, page-side 0`), so a board drawn with different markup reads as a board problem and not as a style difference. The suite prints them for every compared region, passing or not, in the run's output (D-059).

**Boxes (R20).** Containers and controls at ±1 px in size and position. **Text is not compared by box**: its width and height follow font shaping and platform rounding, so for text the check compares the computed font properties and the colour, and the box only in an axis the layout fixes (a full-width line's `x` and `width`, never its `height`).

**Fonts.** Every font a compared region uses is self-hosted through `next/font`, and the extractor asserts, for each text element on both sides, that the face it is drawn in loaded: a declared face of its first family covers the weight and style in use and is loaded, and `document.fonts.check` with that style, weight and family is true (Chrome's check alone is true for a family with no face at all; D-059). A region whose font did not load fails rather than comparing fallback metrics.

**Normalisation.** `letter-spacing: normal` and `line-height: normal` are resolved against the computed font; `gap: normal` becomes `0px`; lengths are rounded to 0.5 px; `font-family` is compared as the first available family, not the stack; a colour written with `color-mix()` is compared as the colour it computes to.

**Colour.** Compared in OKLab at a distance of at most 0.004, about one 8-bit step. **Alpha is compared exactly**, as parsed, with no rounding (D-059). The colour of a border side whose width is 0 is not compared.

**Run-dependent text.** A value that comes from an event or the content (a duration, a count, a summary, an item's title) is compared by its style, not its characters, because the boards were captured from v18's sample run and the fixtures are spec 03's. The manifest marks those elements with the region's `textFromRun` selectors; everything else, labels included, is compared character for character. Such text sets no width either, unless it clips with an ellipsis, as a timeline bar does, where the layout sets the box (D-058).

**Both sides are read still.** Before extracting, the suite waits for the fonts and holds every running animation: an infinite one (a blink, a pulse, a scan) at its start, a finite one at its end. A board captured mid-blink and a page mid-pulse are then read at the same instant (D-058). The fonts' names differ between the boards and `next/font`'s Geist package (`Geist` and `GeistSans`, `Geist Mono` and `GeistMono`), and are compared as the same family.

This check reads no pixels, so it runs locally and in CI, and it is the check a session works from. It does depend on how the platform lays out glyphs: a box that holds text is as wide as its glyphs' advances, and Chromium on Linux hints them to whole pixels by default (11 px Geist Mono is 7 px a character on the runner, from the CI log, and 6.6 px on macOS). The suite therefore runs Chromium with `--font-render-hinting=none`, on both sides of every comparison, so Linux lays text out as macOS does, where the boards were drawn and every run before CI was made (#207; section 5.5 and spec 10 §4 say where it runs). The flag loosens no tolerance. The layout difference hinting first exposed, #213, is fixed in the page: the gate's check row now fits its chips at 820 with hinting on as well as off (D-072), and `tests/e2e/gate-row.spec.ts`, which runs without the flag, measures it on the runner. The boards still overflow that row by 1.6 px unhinted and 16 px hinted, so the flag is still what makes the runner compare what the boards were drawn with.

### 5.2 Pixel comparison — milestone level only

Only at the milestone level, only in CI, only on Linux, and the references are rendered in the same CI job that compares them. Nothing is committed from a developer machine and there is no Docker browser anywhere.

The job renders each board at its size with reduced motion and no network, writes `design/reference/<id>/<region>.png`, screenshots the same region of the page, and compares them with a colour-distance threshold of 0.1, anti-aliased pixels not counted, and at most 0.1 % of a region's pixels different. Elements marked `textFromRun` are masked on both sides. It is never a local gate: a session that wants to look at pixels takes a screenshot and reads it (the `design-check` skill), which is a judgement, not a test.

### 5.3 Interaction and motion

For each interaction a board names (spec 09 §7.2), started as section 4.1 says, using the collector of R21:

1. **A collector is installed in the page before the action.** It listens for `transitionrun` and `animationstart` on `document` and also reads `getAnimations()` on each frame, recording for each animation its target's `data-*` attributes, its property or animation name, its `getComputedTiming()` and its `getKeyframes()`. Reading `getAnimations()` once after the action is a race at both ends. The tickets are Web Animations API objects, so they appear in the same collector.
2. **The action is performed**, then the assertions run over everything collected:
   - the collection is **non-empty** where spec 07 §4 says something animates — "nothing animated" can never pass as "nothing forbidden animated";
   - each animation's `duration`, `delay` and `easing` equal the tokens spec 07 §4 gives that step, the delay computed from the table's order and, for a stagger, the index (spec 07 §2.7);
   - no keyframe touches anything outside `transform`, `opacity`, `offset-distance`, `stroke-dashoffset`, the colour properties and the registered `--behind` (spec 07 §1 rule 2, D-062) — in particular `width`, `height`, `top`, `left`, `filter`, `backdrop-filter`, `box-shadow` or `clip-path` — and no transition declares `all`;
   - **the collection is scoped** to the region under test, plus the wire layer when the row names a ticket, so a font swap or a heartbeat elsewhere does not fail it;
   - an animation inside the scope with no row in spec 07 §4 is a failure.
3. **Reduced motion.** The same interaction under `prefers-reduced-motion: reduce`: nothing collected has a duration above zero, **nothing collected has infinite iterations**, no ticket exists, and every region's `data-s` and the run's final values match the first run.
4. **There is no exemption.** The graph build exempted a spring and a camera; v18 has neither, and every animation is read the same way.
5. **The behaviour.** Focus, `aria-selected`, `aria-expanded` and the end state where they apply; the end state must match the board that draws it. A smooth `scrollIntoView` on a phone is not an `Animation` and is **unchecked** (spec 07 §4.3).

### 5.4 Accessibility

**One axe run per board state**, scoped with an `include` list to that state's compared regions. No serious or critical violation, and **no `incomplete` `color-contrast` result** (D-063). axe marks a word `incomplete` when it cannot work out the ground behind it; that is neither a pass nor a violation, so a run that counted violations alone passed text it never measured (#181). Such a node fails the run, named with axe's `messageKey`, unless:

- an opaque element of **another region** lies over every sampled point of its text (the centre and four inset corners of each line box): topmost there, fully opaque up to the document, with an opaque background whose box holds the point on its way up to its region; a background whose alpha the suite cannot read fails the run (review of batch b-14, finding 5). This is the open drawer over the columns at 1440, which nobody sees; or
- a waiver of its region names `color-contrast` among `match.properties`, its selector matches the node and its `match.messageKeys` hold the node's `messageKey` (section 4.3). Such a waiver absorbs `incomplete` nodes only, never a violation, and only for the reasons it names; it fails the run on a board where it absorbs none (D-059), and so does one that names no `messageKey` (review of batch b-14, finding 4).

**What axe is not shown.** Before axe runs, the suite takes the decoration drawn over the regions' text out of axe's view with a stylesheet added to its own copy of the page after it settles (`AXE_OUT_OF_VIEW` in `tests/design/board.ts`): the wire layer and the tickets' layer, which lie over the three columns at 1440 and 820 and left every word there `incomplete` (imgNode, bgOverlap); an active tool card's scan line (pseudoContent); and the timeline's grid and now lines, 1 px over the tracks' labels. Each is `aria-hidden` with no text inside a region, or a pseudo-element with no content, and the run fails if an entry ever matches anything else. The page's markup, styles and z-order do not change for the test. **What axe still cannot measure** is waived by name, each waiver naming the `messageKey`s it absorbs and no other (`match.messageKeys`; a contrast waiver without them fails the run; review of batch b-14, finding 4): the drawer toggle's `▴` (nonBmp; an icon, 6.05:1) at 1440 and 820, and at 1440, on the welcome and answer boards, the open pane's text whose line boxes lie over different parts of the board under the drawer (elmPartiallyObscuring; 5.61:1 and better). Each axe run prints what it measured, passing or not: `answer@1440 · axe  color-contrast over top-bar, timeline, drawer: 51 passed, 0 failed, 23 incomplete (19 covered by another region, 4 waived, 0 failing)` (the run of 2026-12-04).

Contrast is therefore measured at every width, and it is where `color-text-faint`'s floor (spec 07 §1 rule 9) is checked; `tests/e2e/contrast.spec.ts` still composites the quiet cards' words itself, at all three widths (D-060).

A built region whose axe failure waits for an issue stays `enforced` and carries `axeExpectedFail` with that issue: its check 5.1 runs and must pass like any enforced region's, the board's axe run leaves it out, and one test of its own, marked expected to fail, runs axe over that region alone. Only axe can be the expected failure, so a layout or style difference in such a region still fails the run (D-059, amending D-058 item 9, whose one expected-to-fail test absorbed any failure). `expected-fail` stays for a region not built yet (section 4.2).

The first run found two axe failures, filed as #176 (colour contrast of the dimmed cards at 390) and #177 (the timeline's lanes scroll at 820 and 390 and cannot take focus); their regions carried `axeExpectedFail` (D-059). Both are fixed: #176 in the design (D-060), where a quiet card keeps its words at `color-text-faint`; #177 by D-061, where the lanes take focus where they scroll. Once axe measured the columns at 1440 and 820 (#181), it found the board behind the open drawer under 4.5:1 on the welcome, answer, trace, MCP and Colophon boards at both widths, every word dimmed by `opacity-behind-drawer` (#180). Those regions (the context, ask, gate, agent and tools, and the timeline where it shows above the drawer) carried `axeExpectedFail: 180`, each failing on colour contrast alone, until #180 made the columns recede by their frames and keep their words at `text-faint` or above (D-062). They are enforced with no wait, and every one passes axe; nothing on any board waits for an issue now.

### 5.5 Where each check runs

| Check | Commit level | Pull request level | Milestone level |
|---|---|---|---|
| `design:source --check`, `design:tokens --check` | yes | yes | yes |
| 5.1 layout and style | — | the touched boards by the author; every active board in CI | all 24 |
| 5.3 interaction and motion | — | the touched boards' interactions | every interaction |
| 5.4 axe | — | the touched boards' states by the author; every active board's state in CI | every state |
| 5.2 pixels | no | no | yes, in CI on Linux |

**At the pull request level the author runs `pnpm test:design --board <id>` for every board whose regions the pull request builds or touches, and reports the result under "How it was verified".** The author's report is not evidence, so the batch review re-runs those boards whenever a pull request in the batch moved a region to `enforced` (D-022 as amended by D-025 and D-034). CI's `browser` job also runs every active board on each push, against the flagged build its browser smoke makes, with Chromium's font hinting off so the runner lays text out as macOS does (#207, #213; spec 10 §4 owns the wiring and spec 09 §1 the measured time). It is not a substitute for the author's report: it says the boards pass, not which ones the pull request meant to change.

### 5.6 Budgets

| Thing | Budget | Where the time goes |
|---|---|---|
| One region, from a session, against its board | **under 2 minutes** | the local build already serving: serve the canvas, open the board and the page, extract both, read the difference |
| 5.1 over the boards one pull request touches | about 3 s of page work per board state | typically one to three boards |
| 5.1 over all 24 boards | **under 5 minutes**, milestone level | 24 states at about 3 s, about 75 s; one axe run per state at 0.5 to 3 s, up to 72 s more |
| 5.3 over every interaction | inside the same 5 minutes | about a dozen interactions, each run twice (moving and reduced), about 4 s each |
| 5.1 and 5.4 over every active board, CI's `browser` job on each push | **under 2 minutes** (spec 09 §1) | 219 tests against the flagged build `test:e2e` left, so no build; measured 69 s and 84 s on the runner (the step's wall time, runs 47487865293 and 47488586516, 2026-12-05) |
| 5.2 over every board | no budget on a session's time | runs unattended in CI |

**Measured by #151** on the owner's Apple Silicon Mac, against a flagged local production build already serving and the canvas served by the suite, one worker, Chromium (D-058):

| Run | Tests | Wall time of `pnpm test:design` |
|---|---|---|
| one board, `--board answer@1440` (8 regions, axe, waivers) | 10 | 3.8 s |
| one region of every board, `--region drawer` (21 boards) | 63 | 48.9 s |
| all 24 boards (5.1, 5.4 and the waivers) | 219 | 72.5 s |
| all 24 boards, after the review of batch b-12 (D-059: twelve axe tests of their own) | 231 | 72.9 s |
| all 24 boards, after #181 (D-063: contrast measured at 1440 and 820; 56 axe tests of their own, expected to fail on #180), with `--build` over a cached build | 275 | 125.7 s |
| all 24 boards, after #180 (D-062: nothing waits; the columns behind the drawer in each board's one axe run), with `--build` | 219 | 58.6 s |

A board costs about 1.2 s to open and extract both sides and about 1.3 s for its axe run; `--region` saves little, because both pages are opened and settled whatever is compared. The whole of 5.1 and 5.4 is well inside the 5 minutes. 5.3 has no interaction to run yet and 5.2 is not built, so their rows are still the allocation. U-2's by-hand figure was about 2.5 s per board. After #181 the 80 axe tests take 97.7 s of the 125.7 s, about 1.2 s each: each region that waits on #180 opens and settles the page for its own axe run, so the run shrinks back by about a minute once #180 lands and those marks go. It did: after #180 the 24 boards run 219 tests in 58.6 s, the build included.

### 5.7 Bounds

Every browser step of the suite has a bound of its own, so a page or a context that stalls fails its test with the step named (#195, `tests/design/bound.ts`). One context's three bounds add up to 55 s, inside the 60 s test timeout. A test that opens a second context (a region test with its axe run, the waiver test when its axe runs are not made yet) cuts each step to the time left in the test, less 1 s (`MARGIN_MS`), so a bounded step is due before Playwright's own timeout and fails the test first; a step cut that way says "the time left in the test". Each test reads its deadline from `test.info().timeout` as its body starts, and a board's shared extraction or axe run keeps the deadline of the test that started it, the earliest of the tests that read it.

| Step | Bound | Named in the failure as |
|---|---|---|
| opening a context | 5 s (`OPEN_MS`) | `<label>: browser.newContext`, where `<label>` is the page work's name in the next row |
| the page work of one side or one axe run: open, settle, extract or analyze, describe | 40 s (`PAGE_WORK_MS`) | `<board> · axe over <regions>`, `<board> · extract the board`, `<board> · extract the page` |
| closing the context | 10 s (`CLOSE_MS`) | `<label>: context.close` |
| the whole run | 10 minutes (`globalTimeout`, twice section 5.6's budget), kept by the runner apart from the worker | Playwright's global timeout |

The context is closed whether or not its work settled, and a context that opens after its bound fired is closed as soon as it opens, its close's failure ignored; when the work and the close both fail, the work's failure is reported. A close that never settles leaves the context open, and Playwright replaces the worker and its browser after the failure. A bound whose timer fires more than 2 s past its delay says so and how late: the process did not run meanwhile. It does not replace Playwright's "Test timeout … exceeded" line, which still comes first after a sleep; the `fired … late` note appears below it (the review of batch b-18 simulated a sleep). On macOS the monotonic clock runs on while the machine sleeps, so a sleep in the middle of a test ends, on wake, in a timeout that reads like minutes of hanging. That is what #195 was: `idle@1440 › axe` reported 8.1 minutes because the Mac slept for 487 s at 23:19:06 and woke at 23:27:13 (`pmset -g log`), not because a step hung. A run is only evidence while the machine stays awake.

---

## 6. What a session does when a check fails

A failure names the element and the property, on one line, board value first:

```
answer@1440 · drawer  tab "Answer"  height 30 → 32
running@1440 · tools  button "get_roles"  borderColor oklab(…) → oklab(…)  distance 0.021
running@390 · context  p [data-part="detail"]  fontSize 11px → 12px
answer@820 · agent  board-side 4 unmatched, page-side 0
```

That list is the work. The order is fixed:

1. **Read the whole list before changing anything.** One wrong token moves fifty elements. Fix the cause, not the first line.
2. **If a token is wrong,** the design system is wrong, not the code: go to section 7. Never edit a generated file.
3. **If the board is wrong,** say so in the pull request as an open question for the owner and add a waiver naming the disagreement. Do not change the code to match a board the owner has not confirmed.
4. **If the page is wrong,** fix the page and run the one region again (the skill, under two minutes), not the whole set.
5. **If the failure is an unmatched count on the board side,** the board's markup does not match the page's anatomy: a design fix or a manifest mapping, never a waiver.
6. **If a region cannot pass in this pull request,** mark it `expected-fail` with the issue that will fix it, and say in the pull request which regions were flipped and why.
7. **Never widen a tolerance** to make a check pass. Tolerances change only by a decision entry.

---

## 7. How a design change is made

Design first, always.

1. **Owner:** edits the design system or the canvas and says it is approved. A canvas change that needs a new token goes through the design system first.
2. **Session, pull:** the Artifact tool's `read` into `design/source/…`, then `pnpm design:source`. `git diff --stat design/source` lists what changed.
3. **Regenerate:** `pnpm design:tokens`. If a token moved, the whole product moved.
4. **Manifest:** add or remove entries for boards added or removed, with their owner and status.
5. **Run the checks:** 5.1, 5.3 and 5.4 for the boards the diff touches.
6. **Issues:** one per region the change broke. A board owned by a task that has not started needs none: that task's done-when covers it.
7. **Mark what now fails** as `expected-fail` with the issue from step 6, so the run is green and the state is honest.
8. **Commit steps 2 to 4 and 7 as one design pull request**, so the source, the tokens and the manifest never diverge. The code follows in the issues' own pull requests, each flipping its regions back to `enforced`.

**When the pin leads its artifacts.** A change made in the repository's pinned source and re-pinned with `pnpm design:source --record`, instead of pulled in step 2, leaves the two claude.ai artifacts behind the pin. It is recorded in the decision that makes it and in an owner issue to publish the same change back (`needs-owner`, Kind Owner, Area Design). Until that issue closes, step 2 must not pull over the pin, because a pull would undo the change. Batch b-13 is the one case so far: D-060's quiet cards, the review's quiet transitions and empty lanes, and D-061's focus rule in the prototype, all in #184.

---

## 8. Commands

The scripts are spec 00 §2's; this spec adds none.

| Command | What it does |
|---|---|
| `pnpm design:source` (`--record` is the default) | write `design/source/source.json` from the files on disk |
| `pnpm design:source --check` | fail on drift, on a board set that disagrees with the manifest, on an `expected-fail` region with no issue, or on an incomplete waiver or one naming a region the board lacks |
| `pnpm design:tokens` | generate `src/app/tokens.css` and `src/lib/motion/tokens.ts` |
| `pnpm design:tokens --check` | fail when either generated file drifts |
| `pnpm design:tokens --root <dir>` | the same, under another tree (the generator's tests use it); an unknown argument, or `--root` without a directory, exits 2 |
| `pnpm test:design [--board <id>] [--region <name>]` | checks 5.1, 5.4 and the waivers (4.3) against a flagged local production build, in `tests/design/` (its own Playwright configuration). `--board` takes `<state>@<width>` (`answer@1440`), or several separated by commas. With no narrowing, every active board. 5.3 is not built: no board names an interaction yet |
| `pnpm test:design --port <n> --boards-port <n>` | the app's port (default 3210; a server already answering there is used, so it must be a flagged build: the suite asks `/e2e/states` first and stops otherwise) and the canvas's (default 4173, served by `tests/design/serve-boards.mjs`) |
| `pnpm test:design --build` | builds first with `NEXT_PUBLIC_E2E=1`, as `test:e2e` does |
| `pnpm test:design --pixels` | check 5.2; not built (#151), so it refuses and exits 2 |

A session comparing one region by hand uses the `design-check` skill, not these commands.

---

## How this is verified

| Claim | Check | Level |
|---|---|---|
| The pinned source matches the artifacts it came from | `pnpm design:source --check` against the recorded sha256 | commit |
| The manifest lists exactly the canvas's 24 boards, with their ids and sizes | the same check, reading `canvas.json` | commit |
| Every `expected-fail` region names an issue, every waiver is complete and names a listed region | the same check | commit |
| Every waiver still matches an element of its board, and the suite can read it (`match`) | `pnpm test:design`, when it runs the board; `tests/unit/design-extract.test.ts` for every waiver's `match` | pull request |
| The code's tokens equal the design source, delays included | `pnpm design:tokens --check` | commit |
| Each `enforced` region of a touched board matches its board | check 5.1, separate tests, run by the author and re-run at the batch review when a region flips | PR, batch |
| Each `expected-fail` region is still failing | one test marked expected to fail; the run fails when it starts passing | PR |
| Each axe failure an enforced region waits for (`axeExpectedFail`) is still failing, and nothing else of that region fails | its check 5.1 as a separate test that must pass, and one axe test over the region marked expected to fail; `tests/unit/design-extract.test.ts` for the plan (`planBoard`) | PR |
| Every compared region's fonts loaded | `document.fonts.check` in the extractor | PR |
| Motion matches the tokens, delays and staggers included, and animates no forbidden property | check 5.3 | PR |
| Reduced motion ends in the same state with nothing animating | check 5.3's second run | PR |
| No board state has a serious or critical accessibility issue | check 5.4 | PR |
| No compared word goes unmeasured by axe's contrast rule, unless another region covers it or a waiver names it | check 5.4's `incomplete` rule; `tests/unit/design-extract.test.ts` for `axeFindings` and the contrast waivers' use (D-063) | PR |
| A stalled context open, page, axe run or context close fails its test within its own bound, named, before the test's timeout even when the test opens two contexts, and a run that slept says so | `tests/unit/design-bound.test.ts` (`within`, `inContext`, `capped`, with never-settling promises, a deadline and a clock that jumps; the three bounds' sum below 60 s); section 5.7's bounds in `tests/design/` | PR |
| Every board passes | 5.1, 5.3 and 5.4 over the whole manifest | milestone |
| The built pages match the boards within the pixel tolerance | check 5.2, in CI on Linux | milestone |
| States are never reached on a deployment | checks run on a local build with `NEXT_PUBLIC_E2E=1`; `pnpm check:routes` proves an unflagged build has no state route (rule 19) | PR |
| Every board renders offline from `design/` | B-6 opens each pinned board with the network off and says so in its pull request | once, at B-6 |
| One region compares in under 2 minutes; all of 5.1 in under 5 | timed the first time each runs against a real page, recorded in the session log, and section 5.6 corrected | once, at #151 (done) |
