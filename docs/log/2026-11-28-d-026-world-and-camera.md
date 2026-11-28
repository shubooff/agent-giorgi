### 2026-11-28 — D-026 World, camera and depth: specs, tokens and roadmap

## What was done

Design version 2 folded into the specifications, the design system and the roadmap. No application
behaviour was built: this is the documents and the tokens the interface sessions build from.

- **`docs/specs/11-world-and-camera.md`** (new). The world — twenty-eight nodes with their absolute
  centres and sizes in a 2600 × 1600 box, twenty-nine edges with their path rules, seven zones, and
  the content bounding box 386,158 – 2300,1308 — and how the ten memory item chips and the four
  evaluator check nodes are *derived* from the content registry and the evaluator's own check list
  rather than configured. Then the camera (state, FRAME / TRACK / OFF, the framing rule, which nodes
  each event touches, the spring, manual input, RECENTER, the minimap, reduced motion, mobile, the
  176 px dock band), the pacer, the explorable graph and inspector, the three new blocks, the
  opening sequence, the command palette and the reading view — each with what to build, its edge
  cases, and a "How this is verified" naming concrete tests.
- **`docs/DECISIONS.md`**: D-026, with the owner's two quotations, the index row, and the three
  entries it amends (D-010, D-012, D-020). Known limits: build time against the two-day target,
  motion sickness and the four guards against it, a DOM three times the size, and two exceptions to
  D-010 where there was one.
- **Amended** specs 02 (the shell with `overflow: clip`, the attribute list, the world in place of
  the radial layout, the reducer's new state and its `block`, `tool-result`, `eval-result` and
  `run-finish` rows, the world layer in place of `--graph-scale`, the palette in place of
  `⌘K`-focuses-the-dock), 03 (the pacer between every source and the reducer, inspect mode, the
  seven blocks and the waterfall, the reading view), 04 (one paragraph: the live adapter feeds the
  pacer), 07 (sixteen new size and duration tokens, the camera's values, twelve new component
  sections, the choreography rows and §4.6 making the camera the second named exception), 08 (the
  camera's scale in place of `--graph-scale`, nineteen new node regions and seven surfaces, the two
  named animation exemptions, the role the anatomy contract gains) and 09 (rule 9's and D3's rows,
  N1 to N3, the `block`, `tool-result` and `eval-result` transition rows, `event-focus`, and a new
  interactive **check 4 — the camera**, which renumbered "Feel" to check 5).
- **`docs/ARCHITECTURE.md`** section 5 and the decision list.
- **Design system**: fifteen size tokens, `duration-camera`, and five camera values added to
  `tokens.json` in its existing shape; the v2 component rules appended to `components/bundle.css`
  and, byte for byte, to `src/app/components.css`; eleven new component folders with a
  `preview.html` and a `README.md` (ItemChip, CheckNode, WorldNodes, ZoneLabel, Minimap,
  CommandPalette, Inspector, ReadingView, SequenceBlock, CodeCompareBlock, WaterfallBlock); the
  agent rail and the tool IN/OUT strip documented in AgentNode's and ToolNode's own READMEs; a
  "world, camera and depth" section in the design system's README. `source.json` re-recorded: 23
  pinned files became 45.
- **`/e2e/states`** extended with eight sections: the agent rail by phase, the item chip, the tool
  IN/OUT strip, the check node, the output / registry / protocol nodes, the zone bracket, the
  minimap and view control, the palette, and the three new blocks.
- **`docs/ROADMAP.md`**: G-2, G-4, G-5, G-6, G-8 and R-3 rewritten where version 1 made them wrong;
  G-11 camera and minimap, G-12 explorable graph and inspector, G-13 opening sequence, G-14 command
  palette, R-7 the three new blocks and R-8 the reading view added, each with `Kind`, `Area`,
  `Spec: 11`, `After` and a "Done when".
- **`docs/STATUS.md`**: "Now" says the design is version 2 and names the open batch's tasks.

## How it was verified

- `corepack pnpm lint`, `format:check`, `typecheck` and `test` — **unit test**, each run
  individually because the composed `check` script shells out to the Homebrew pnpm 11 and is
  refused by the version gate on this machine. 169 tests in 6 files pass; lint and format are clean
  after two fixes the linter found (below).
- `corepack pnpm build` — **browser test** (build only): compiles, `/` and `/e2e/states` both
  prerender static.
