# 2026-11-28 — F-2 · Design brief, design specs and comparison tooling

Issue #2. Branch `f-2-design-brief`.

## What was written

- `docs/design/BRIEF.md` — what the owner pastes into Claude Design. The product in one page, the
  aesthetic direction with its eight binding rules, every token with its starting value, the motion
  values as data, the component blueprints with their sizes, the desktop and mobile layouts, what
  must stay identical across boards, all sixteen boards with their exact sizes and states, the
  region names and the roles and accessible names the comparison needs, and the two artifacts to
  deliver.
- `docs/specs/07-design-system.md` — the tokens by reference to the generated files (so no value is
  written twice), each component's anatomy with every status in a table, the choreography table with
  one row per `AgentEvent` plus the five pieces of motion no single event drives, the mobile
  equivalents, keyboard and focus, the accessible names, and how each claim is verified.
- `docs/specs/08-design-to-code.md` — pinning the two artifacts into `design/source/` with a sha256
  per file in `source.json` and a drift check, token generation into CSS and
  `src/lib/motion/tokens.ts`, the board manifest with regions, expected-fail as a state in data and
  typed waivers, the four checks and where each runs, the time budgets, the procedure when a check
  fails, and the design-first change workflow.
- `.claude/skills/design-check/SKILL.md` — the session-level procedure: serve the pinned boards with
  `python3 -m http.server`, open the board and the page at the board's size, reach the state through
  the fixture URL, compare boxes and computed styles, check motion against the tokens through
  `document.getAnimations()`, re-run under reduced motion, axe the region, and record a clip when
  motion is in question.

## How it was checked

- **Every board appears with a size and a state.** Counted: sixteen rows across the four board
  tables of the brief (D1–D8, M1–M4, N1–N3, R1), each with a size and a state description.
- **Every `AgentEvent` has a row.** The twelve events of `docs/ARCHITECTURE.md` section 4
  (`run-start`, `tool-call`, `tool-result`, `tool-error`, `approval-request`, `approval-response`,
  `synthesis-start`, `text-delta`, `block`, `eval-result`, `run-finish`, `run-error`) each appear in
  the desktop choreography table and in the mobile table.
- **No animation uses a forbidden property.** Read every row of spec 07 section 4: the animated
  properties are `transform`, `opacity`, colour properties (`color`, `border-color`,
  `background-color`, `stroke`, `outline-color`) and `offset-distance`. One row animated
  `outline-offset` and was corrected: the focus ring's offset is now static.
- **The budgets add up.** Spec 08 section 5.6: one region from a session is about 21 s of command
  time against the 2-minute budget; the whole of check 5.1 is about 160 s against the 5-minute
  budget. Both are allocations, not measurements — the application does not exist, and the spec says
  so and names the task that records the real figures.
- **The `agent-browser` commands in the skill were checked against the installed CLI** (0.39.1) with
  `agent-browser --help`, `agent-browser skills get core --full`, and `--help` on `get`, `set`,
  `diff`, `record`, `screenshot`, `a11y` and `session`. Syntax verified: `session id --scope
  worktree --prefix`, `set viewport <w> <h>`, `set media dark reduced-motion`, `get box|styles <sel>
  --json`, `screenshot [selector] [path]`, `diff screenshot --baseline <f> -s <sel> -t <0-1>`,
  `diff url <u1> <u2> -s <sel>`, `a11y --selector <css> --json`, `record start <path> --fps`,
  `snapshot -i -s <sel>`, `batch --bail`.

## Not verified

- Nothing in these four files has been run against an application or a design artifact: no
  application code exists and the artifacts are not made yet (F-7). The skill says so at the top.
- The shape of `tokens.json` that the Design artifact type publishes is unknown. Spec 08 assumes a
  flat group-per-category file and says the generator validates it with Zod; if the artifact's own
  shape differs, the adaptation belongs in one normaliser under `design/`. This is an open question
  in the pull request.
- Whether a pinned board HTML file loads without a runtime file of its own is unknown. The skill
  tells a session to stop and say so rather than fetch anything.
- The boards' heights for the four sheets (N1–N3, R1) are starting values. The canvas records the
  real ones and spec 08 reads size from `canvas.json`, never from the brief.
