### 2026-11-28 — F-2 Design brief, design specs and comparison tooling

Issue #2, pull request #51, branch `f-2-design-brief`. Two commits: the draft, then a fix round
applying both review comments as amended by the orchestrator's rulings R1–R28.

#### What was done

- `docs/design/BRIEF.md` — what the owner pastes into Claude Design. The product and its nine nodes
  with their slugs, the contact flow as draft-then-approve, nine binding aesthetic rules, every
  token with its starting value (colour, type, spacing, radii, borders, **sizes**, motion), the
  motion values as data with delays derived from durations, the component blueprints with their
  sizes, desktop and mobile layouts, what must stay identical across boards, all sixteen boards with
  their ids, exact sizes and states, `data-region` and `data-part` names, and the roles-and-names
  table as an anatomy contract.
- `docs/specs/07-design-system.md` — the single definition of the token set (R7), including the size
  group, the derived delay group, and the duration names spec 02 switches to. Each component's
  anatomy with every status of R4 (memory four, tool six, evaluator `idle | verified | failed |
  ungrounded`, agent eight phases including `AWAITING_APPROVAL`). The choreography table with a
  **Delay** column, one row per `AgentEvent`, the contact run's order under R9, the mobile
  equivalents, the stage spring's three assertions, keyboard and focus under R14, and the attributes
  cited from spec 02.
- `docs/specs/08-design-to-code.md` — pinning the artifacts into `design/source/` with a sha256 per
  file; token generation; the board manifest keyed by board **id** with regions, `hidden`,
  `expected-fail` and typed waivers; the four checks with the collector of R21, the matching rules of
  R20, the visibility filter, font assertion, normalisation list, alpha handling and the
  `--graph-scale` pin; where each check runs under R19; the budgets; the failure procedure; the
  design-first change workflow; and the spec 02 → spec 07 token mapping.
- `.claude/skills/design-check/SKILL.md` — the session procedure with `pnpm exec agent-browser`,
  against a local production build with `NEXT_PUBLIC_E2E=1`, using spec 03's fixture names, the
  collector installed before the action, and an explicit statement that the skill is not the pull
  request gate.

Left undone: nothing in this task's scope. Not changed: `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`
and `docs/HARNESS.md`, which the orchestrator amends separately.

#### How it was verified

- **Read only** — every board of brief section 6 has an id, an exact size and a state: counted,
  sixteen rows (D1–D8, M1–M4, N1–N3, R1).
- **Read only** — every one of the twelve `AgentEvent`s of `docs/ARCHITECTURE.md` §4 has a row in
  spec 07 §4.1 and in the mobile table §4.4, and the contact order of R9 is a table of its own
  (§4.2).
- **Read only** — the animated properties in spec 07 §4 are only `transform`, `opacity`, colour
  properties and `offset-distance`. Two findings from the technical review were fixed rather than
  waived: the mobile connector now fills by `transform: scaleY()` on an overlay segment, because
  `offset-distance` moves an element along a path and cannot ink one; and the focus ring's static
  offset now gives the allow-list as its reason instead of the false claim that `outline-offset` is
  not animatable.
- **Read only** — every node status and agent phase of R4 appears in spec 07 §3 and in board N1; N1's
  cell count recomputed as 22 states plus 4 dimmed examples = 26.
- **Read only** — the four evaluator checks are R10's (`schema`, `grounding`, `tool-use`,
  `completion`), not the draft's three and not the consistency review's `budget`.
- **Read only** — spec 08's budgets: one region ≈ 21 s of command time against the 2-minute budget;
  the whole of check 5.1 ≈ 50 s of page work plus 16–50 s of axe against the 5-minute budget, after
  raising the axe allowance from 0.3 s per region to 0.5–3 s per board state and reducing axe to one
  run per state.
- **Read only** — token names cross-checked against `origin/f-1-docs-and-specs` spec 02 §6, spec 01
  §2 (the nine slugs) and spec 03 §7 (the fixture hook), so the names in specs 07 and 08 are the ones
  the other drafts use.
- **By hand, against the installed CLI** — every `agent-browser` command in the skill checked with
  `agent-browser --help` and `agent-browser skills get core --full` (0.39.1), plus `--help` on `get`,
  `set`, `diff`, `record`, `screenshot`, `a11y` and `session`.
- **Not verified** — nothing here has been run against an application or a design artifact: no
  application code exists and the artifacts are not made yet (F-7). The skill says so at its top, and
  spec 08 §5.6 says its figures are allocations and names F-7/G-4 as the tasks that record the real
  ones. The collector snippet in the skill §5 has never been executed in a browser.
- **Not verified** — the shape of `tokens.json` that the Design artifact type publishes. Spec 08 §3
  assumes a group-per-category file validated by Zod and says one normaliser absorbs a different
  shape.
- **Not verified** — whether a pinned board HTML file loads without a runtime file of its own. The
  skill tells a session to stop and say so rather than fetch anything.
