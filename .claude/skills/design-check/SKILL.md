---
name: design-check
description: Compare one region of the running app with its design board. Use when a task says it must match a board, when a pull request changes anything visual, or when the owner asks whether the implementation matches the design. Covers reaching a board's state through the state URL, comparing boxes and computed styles, checking motion against the tokens, re-running under reduced motion, and recording a clip when motion is in question.
---

# design-check

Compare **one region** of the running app with the board that defines it, in under two minutes.

This is the session-level check while you work. It is a judgement, not the gate. The gate is
`pnpm test:design --board <id>` (spec 08 §5) — see "What this skill does not do".

> **The suite runs (#151, D-058).** `corepack pnpm test:design --board <id> --region <name>`
> compares one region with `design/extract.ts` in a few seconds against a flagged local production
> build (`--port` names the port it is served on) and prints each difference board value first.
> Use this skill for what the suite does not read (motion, a clip, a judgement) and to look closer
> at a difference it names. The `agent-browser` commands below were checked against version
> 0.39.1's help for the graph build and have not been run against a v19 page or board; the first
> session that runs them fixes what is wrong here.

## Before you start

- Read `design/manifest.ts` and find the board and the region. A board id is `<state>@<width>`
  (`answer@1440`): the eight states `boot`, `idle`, `welcome`, `running`, `answer`, `trace`, `mcp`,
  `colophon` at 1440, 820 and 390. You need its `board` (the file name), `width`, `height`,
  `viewport`, `route`, and the region's `boardSelector` and `pageSelector`.
- The regions are v18's: `top-bar`, `context`, `ask`, `gate`, `agent`, `timeline`, `tools`, `drawer`,
  `boot` (spec 08 §4.2). On the page each is `[data-region="<name>"]`; on the board it is the
  prototype's own id or label (the manifest's `boardSelector`), because the boards are captured
  `agent-v19.html` markup (v18 with the corrections of spec 07 §7 and spec 02 §13).
- **Run the app as a local production build with the test flag**, the only place `/?state=` exists
  (spec 03 §9, rule 19):
  ```bash
  NEXT_PUBLIC_E2E=1 corepack pnpm build && NEXT_PUBLIC_E2E=1 corepack pnpm start
  ```
  A preview deployment never has the route. Never point a board check at one.
- Always use `pnpm exec agent-browser`. The global install is older than the project's pin.
- Never use the default (unnamed) session: it is shared with every other agent on the machine.

```bash
export AGENT_BROWSER_SESSION="$(pnpm exec agent-browser session id --scope worktree --prefix design-check)"
```

Every command below then uses that session without repeating a flag.

## 1. Serve the boards

The boards are HTML files pinned under `design/source/canvas/`, with the runtime files they load
(spec 08 §2). Serve that directory; nothing is installed.

```bash
python3 -m http.server 4173 --directory design/source/canvas >/dev/null 2>&1 &
```

