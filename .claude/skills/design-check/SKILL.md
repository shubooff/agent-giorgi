---
name: design-check
description: Compare one region of the running app with its design board. Use when a task says it must match a board, when a pull request changes anything visual, or when the owner asks whether the implementation matches the design. Covers reaching a board's state through the fixture URL, comparing boxes and computed styles, checking motion against the tokens, re-running under reduced motion, and recording a clip when motion is in question.
---

# design-check

Compare **one region** of the running app with the board that defines it, in under two minutes.

This is the session-level check. It is a judgement, not a test: the tests are
`pnpm test:design` (spec 08 section 5). Use this skill while building, and the tests as the gate.

> **Untested.** The application does not exist yet, and neither do the design artifacts. Every
> command below was checked against `agent-browser --help` and `agent-browser skills get core
> --full` for version 0.39.1, but the procedure as a whole has never been run against a real page or
> a real board. The first session that runs it fixes what is wrong here and records the real timing
> in its session log (spec 08, "How this is verified").

## Before you start

- Read `design/manifest.ts` and find the board and the region you are checking. You need its
  `name`, `width`, `height`, `route`, `boardSelector` and `pageSelector`.
- The dev server must be running (`pnpm dev`, port 3000). Do not start a second one.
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

Board files are named in `canvas.json`. A board named `D2 · desktop run in progress` has its file
name in the manifest's `board` field, for example `D2-desktop-run-in-progress.html`.

## 2. Open the board at its exact size

The size comes from the manifest, never from a guess. A board at the wrong width compares against
nothing.

```bash
pnpm exec agent-browser batch --bail \
  "set viewport 1440 900" \
  "set media dark" \
  "open http://localhost:4173/D2-desktop-run-in-progress.html" \
  "get box [data-region=\"graph\"] --json" \
  "get styles [data-region=\"graph\"] --json"
```

Save that output. It is the board's side of the comparison.

`set media dark` matters: the product is dark only, and a board rendered in the light scheme would
differ everywhere for the wrong reason.

## 3. Open the page in the board's state

The state is reached through the fixture URL from the manifest's `route` (spec 03): in test builds
only, `/?fixture=<name>&pause=<event index>` replays a fixture trace and stops at that event.

```bash
pnpm exec agent-browser batch --bail \
  "set viewport 1440 900" \
  "set media dark" \
  "open 'http://localhost:3000/?fixture=adr-search&pause=4'" \
  "wait [data-region=\"graph\"]" \
  "get box [data-region=\"graph\"] --json" \
  "get styles [data-region=\"graph\"] --json"
```

Quote the URL: the shell eats `&`.

If the page does not reach the state, stop and check the fixture, not the design. A board compared
against the wrong state wastes the whole check.

## 4. Compare

Read the two `get box` outputs and the two `get styles` outputs against each other.

- **Boxes:** size and position within ±1 px, position measured relative to the region's own origin.
- **Styles:** equal, except colours, which may differ by an OKLab distance of up to 0.004.
- Write each difference as one line, board value first: `button "Approve" height 32 → 36`.

For the elements inside the region, take an accessibility snapshot of each side and compare them.
Elements are matched by role and accessible name, so a mismatch in either is itself the finding.

```bash
pnpm exec agent-browser snapshot -i -s "[data-region=\"graph\"]"
```

`diff url` compares two pages in one command, which is quicker when you want the whole region's tree
rather than one element:

```bash
pnpm exec agent-browser diff url \
  "http://localhost:4173/D2-desktop-run-in-progress.html" \
  "http://localhost:3000/?fixture=adr-search&pause=4" \
  -s "[data-region=\"graph\"]"
```

Add `--screenshot` only when you want to look at pixels. **A pixel difference is never a verdict
here**: this is macOS and the references are rendered on Linux (spec 08 section 5.2). Use it to see
*where* something differs, then prove it with a box or a style.

To look at pixels against a saved image:

```bash
pnpm exec agent-browser screenshot "[data-region=\"graph\"]" /tmp/page-graph.png
pnpm exec agent-browser diff screenshot --baseline /tmp/board-graph.png -s "[data-region=\"graph\"]" -t 0.1
```

## 5. Check motion against the tokens

Only when the region has an interaction. Perform it, then read every animation on the page and
compare with `src/lib/motion/tokens.ts`. Nothing is judged by eye.

```bash
pnpm exec agent-browser eval "document.getAnimations().map(a => ({
  id: a.id,
  target: a.effect?.target?.getAttribute('data-region')
       ?? a.effect?.target?.getAttribute('data-status')
       ?? a.effect?.target?.tagName,
  duration: a.effect?.getComputedTiming().duration,
  easing: a.effect?.getComputedTiming().easing,
  props: a.effect?.getKeyframes?.().flatMap(k => Object.keys(k))
}))"
```

Three things to read in that output:

1. Every duration and easing equals the token that spec 07 section 4 gives that event.
2. No `props` entry contains `width`, `height`, `top`, `left`, `filter` or `backdropFilter`.
3. Nothing is animating that has no row in spec 07's choreography table.

The artifact stage's spring has no fixed duration. Check it by its end state and by settling: it
reaches its end transform and stops within a second.

## 6. Re-run under reduced motion

Same interaction, same region, reduced motion on. The end state must be identical and nothing may
animate.

```bash
pnpm exec agent-browser set media dark reduced-motion
# perform the interaction again, then:
pnpm exec agent-browser eval "document.getAnimations().map(a => a.effect?.getComputedTiming().duration)"
pnpm exec agent-browser get styles "[data-region=\"graph\"]" --json
```

Expected: no animation longer than 0.01 ms, and the same `data-status` and `data-phase` on every
node as the first run. No packets, no heartbeat, no spring.

## 7. Accessibility

axe on the region only, not the page:

```bash
pnpm exec agent-browser a11y --selector "[data-region=\"graph\"]" --json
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

Record 60 fps for a short motion-heavy take. Record the page you already have open: the command
captures the active page as it is, so hydration and the first animations are not re-run cold.

## 9. Finish

```bash
pnpm exec agent-browser close
kill %1   # the board server
```

Then write what you found: one line per difference, board value first, and which of the four causes
it is (spec 08 section 6) — a wrong token, a wrong board, a wrong page, or a region that cannot pass
in this pull request.

## What this skill does not do

- It does not decide that a board is wrong. That is an open question for the owner.
- It does not update a baseline image. References are rendered in CI on Linux only.
- It does not widen a tolerance. Tolerances change only by a decision entry.
- It does not replace `pnpm test:design`. One region by hand is for while you work; the tests are
  what a pull request is judged by.