- `corepack pnpm test:e2e` — **browser test**, Chromium at 1440 × 900 against a local production
  build with `NEXT_PUBLIC_E2E=1`: 3 tests pass, including `/e2e/states` rendering a node of each
  kind at its token size and having no horizontal overflow, which is what the eight new sections
  could have broken.
- `corepack pnpm design:tokens --check` and `design:source --check` — **unit test**: the generated
  `src/app/tokens.css` and `src/lib/motion/tokens.ts` match `tokens.json`, and all 45 pinned design
  files match their recorded sha256.
- `corepack pnpm check:rules` — **unit test**: rules 7, 9, 10, 11, 16 and 22 pass. Rule 7 is why
  every alpha tint in the appended CSS is a `color-mix()` of its own token rather than the
  prototype's `rgb(… / .4)`.
- `corepack pnpm check:secrets` — **unit test**: gitleaks 8.30.1 over the full history, 37 commits,
  no leaks.
- `python3 tools/sync_roadmap_issues.py --dry` — **unit test**: parses 54 tasks in 7 milestones and
  would create 6 issues (G-11 to G-14, R-7, R-8) and update 6 bodies (G-2, G-4, G-5, G-6, G-8,
  R-3), with no project value changes.
- **The world's numbers**: read from the interactive prototype's own source
  (`layout()` in `partC.js`), not from a report — every centre, size, span, zone box and edge rule
  checked one by one, and the content bounding box recomputed from them. Two things in the source
  contradicted the brief and were not copied: `role="group"` on the chip and check buttons (which
  the project's own lint rules reject, and which takes a control's semantics away), and a denial
  setting the phase from the verdict rather than to `VERIFIED` (ruling P3 and spec 02 win).
- **Read only**: every amended spec was read in full around each edit, and the cross-references
  between them were grepped after.

## Not verified

- **The camera and the pacer have not been run, and cannot be yet.** Spec 11 sections 4 and 5 are
  written from the orchestrator's rulings after the owner rejected the prototype's camera, not from
  the prototype's source, and the two groups of numbers they need — the camera spring's three
  parameters and the nine `pace-*` step times — are still owed by the reworked prototype
  (spec 07 §2.6). G-11 pins them. Nothing here was measured, and `duration-camera` was changed from
  the prototype's 700 ms animation duration to a 900 ms **settle cap** because the ruling says the
  spring settles inside about 900 ms.
- **No design board ran.** There is none to run: `pnpm test:design` is still a stub, F-7 has not
  produced the canvas, and the seven surfaces version 2 adds have no board at all. Spec 09 §7.2 and
  spec 08 §4.2 now say so and name the tests that hold instead.
- **Nothing visual was looked at.** The eight new `/e2e/states` sections were checked by the token
  size and overflow tests, not by eye or by screenshot.
- **The new CSS was not exercised in a browser beyond those two tests.** No node of the new kinds is
  rendered by the application yet, so the rules are checked only where `/e2e/states` uses them.
- **`scripts/design-tokens.mjs` was not extended.** Its required-token list is version 1's, so a
  missing v2 token is not refused there yet; spec 07 §2.5 says so and G-11 adds them. The script was
  outside this task's files.
- **`docs/design/BRIEF.md` still says "the graph is nine fixed nodes".** It is the brief the owner
  pastes into Claude Design, it was outside this task's files, and F-7 is the task that reruns it.

## Deferred at this level

- The camera spring's parameters and the pacer's step times, to G-11, because inventing them is
  exactly what spec 07 exists to prevent.
- Boards for the seven new surfaces, to F-7.
- The generator's required-token list, to G-11, with the task that first reads those tokens.
- `docs/design/BRIEF.md`'s version-1 sentences, to F-7.

## Open questions

- Whether `motion.value.camera-chip-stagger` (110 ms, read from the prototype) survives the rework:
  it is used both for the item chips and for the check nodes, and the reworked prototype may want
  two different steps.
- Whether the five camera values added beyond the orchestrator's listed set —
  `camera-min-scale`, `camera-run-min-scale`, `camera-max-scale`, `camera-padding` and
  `size-dock-band-h` — belong as tokens. They were added because each is a number the camera module,
  spec 11 and a test would otherwise each hold, which is spec 07 §2.2's own rule; the assumption is
  that the rule applies.