Stop it when you are done (`kill %1`). If a board fails to load because it asks for a file that is
not in `design/source/canvas/`, or reaches for the network, that is a pinning problem: say so and
stop. Do not fetch it. No mapping server is needed: each board loads `./support.js`,
`assets/v19-<width>.css` and its two fonts at `/_blob/<id>`, and all three are pinned at those
paths under `design/source/canvas/` (`source.json`'s `pathMap`, spec 08 §2).

Board file names are in `canvas.json` and in the manifest's `board` field.

## 2. Open the board at its exact size

The size comes from the manifest, never from a guess: 1440 × 900, 820 × 1180, or 390 × the phone
board's whole scroll. A board at the wrong size compares against nothing.

```bash
pnpm exec agent-browser batch --bail \
  "set viewport 1440 900" \
  "set media dark" \
  "open http://localhost:4173/Main.dc.html" \
  "get box \"#guard\" --json" \
  "get styles \"#guard\" --json"
```

(`Main.dc.html` is `answer@1440`; `#guard` is the gate on the board.) Save that output. It is the
board's side of the comparison.

`set media dark` matters: the product is dark only, and a board rendered in the light scheme would
differ everywhere for the wrong reason.

## 3. Open the page in the board's state

The state is reached from the manifest's `route`, which is always `/?state=<state>` (spec 03 §9.2).
Each state is a preset: a fixture, a pause index and the drawer's tab. `&pause=<index|last>`
overrides the index; `&fixture=<name>` swaps the fixture (spec 03 §9.1's names: `fit-run`,
`mcp-run`, `gate-<check>-run`, `eval-<check>-run`, `tool-error-run`).

```bash
pnpm exec agent-browser batch --bail \
  "set viewport 1440 900" \
  "set media dark" \
  "open 'http://localhost:3000/?state=answer'" \
  "wait [data-region=\"gate\"]" \
  "get box [data-region=\"gate\"] --json" \
  "get styles [data-region=\"gate\"] --json"
```

Quote the URL when it holds `&`: the shell eats it.

A state renders the same every time: under the route the pacer's waits are zero and tickets still in
flight are held (spec 03 §9.2). If the page does not reach the state — an unknown name renders
`idle` with an error in the drawer's status line — stop and check the URL, not the design.

There is no scale to check first: v18 has no scaled layer. The viewport is the only thing that sets
the layout, and the manifest pins it.

## 4. Compare

Read the two `get box` outputs and the two `get styles` outputs against each other.

- **Containers and controls:** size and position within ±1 px, relative to the region's own origin.
- **Text:** compare the computed font family, size, weight, line height, letter spacing and colour —
  **not** its width or height. Text boxes follow font shaping and platform rounding.
- **Text from the run** (a duration, a count, a summary, an item's title — the region's
  `textFromRun` selectors in the manifest): compare its style, not its characters. The boards were
  captured from v18's sample run.
- **Colour:** within an OKLab distance of 0.004. Alpha exactly.
- **Resolve before comparing:** `letter-spacing: normal` and `line-height: normal` against the
  computed font, `gap: normal` as `0px`, lengths rounded to 0.5 px, `font-family` as the first
  available family, a `color-mix()` as the colour it computes to.
- Write each difference as one line, board value first: `button "get_roles" height 64 → 66`.
- **Opacity and filters are effective, not own** (spec 08 §5.1, D-043). `get styles` on a region
  reads only the region's own `opacity`, and a board can dim a whole column on a wrapper outside it
  (the open drawer sets 0.5 on the columns of the welcome, answer, trace and MCP boards). On both
  sides, multiply the region's opacity by every ancestor's and list every ancestor's `filter`:
  ```bash
  pnpm exec agent-browser eval "(() => { let o = 1; const f = [];
    for (let n = document.querySelector('#guard'); n; n = n.parentElement) {
      const cs = getComputedStyle(n); o *= parseFloat(cs.opacity);
      if (cs.filter !== 'none') f.push(cs.filter); }
    return JSON.stringify({ opacity: o, filters: f }); })()"
  ```
  A region whose effective opacity or filters differ is a difference, however well its subtree
  matches.

For the elements inside the region, take an accessibility snapshot of each side and compare them.
Elements match by role and accessible name; where a role takes no name, by spec 02 §2's
`data-part` (`card-line`, `gate-verdict`, `round`, `think`, `meter`, `run-meta`, `drawer-status`,
`run-state`, `replay-badge`, `version`) and by `data-context`, `data-tool`, `data-step` and
`data-check` on the page, against the board selector the manifest maps each one to (v18 ids such as
`#guard-t`, `#think`, `#run-meta`, `#dstat`, `#t-skills`, `#st-plan`). A mismatch in a role or a name
is itself the finding; a wholesale mismatch on the board side means the board's markup does not
match the page's anatomy — a design fix or a manifest mapping, not a code fix.

```bash
pnpm exec agent-browser snapshot -i -s "[data-region=\"gate\"]"
```

`diff url` compares two pages in one command, quicker when you want the region's whole tree. The
selectors differ on the two sides, so diff the whole page and read the region's part:

```bash
pnpm exec agent-browser diff url \
  "http://localhost:4173/Main.dc.html" \
  "http://localhost:3000/?state=answer"
```

Add `--screenshot` only when you want to look at pixels. **A pixel difference is never a verdict
here**: this is macOS and the references are rendered on Linux (spec 08 §5.2). Use it to see *where*
something differs, then prove it with a box or a style.

```bash
pnpm exec agent-browser screenshot "[data-region=\"gate\"]" /tmp/page-gate.png
pnpm exec agent-browser diff screenshot --baseline /tmp/board-gate.png -s "[data-region=\"gate\"]" -t 0.1
```

## 5. Check motion against the tokens

Only when the region has an interaction (spec 09 §7.2). **Do not use a paused state for this**: the
state route zeroes the pacer and holds tickets. Open `/?state=idle`, install the collector, then act
as a visitor does. **Install the collector before the action, never read afterwards** (R21): a
transition exists only while it runs, so one read after the action is a race.

```bash
# 1. open idle and install the collector
pnpm exec agent-browser open "http://localhost:3000/?state=idle"
pnpm exec agent-browser eval "
  window.__motion = [];
  const rec = a => { const t = a.effect?.getComputedTiming?.() ?? {}; const d = a.effect?.target?.dataset ?? {};
    window.__motion.push({
      at: d.part ?? d.region ?? d.tool ?? d.context ?? d.step ?? d.seg ?? a.effect?.target?.tagName,
      s: d.s, name: a.transitionProperty ?? a.animationName ?? a.id,
      duration: t.duration, delay: t.delay, easing: t.easing,
      iterations: t.iterations, active: t.activeDuration,
      props: a.effect?.getKeyframes?.().flatMap(k => Object.keys(k)) ?? []
    }); };
  const seen = new Set();
  (function tick() { document.getAnimations().forEach(a => { if (!seen.has(a)) { seen.add(a); rec(a); } });
    requestAnimationFrame(tick); })();
  'installed'"

# 2. act: play the run by its chip, or press a key, or click a tab
pnpm exec agent-browser click "[data-chip-id=\"<query id>\"]"

# 3. read what was collected
pnpm exec agent-browser eval "window.__motion"
```

The per-frame walk catches the tickets too: they are Web Animations API objects (spec 07 §3.8).

Four things to read in that output:

1. **It is not empty** where spec 07 §4 says something animates. "Nothing animated" must never pass
   as "nothing forbidden animated".
2. Every `duration`, `delay` and `easing` equals the token spec 07 §4 gives that step, from
   `src/lib/motion/tokens.ts`. A delay equals the duration of the step it follows; a staggered item's
   delay is the stagger token times its index.
3. Every `props` entry is `transform`, `opacity`, `offsetDistance`, `strokeDashoffset` or a colour
   property — never `width`, `height`, `top`, `left`, `filter`, `backdropFilter`, `boxShadow` or
   `clipPath` — and no transition property is `all`.
4. Nothing inside the region is animating that has no row in spec 07 §4. Ignore animations outside
   the region: a font swap or a heartbeat on another wire is not this region's failure.

There is no exemption: no spring and no camera. If something animates without a token, it is a
finding.

## 6. Re-run under reduced motion

Same interaction, same region, reduced motion on, collector reinstalled first. The end state must be
identical and nothing may animate.

```bash
pnpm exec agent-browser set media dark reduced-motion
# reopen /?state=idle, reinstall the collector, act again, then:
pnpm exec agent-browser eval "window.__motion.map(m => [m.at, m.name, m.duration, m.active])"
pnpm exec agent-browser eval "[...document.querySelectorAll('[data-s]')].map(e => [e.dataset.region ?? e.dataset.tool ?? e.dataset.context ?? e.dataset.step ?? e.dataset.part, e.dataset.s])"
```

Expected: nothing collected has a duration above zero, **nothing has an infinite `active`
duration** (no blink, sweep, scan or pulse left looping), **no ticket exists**, and the wires are present but static (no draw-in; a phone has no wires at
all) — the CSS rule does not reach the Web Animations API, so the ticket code must have read the
media query itself. Every
`data-s`, the counters and the timeline's segments must match the first run.

## 7. Accessibility

One axe run per state, scoped to the regions you are checking. A run takes 0.5–3 s and axe is built
to run once per page state.

```bash
pnpm exec agent-browser a11y --selector "[data-region=\"gate\"]" --json
```

No serious or critical violation. A violation that waits for an issue goes in the manifest as
`expected-fail` with that issue, not into a comment. Contrast is where `color-text-faint`'s 4.5:1
claim (spec 07 §1) is actually tested.

## 8. Record a clip, only when motion is in question

Use this when the numbers pass but the motion still looks wrong, or when a pull request needs to
show the owner what a sequence does. Needs `ffmpeg` on `PATH`.

```bash
pnpm exec agent-browser open "http://localhost:3000/?state=idle"
pnpm exec agent-browser record start /tmp/run.webm --fps 60
pnpm exec agent-browser click "[data-chip-id=\"<query id>\"]"
pnpm exec agent-browser record stop
```

`record start` captures the page already open, so open it first and start recording before the
action.

## 9. Finish

```bash
pnpm exec agent-browser close
kill %1   # the board server
```

Then write what you found: one line per difference, board value first, and which cause it is
(spec 08 §6) — a wrong token, a wrong board, a wrong page, a board whose markup does not match, or a
region that cannot pass in this pull request.

## What this skill does not do

- **It is not the pull request gate.** At the pull request level, run
  `pnpm test:design --board <state>@<width>` for every board whose regions the diff touches and
  report the result in the pull request description. The batch review re-runs those boards whenever
  a region's status changed to `enforced`, because the author's own report is not evidence. The whole
  suite runs at the milestone level.
- It does not decide that a board is wrong. That is an open question for the owner.
- It does not update a baseline image. References are rendered in CI on Linux only.
- It does not widen a tolerance. Tolerances change only by a decision entry.
- It never checks a state on a preview deployment. The route does not exist there.
