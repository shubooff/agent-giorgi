# G-4 · Graph view (#16)

`GraphView` fills `GraphSlot`: the version 2 world, 28 nodes and 29 edges, rendered on the server
from `layout.ts` and complete in the first HTML.

## What it builds

`src/components/graph/GraphView.tsx` renders four layers inside one moved and scaled `.world` div:
the SVG holding every zone bracket and every edge path, the zone labels, one packet dot per live
edge, and one `.node-at` wrapper per node. `src/components/graph/nodes/` holds the server markup for
every kind: `AgentNode` with its rail, `LeafNode` for memory, evaluator, output, registry and
protocol, `ToolNode` with its `IN / OUT` strip and the contact node's inert approval panel,
`ItemChip` and `CheckNode`.

The transform is the seam: `useWorldTransform(world, element)` in `camera.ts`, with the arithmetic
in `fit.ts`. It is **agent-anchored** — the agent's body centre pinned to the middle of the free
canvas area above the dock, zoomed out just far enough to hold every node — and it does not move
during a run. The stylesheet carries one rule per width step so the first paint is right with
JavaScript off; one `ResizeObserver` refines it after hydration.

The world was re-laid out twice while this was being built, both times by the orchestrator: version 3
moved the evaluator down, and version 4 made the world compact (1600 × 1050, agent at 700 × 520,
checks in a two-by-two block). Both were a change to the one `PLACE` table in `layout.ts`, and no
layout test had to be touched, which is what the relations-only suite was for.

## How it was verified

- **Browser test** `tests/e2e/world.spec.ts`, 11 cases, against a local production build: with
  **JavaScript disabled**, every node of every kind is present (counted by kind from the same
  `layout()` the page renders from), named by its URI and idle; every edge path's `d` is byte-equal
  to the layout's; every zone bracket, label and packet track is there; and the transform is a
  matrix from the width step. With JavaScript on: every node and label is inside the canvas at 1440
  and 1280 with nothing overflowing sideways, `.shell` and `.shell__graph` both compute
  `overflow: clip`, the world is hidden below 768px with the timeline slot shown instead, and axe
  finds no serious or critical violation with 28 node groups on the page.
- **Unit test** `tests/unit/world-fit.test.ts`, 8 cases: the pin is the agent's **body** centre and
  not its box centre; every node is inside the free area at 1440 × 900; the pin lands on the middle
  of that area; a zoom change slides nothing; the zoom stays inside its two bounds on four canvas
  sizes; one CSS rule per width step and one `offset-path` per live edge, and none for an edge that
  carries no packet. One case pins the frame to the interactive prototype's own: **0.76585**, with
  the layer at `translate(183.9px, -60.24px)`, which was read out of the published prototype by
  calling its `idleZoom()` in the page at a 1440 × 900 viewport. The app reproduces it exactly.
- `corepack pnpm check` green (367 unit tests), `corepack pnpm check:rules` green,
  `corepack pnpm build` green with `/` still prerendered, `corepack pnpm test:e2e` green (28 tests).
- **By hand in the browser**, at 1440 × 900 against the local production build, idle. Three defects
  were found this way and fixed, each with a note in the stylesheet saying what was measured:
  1. A content id is not as short as the prototype's (`case-headless-storefront`), so a chip's id
     line wrapped and pushed the title out of a 40px box. Both lines now clip.
  2. `memory://solutions-architecture` wraps to two lines inside a 220px node, and the second line
     pushed the telemetry line out of the box. A node's URI is now one line.
  3. `.ag-node__telemetry` is a flex row so an icon can sit beside the words, and
     `text-overflow: ellipsis` does nothing on a flex container: long captions were cut mid-word
     with no mark. The words now go in a span of their own.
  The agent's idle footer was also shortened: spec 07 section 3.1's draft line is 39 characters and
  was ellipsised mid-word inside the 280px node, and its `--ms` is a placeholder for a number
  nobody measured, which rule 3 asks to leave out. It now reads `MODEL: <model> · <n> TOOLS`.

## Not verified

- No design board ran. There is no board for the version 2 world yet (F-7, #7), so the comparison
  was against the interactive prototype by eye, not `pnpm test:design`. Issue #16 asks for the
  measured duration of one board and of the layout check to be written into spec 08; that cannot be
  measured until a board exists, and it is left for F-7.
- Nothing about a run. Every node is in its idle state here: the client parts that subscribe to the
  store are G-5's, the packets' animation G-6's, and the camera's moves the camera task's.
- The smallest type in the world, the 10px `IN / OUT` line, renders at about 7.7px at the default
  frame on 1440 × 900. That is the prototype's own rule and its own number, and it is below the
  9px floor the orchestrator named; reported rather than changed.
