---
name: design-check
description: Compare one region of the running app with its design board. Use when a task says it must match a board, when a pull request changes anything visual, or when the owner asks whether the implementation matches the design. Covers reaching a board's state through the fixture URL, comparing boxes and computed styles, checking motion against the tokens, re-running under reduced motion, and recording a clip when motion is in question.
---

# design-check

Compare **one region** of the running app with the board that defines it, in under two minutes.

This is the session-level check while you work. It is a judgement, not the gate. The gate is
`pnpm test:design --board <id>` (spec 08 section 5) — see "What this skill does not do".

> **Untested.** The application does not exist yet, and neither do the design artifacts. Every
> command below was checked against `agent-browser --help` and `agent-browser skills get core
> --full` for version 0.39.1, but the procedure as a whole has never been run against a real page or
> a real board. The first session that runs it fixes what is wrong here and records the real timing
> in its session log (spec 08, "How this is verified").

## Before you start

- Read `design/manifest.ts` and find the board and the region. You need its `id`, `board` (the file
  name), `width`, `height`, `viewport`, `route`, `boardSelector` and `pageSelector`.
- **Run the app as a local production build with the fixture hook on**, which is the only place the
  fixture URLs exist (spec 03 §7, ruling R6):
  ```bash
  NEXT_PUBLIC_E2E=1 pnpm build && NEXT_PUBLIC_E2E=1 pnpm start
  ```
  A preview deployment never has the hook. Never point a board check at one.
- Always use `pnpm exec agent-browser`. The global install is older than the project's pin.
- Never use the default (unnamed) session: it is shared with every other agent on the machine.

```bash
export AGENT_BROWSER_SESSION="$(pnpm exec agent-browser session id --scope worktree --prefix design-check)"
```

Every command below then uses that session without repeating a flag.

## 1. Serve the boards

The boards are plain HTML files pinned under `design/source/canvas/`. Serve that directory; nothing
is installed.

```bash
python3 -m http.server 4173 --directory design/source/canvas >/dev/null 2>&1 &
```

Stop it when you are done (`kill %1`). If a board fails to load because it asks for a runtime file
that is not in `design/source/canvas/`, that file was not pulled: say so and stop. Do not fetch it
from the network.

Board file names are in `canvas.json` and in the manifest's `board` field.

## 2. Open the board at its exact size

The size comes from the manifest, never from a guess. A board at the wrong width compares against
nothing.

```bash
pnpm exec agent-browser batch --bail \
  "set viewport 1440 900" \
  "set media dark" \
  "open http://localhost:4173/D2-desktop-run-in-progress.html" \
  "get box [data-region=\"dock\"] --json" \
  "get styles [data-region=\"dock\"] --json"
```

Save that output. It is the board's side of the comparison.

`set media dark` matters: the product is dark only, and a board rendered in the light scheme would
differ everywhere for the wrong reason.

## 3. Open the page in the board's state

The state is reached from the manifest's `route`. There are exactly two test-only routes, both
spec 03's: `/?fixture=<name>&pause=<index|last>` and `/e2e/states`. Fixture names are spec 03 §7's
and only those: `adr-run`, `stack-run`, `harness-run`, `contact-run`, `eval-fail-run`,
`tool-error-run`.

```bash
pnpm exec agent-browser batch --bail \
  "set viewport 1440 900" \
  "set media dark" \
  "open 'http://localhost:3000/?fixture=adr-run&pause=4'" \
  "wait [data-region=\"dock\"]" \
  "get box [data-region=\"dock\"] --json" \
  "get styles [data-region=\"dock\"] --json"
```

Quote the URL: the shell eats `&`.

Boards whose route is plain `/` are reached **by interaction**, as the manifest's `interactions`
say — click the `Agent trace` tab for D6, the `MCP` tab for D7, press `Cmd+K` for D8. There are no
`?mode=` or `?focus=` parameters.

If the page does not reach the state, stop and check the fixture, not the design. A board compared
against the wrong state wastes the whole check.

**Before comparing a `node-*` region, check the graph's scale is 1:**

```bash
pnpm exec agent-browser eval "getComputedStyle(document.querySelector('[data-region=\"graph\"]')).getPropertyValue('--graph-scale')"
```

The graph layer is scaled by one transform, so at any other scale a node's box is the design box
times the scale while its padding and border stay at design size, and nothing will match. Use the
manifest's pinned `viewport`.

## 4. Compare

Read the two `get box` outputs and the two `get styles` outputs against each other.

- **Containers and controls:** size and position within ±1 px, position relative to the region's own
  origin.
- **Text:** compare the computed font family, size, weight, line height, letter spacing and colour —
  **not** its width or height. Text boxes follow font shaping and platform rounding and are not the
  same on macOS and in CI.
- **Colour:** within an OKLab distance of 0.004. Alpha is compared exactly.
- **Resolve before comparing:** `letter-spacing: normal` and `line-height: normal` against the
  computed font, `gap: normal` as `0px`, lengths rounded to 0.5 px, `font-family` as the first
  available family rather than the whole stack.
- Write each difference as one line, board value first: `button "Approve" height 32 → 36`.

For the elements inside the region, take an accessibility snapshot of each side and compare them.
Elements match by role and accessible name, and by `data-part` where a role takes no name (the
telemetry line, the caption, the verdict line). A mismatch in a role or a name is itself the
finding, and a wholesale mismatch on the board side means the board does not follow the anatomy
contract in `docs/design/BRIEF.md` §7.3 — a design fix, not a code fix.

```bash
pnpm exec agent-browser snapshot -i -s "[data-region=\"dock\"]"
```

`diff url` compares two pages in one command, which is quicker when you want the whole region's tree
rather than one element:

```bash
pnpm exec agent-browser diff url \
  "http://localhost:4173/D2-desktop-run-in-progress.html" \
  "http://localhost:3000/?fixture=adr-run&pause=4" \
  -s "[data-region=\"dock\"]"
```

Add `--screenshot` only when you want to look at pixels. **A pixel difference is never a verdict
here**: this is macOS and the references are rendered on Linux (spec 08 §5.2). Use it to see *where*
something differs, then prove it with a box or a style.

To look at pixels against a saved image:

```bash
pnpm exec agent-browser screenshot "[data-region=\"dock\"]" /tmp/page-dock.png
pnpm exec agent-browser diff screenshot --baseline /tmp/board-dock.png -s "[data-region=\"dock\"]" -t 0.1
```

## 5. Check motion against the tokens

Only when the region has an interaction. **Install the collector before the action, never read
afterwards** (ruling R21): a transition exists only while it is running, so a single read after the
action is a race — a short one has finished, one that needs a frame has not started, and the check
passes or fails at random.

```bash
# 1. install the collector, then reload so it is in place before anything animates
pnpm exec agent-browser eval "
  window.__motion = [];
  const rec = a => { const t = a.effect?.getComputedTiming?.() ?? {};
    window.__motion.push({
      part: a.effect?.target?.dataset?.part ?? a.effect?.target?.dataset?.region
         ?? a.effect?.target?.dataset?.status ?? a.effect?.target?.tagName,
      name: a.transitionProperty ?? a.animationName,
      duration: t.duration, delay: t.delay, easing: t.easing,
      iterations: t.iterations,
      props: a.effect?.getKeyframes?.().flatMap(k => Object.keys(k)) ?? []
    }); };
  document.addEventListener('transitionrun', e => requestAnimationFrame(() =>
    document.getAnimations().forEach(rec)), true);
  document.addEventListener('animationstart', e => requestAnimationFrame(() =>
    document.getAnimations().forEach(rec)), true);
  'installed'"

# 2. perform the interaction (click a chip, press a key, …)

# 3. read what was collected
pnpm exec agent-browser eval "window.__motion"
```

Four things to read in that output:

1. **It is not empty** where spec 07 §4 says something animates. "Nothing animated" must never pass
   as "nothing forbidden animated".
2. Every `duration`, `delay` and `easing` equals the token spec 07 §4 gives that step. A delay equals
   the duration of the step it follows.
3. No `props` entry contains `width`, `height`, `top`, `left`, `filter`, `backdropFilter`,
   `strokeDashoffset` or `clipPath`, and no transition property is `all`.
4. Nothing inside the region is animating that has no row in spec 07 §4. Ignore animations outside
   the region: a font swap, a development overlay or the idle heartbeat firing elsewhere is not this
   region's failure.

The **artifact stage's spring** is exempt by name — the animation whose target is the stage root.
`motion` compiles a spring into a `linear()` easing with a computed duration, so it normally does
appear and its duration matches no token. Assert instead that it **is** present, that its end
transform equals board D3's, and that it settles inside `motion.duration.stage-settle-cap` by
reading the computed transform until it stops changing:

```bash
pnpm exec agent-browser eval "getComputedStyle(document.querySelector('[data-region=\"stage\"]')).transform"
```

Never judge settling by the animation list becoming empty: that is also true when `motion` falls
back to the main thread and the animation was never in the list at all.

## 6. Re-run under reduced motion

Same interaction, same region, reduced motion on, collector reinstalled first. The end state must be
identical and nothing may animate.

```bash
pnpm exec agent-browser set media dark reduced-motion
# reinstall the collector, perform the interaction again, then:
pnpm exec agent-browser eval "window.__motion.map(m => [m.name, m.duration, m.iterations])"
pnpm exec agent-browser get styles "[data-region=\"graph\"]" --json
```

Expected: nothing collected has a duration above zero, **and nothing collected has infinite
iterations** — a heartbeat zeroed to `0s` but still looping would otherwise pass. The project
switches those off with `animation: none` rather than a zeroed duration, so there should be no
object at all. Every node's `data-status` and `data-phase` must match the first run.

## 7. Accessibility

One axe run per state, scoped to the regions you are checking — not one run per element. A run takes
0.5–3 s and axe is built to run once per page state.

```bash
pnpm exec agent-browser a11y --selector "[data-region=\"dock\"]" --json
```

No serious or critical violation. A violation that waits for an issue goes in the manifest as
`expected-fail` with that issue, not into a comment.

## 8. Record a clip, only when motion is in question

Use this when the numbers pass but the motion still looks wrong, or when a pull request needs to
show the owner what a sequence does. Needs `ffmpeg` on `PATH`.

```bash
pnpm exec agent-browser record start /tmp/run.webm --fps 60
# perform the interaction
pnpm exec agent-browser record stop
```

Record 60 fps for a short motion-heavy take. The command captures the active page as it is, so
hydration and the first animations are not re-run cold.

## 9. Finish

```bash
pnpm exec agent-browser close
kill %1   # the board server
```

Then write what you found: one line per difference, board value first, and which cause it is
(spec 08 §6) — a wrong token, a wrong board, a wrong page, a board that breaks the anatomy contract,
or a region that cannot pass in this pull request.

## What this skill does not do

- **It is not the pull request gate.** At the pull request level, run
  `pnpm test:design --board <id>` for every board whose regions the diff touches and report the
  result in the pull request description. The reviewing session re-runs those boards whenever a
  region's status changes to `enforced`, because the author's own report is not evidence. The whole
  suite runs at the milestone level.
- It does not decide that a board is wrong. That is an open question for the owner.
- It does not update a baseline image. References are rendered in CI on Linux only.
- It does not widen a tolerance. Tolerances change only by a decision entry.
- It never checks a fixture state on a preview deployment. The hook does not exist there.
