# QA audit — `agent://giorgi-shubitidze` interactive prototype

**File audited:** `design/prototype/agent-giorgi-prototype.html`
**Version:** sha256 `d7cc1921e9daf497…`, 184 958 bytes, mtime 21:23:06. Served wrapped as `index.html` from a local static server on 127.0.0.1; the original was not modified.
**Browser:** headless Chromium via `agent-browser` 0.39.1, dpr 1, rAF 60 Hz.
**Viewports:** 1440×900, 1280×720, 1920×1080, 768×1024, 390×844.
**Screenshots:** all under `…/scratchpad/qa/shots/`. Raw camera traces: `…/scratchpad/qa/out-*-{summary,raw,events}.json`.

## Note on the moving target

The file changed twice while I was auditing it (21:21:36 and 21:23:06, 69 and 2 changed hunks). The camera was rewritten in the first of those: the **TRACK and OFF modes no longer exist** — the corner control is now FOLLOW / STILL — and `trackEdge` has been deleted. The brief's request to measure TRACK could not be satisfied; I measured FOLLOW and STILL instead, and I have recorded the pre-rewrite TRACK numbers at the end for reference. One item I found in the earlier copy (the mobile `.proto` panel stretching to 760 px tall) was fixed by the author 15 s after my snapshot and is **not** in the list below. Everything numbered below was reproduced against `d7cc1921`.

Severity counts: **4 blocker · 15 major · 29 minor · 13 polish** (61 items).

---

## Blockers

### 1. Every node's URI and telemetry line is crushed to a 2–10 px sliver
**blocker** · all viewports · every graph node except the agent · `shots/10-v4-rest-1440.png`, `shots/03-nodes-zoom1.png`

`.ag-node__title` is an `<h3>` and nothing resets the UA default `margin: 1em 0`. Measured computed margin: `13px 0px` on all 13 instances. That makes `.ag-node__head` 44 px tall instead of 18 px inside an 84 px node whose content box is 58 px. Because `.ag-mono-uri` and `.ag-node__telemetry` both carry `overflow: hidden`, their flex `min-height` resolves to 0, so the column shrinks them instead of overflowing:

| node | `.ag-mono-uri` offsetHeight | should be |
|---|---|---|
| `memory_*` (3) | 6 px | 16 px |
| `tool_*` (4), `eval_engineering_standards` | 10 px | 16 px |
| `output_answer` | 6 px | 16 px |
| `registry_content`, `proto_*` (3) | 2 px | 16 px |
| `agent_giorgi` (no `<h3>`) | 16 px ✓ | 16 px |

Telemetry lines measure 2–4 px against a 14 px line-height. On screen this is the top sliver of the glyphs, cut flat by the node's bottom border. The URIs and the telemetry are the two things this design exists to show; right now neither is legible at any zoom.

The author has already met this as a symptom and treated it as a sizing problem — the CSS carries `--size-node-tool-h: 88px; /* v3: 76 clipped the telemetry line */` and `--size-node-eval-h: 88px; /* v3: 72 clipped the verdict line */`. Those two overrides also put the prototype out of step with `tokens.json` (76 and 72).

**Fix:** `.ag-node__title { margin: 0 }`. Then restore `--size-node-tool-h` to 76 and `--size-node-eval-h` to 72 and re-check; the 88 px overrides should become unnecessary.

### 2. Mobile: the prompt input's text overflows its box by 44 px
**blocker** · 390×844 · dock · `shots/vp-390x844.png`

`.ag-input` is `height: 44px` with `display:flex`. At 390 px the label "Ask about Giorgi's work" wraps to three lines: content height **88 px in a 44 px box**, `scrollWidth 351` vs `clientWidth 330`. The text spills above and below the border and collides with the note "Live prompts are off. Pick a recorded run." It is the first thing a phone visitor sees.

**Fix:** stack the label and the note on mobile, or drop the note into the dock foot, and let the input's height come from its content rather than a fixed token.

### 3. Mobile: the whole page renders at 22 % opacity
**blocker** · 390×844 · `.timeline` · `shots/vp-390x844.png`

On mobile the canvas is `display:none` and the step timeline is the only content. Every step is `data-status="idle"` at rest, and `.ag-step[data-status="idle"] { opacity: var(--opacity-dim) }` = 0.22. Measured: all 10 steps at `opacity: 0.22`. Composited, `color-text-muted` at 0.22 over `bg-canvas` gives roughly **1.6:1** — far below any threshold. The mobile page reads as disabled until a run is started.

**Fix:** the dim token is for nodes *outside a running run*. At rest, before any run, nothing should be dimmed. Gate the rule on `.shell[data-run="running"]`.

### 4. 768–1099 px: the camera-control panel sits on top of the dock
**blocker** · 768×1024 · `.proto` over `.ag-dock` · `shots/vp-768x1024.png`

Measured overlap **200 × 70 px**. The panel covers the "Inspect the stack" chip entirely and the left half of the dock note. `.proto` moved to `bottom: var(--space-5)` in the main rule; the mobile reflow only fires below 768 px and the `.dockwrap` left-reserve only fires above 1100 px, so the 768–1099 band has no rule for it at all. One of four primary actions is unreachable by mouse in that band.

**Fix:** extend the `@media (min-width: 1100px)` dock-reserve rule down to 768 px, or move `.proto` into the normal flow below 1100 px.

---

## Major

### 5. One camera move takes 2 700 ms; the token cap is 900 ms
**major** · all desktop viewports · camera

Isolated measurement (camera jumped instantly to a far position, then one `camSetTarget` back to the idle frame, sampled every frame):

| | measured |
|---|---|
| within 5 px of target | 1 700 ms |
| within 1 px | 2 167 ms |
| fully settled | 2 700 ms |
| overshoot frames | 0 |

`--duration-camera: 700ms` and `--duration-camera-settle-cap: 900ms` are both in `:root`, and the code comments claim the spring "settles inside duration-camera-settle-cap". `springCamera: { stiffness: 16, damping: 8, mass: 1 }` gives ω = 4 rad/s; it cannot. The previous spring (stiffness 90) measured 1 215 ms — the rewrite made it **2.2× slower**, and three times its own stated cap. Every run opens with a 1 317 ms pan before anything else happens.

**Fix:** stiffness ≈ 150 with damping = 2√(stiffness·mass) ≈ 24.5 settles a 700 px move inside ~900 ms with no overshoot. Or drive the camera from `--duration-camera` with `ease-standard` and drop the spring; the DS does not grant the camera a spring, only the stage.

### 6. The stage drawer and the camera do not read as one move
**major** · 1440×900 · stage open during a run

Measured at the `data-stage-open="true"` transition (t = 7 186 ms into the ADR run): the drawer's spring reaches its final transform in **447 ms**; the camera travels **218.7 px** over the following **>2 000 ms**, still creeping when the drawer has long since stopped. The panel snaps into place and the world keeps sliding underneath it. This is the same root cause as item 5.

**Fix:** give the camera the drawer's spring (320/28/0.8, settling inside `duration-stage-settle-cap`) for this one move, and start both in the same frame.

### 7. A node changes state 830 ms before its packet reaches it
**major** · all viewports · every memory and tool step · `out-v4-adr-ev-events.json`

Measured from attribute mutations in the ADR run:

| | t |
|---|---|
| `memory_enterprise_ecommerce` → `data-status="active"` | 310 ms |
| its packet gets `data-run="out"` | 491 ms (+181 ms = `afterPill`) |
| packet duration | 650 ms |
| packet would arrive | ≈ 1 141 ms |

The node lights 831 ms before the signal gets there. Same for every tool: `tool_adr_retriever` active at 3 143, packet out at 3 322. `motion.md` says "a step that follows another waits exactly the earlier step's duration" — the causality is inverted, so the packet reads as decoration rather than as the thing that caused the state change. It is the single clearest reason the graph does not feel like a machine.

**Fix:** fire the packet first, change the node's status on the packet's arrival (`afterPill + packet`).

### 8. Denying the contact run leaves the whole interface green and VERIFIED
**major** · 1440×900 · contact run → Deny · `shots/15-denied.png`

After clicking Deny, measured state: agent `data-phase="VERIFIED"`, phase pill text "VERIFIED" (eval green), `#strip-dot` `data-state="verified"`, stage verdict "SCHEMA ✓ · GROUNDING ✓ · TOOL USE ✓ · COMPLETION ✓" in `rgb(16,185,129)`. Only the tool node says DENIED, in `color-text-faint`. The user refused to send a message and every dominant signal on the screen says the run succeeded. This undermines the one story the page most wants to tell.

**Fix:** a denied approval is a terminal state of its own. Phase `DENIED`, strip dot neutral, verdict suppressed.

### 9. The evaluator reports VERIFIED while the run is still awaiting a human
**major** · 1440×900 · contact run, awaiting approval · `shots/13-awaiting-approval.png`

With `data-phase="AWAITING_APPROVAL"` and nothing sent, `eval_engineering_standards` is already `data-status="verified"` and the stage header shows all four checks passed in green. The evaluator has graded an answer that has not been produced. Coral "AWAITING APPROVAL" and green "VERIFIED" are on screen simultaneously, two contradictory signals 400 px apart.

**Fix:** hold the eval result until the approval resolves, or label it explicitly as a pre-send check.

### 10. The command palette opens *behind* the reading view
**major** · 1440×900 · reading view open + ⌘K · `shots/07-palette-over-reading.png`

`.palette` is `z-index: 9`; `.reading` is `z-index: 10`. With a decision open, ⌘K focuses the palette input (verified: `document.activeElement === palette-input`) but the right 880 px of the dialog is covered by the reading panel. `elementFromPoint` at the palette's centre returns `reading__lede`. You can type and you cannot see what you are choosing.

**Fix:** palette above everything (`z-index: 11`), since it is the only true modal.

### 11. Three dead links in the top strip are focusable and clickable
**major** · all desktop viewports · `.ag-strip a`

GitHub, LinkedIn, Resume are `<a href="#" aria-disabled="true">`, measured `tabIndex: 0`, `cursor: pointer`, `color: rgb(139,148,158)` — identical to a live link, with a `:hover` that brightens them to primary. `aria-disabled` on an anchor prevents nothing: clicking navigates to `#`. A Staff engineer's first click on a portfolio is "Resume".

**Fix:** either wire them, or render them as plain text with no hover and no tab stop, or remove them. A disabled Resume link is worse than no Resume link.

### 12. Four pieces of required text fail WCAG AA
**major** · all viewports · measured against the actual composited background

| element | text | size | ratio |
|---|---|---|---|
| `.ag-tag` | `Replay · recorded 2026-11-29`, and every `SAMPLE` tag | 10 px | **2.80:1** |
| `.proto__label` | `Follow`, `Motion` | 10 px | **3.06:1** |
| `.ag-input__note` | `Live prompts are off. Pick a recorded run.` | 11 px | **3.13:1** |
| `.ag-io__line` | `IN —` / `OUT —` | 10 px | **3.21:1** |

All four use `--color-text-faint` (#5a626e), whose own usage note in `tokens.json` reads "Below 4.5:1 on purpose: **never for text a reader needs**". The REPLAY badge and the SAMPLE tags are precisely the text that stops a reader mistaking sample content for real content — they are the honesty mechanism of the whole page, set in the one colour reserved for text nobody has to read.

**Fix:** `color-text-muted` (6.05:1 on surface) for all four. Keep `text-faint` for disabled controls and placeholders only.

### 13. The palette silently drops five of its 45 commands
**major** · 1440×900 · palette, empty query · `shots/05-palette-empty.png`

`paletteFiltered = …slice(0, 40)` with `paletteItems.length === 45`. With an empty query the five hidden items are the last five registered: `Camera: follow`, `Camera: still`, `Camera: off`, `Recenter`, `Resume`. Nothing says the list is truncated. The dock tells the user "⌘K for everything" and the palette then hides every camera command.

**Fix:** show the count, or raise the cap, or sort by kind so each kind's first item survives.

### 14. The palette's selected row is almost invisible
**major** · 1440×900 · palette, keyboard use · `shots/05-palette-empty.png`

Selection is `aria-selected` → `background: var(--color-bg-elevated)` (#181b21) against `--color-bg-surface` (#111317). The two differ by about 7 % lightness — a **1.08:1** surface contrast. The options are not focusable (`aria-activedescendant` pattern), so the DS's 2 px focus ring never appears. The palette is the keyboard-first entry point and arrowing through it gives almost no feedback. There is also no key legend (↑↓ / ⏎ / esc) anywhere.

**Fix:** add a left accent bar or a border on the selected row, and a footer legend.

### 15. "Denied. Nothing was sent; the draft is still here." — the draft is gone
**major** · 1440×900 · contact run → Deny · `shots/16-zoomed-out.png`

After Deny, measured `cf-name`, `cf-email`, `cf-msg` all `""`. The card says the draft was kept; the form is blank. The live region says something different again ("…the draft is still on the stage"), so the same event has two wordings.

**Fix:** repopulate the inputs from `block.draft`, and use one sentence in both places.

### 16. The top strip breaks at 1280 px and below
**major** · 1280×720 and 768×1024 · `.ag-strip` · `shots/vp-1280x720.png`, `shots/vp-768x1024.png`

At 1280: `.ag-strip__uri` measures **32 px tall** — `agent://giorgi-shubitidze` wraps mid-token to "agent://giorgi-" / "shubitidze". `ONLINE · FRA1` wraps. Worst, the mode badge `Replay · recorded 2026-11-29` wraps to two lines inside an `.ag-tag` whose height is fixed at 18 px, so **the text renders outside its own background chip**. At 768 the same badge wraps to three lines. `mono-uri` is a one-line style and a 48 px strip cannot hold two lines of anything.

**Fix:** `white-space: nowrap` on the strip's URI and badge, shorten the badge to `REPLAY · 2026-11-29`, and drop the runtime chip before the badge as the strip narrows.

### 17. The dock and the camera controls stay live over the Agent trace and MCP panels
**major** · 1440×900 · trace / MCP modes · `shots/17-trace.png`, `shots/18-mcp.png`

`.shell:not([data-mode="human"])` hides the stage and the minimap but not `.dockwrap` or `.proto`. Measured in MCP mode: dock `visibility: visible`, proto `visibility: visible`, run chips `tabIndex 0`. The camera panel overlaps the trace rows (#9, #10) and the Cursor card. Clicking a run chip from the MCP tab starts a run on a canvas that is `display:none`.

**Fix:** hide both with the stage, or move the dock into the panels as a narrow bar.

### 18. 35 tab stops before the primary action
**major** · all desktop viewports · keyboard

Enumerated focus order: 3 tabs → 3 dead links → agent → 3 memory nodes → 10 item chips → 4 tools → evaluator → 4 checks → registry/protocol nodes, and only then the dock's run chips. There is no skip link. The ⌘K hint lives in a non-focusable `<span class="ag-kbd">` and in the dock note, both of which a keyboard user reaches last. A keyboard visitor must traverse the entire graph to press "How does he architect enterprise e-commerce?".

**Fix:** put the dock before the canvas in the DOM (it is already positioned absolutely), or give the canvas a single tab stop with arrow-key traversal inside it.

### 19. The four evaluator checks resolve in a single frame
**major** · 1440×900 · any run · `out-v4-adr-ev-events.json`

All four `check_*` nodes flip to `pass`/`fail` at **t = 8 831 ms**, the same millisecond. Only the un-dimming is staggered (8 836 / 8 941 / 9 052 / 9 161 — the 110 ms `stagger` token). So the four verdict marks all appear simultaneously at 22 % opacity and then merely brighten one by one. The "four scored checks" — the centrepiece of the harness story — never reads as four separate judgements.

**Fix:** stagger `data-status` itself, not the opacity.

---

## Minor

### 20. Memory items are marked "lit" 1 071 ms before they become legible
**minor** · any run with memory reads

`data-lit="lit"` is set on the three chips at t = 1 441 ms; `data-dimmed` is removed at 2 512 / 2 621 / 2 732 ms. For over a second each chip wears its cyan accent at `opacity-dim` 0.22. Two-stage reveal of one event.

### 21. `0/0 TOK` is a placeholder for a value that was never measured
**minor** · contact run · stage foot

Measured string: `1020ms · 0/0 TOK · 1 STEPS · stop`. The contact run records no token usage, so the UI prints zeros. "Nothing on screen is invented. A value that has not been measured is left out, never shown as a placeholder" — rule 2 of three. Omit the token segment when `usage` is absent.

### 22. `1 STEPS`
**minor** · contact run · stage foot. Ungrammatical. The same file pluralises blocks correctly (`' block in this run' : ' blocks in this run'`), so the rule exists and was not applied here.

### 23. `stop` leaks a raw API finishReason into the interface
**minor** · contact run · stage foot. A reader cannot tell whether `stop` is good or bad. Either translate it ("completed") or drop it from the human view and keep it in the trace, where it already appears.

### 24. Under reduced motion, wheel zoom and drag-release still animate
**minor** · reduced motion on · canvas

With `data-reduced="true"` the run is correctly instant (1 camera frame, 0 packets, stage snaps). But `panzoom`'s wheel handler writes `camTarget` directly and calls `camRun()`, bypassing `camSetTarget`'s reduced-motion branch: measured **92 spring frames over ~1.5 s** from one wheel notch. Pointer-release inertia (`glide = 0.11`) does the same. `motion.md`: "Under reduced motion: no packets, no heartbeat, no spring, no pulse."

### 25. The REDUCED MOTION toggle misreports OS-level reduced motion
**minor** · `prefers-reduced-motion: reduce` emulated

With the media query matching, `isReduced()` is `true` but the button reads `aria-pressed="false"` and `data-reduced="false"`. The control says motion is on while motion is off, and pressing it twice appears to turn it off but cannot.

### 26. RECENTER announces something it does not do
**minor** · 1440×900 · live region. Measured announcement: "Camera recentred **on the agent**." Measured behaviour: scale 0.574, the fit-everything frame. It does not centre on the agent.

### 27. Three different left edges inside the palette
**minor** · palette · `shots/05-palette-empty.png`, `shots/06-palette-noresults.png`

Input text starts at x 417, list rows at 421 (`.palette__list` 8 px + `.palette__item` 12 px), the empty state at 425 (8 px + 16 px). Three alignments 4 px apart in one 640 px box.

### 28. The palette's last row is sliced in half with no scroll affordance
**minor** · palette, empty query. `max-height: 60vh` cuts "Pure tool functions" through the middle of its text; measured list `scrollHeight 1376` in a `538` box. No fade, no visible scrollbar, no count.

### 29. The reading view's text column is not centred in its panel
**minor** · 1440×900 · reading view · `shots/08-reading-scrolled.png`. Panel 880 px, `.reading__inner` 720 px with `padding: 32px 48px`. Left gutter 48 px, right gutter **112 px**. `max-width` without `margin-inline: auto`.

### 30. `SAMPLE` tags stretch to the full width of the figure cards
**minor** · reading view, figures · `shots/08-reading-scrolled.png`. `.ag-tag` is `display: inline-flex` but `.fig` is a column flex container with default `align-items: stretch`, so each tag becomes a ~266 px grey bar with "SAMPLE" at its left end. It reads as a filled progress bar, not a tag. `align-self: flex-start` fixes it.

### 31. The reading view is modal in appearance and non-modal in fact
**minor** · reading view. No backdrop, no `aria-modal`, no focus trap. The dock chips behind it are clickable; starting a run from there plays it invisibly under the panel.

### 32. Duplicate approve/deny controls, both live
**minor** · contact run awaiting approval · `shots/13-awaiting-approval.png`. One pair in the stage (140 px and 60 px wide) and a second pair on the graph (77 px each). Two primary actions for one decision, 500 px apart.

### 33. "APPROVE AND SEND" wraps to two lines inside a 32 px button
**minor** · graph approval panel. Measured button 77 × 32 px holding 30 px of two-line content. Its sibling "DENY" is one line. The DS gives buttons `label` type on one line.

### 34. The agent node's footer is truncated without a visible ellipsis
**minor** · all viewports. `MODEL: CLAUDE-HAIKU-5-5 · TOOLS 4 READY` measures `scrollWidth 257` in `clientWidth 246`; it renders as "…TOOLS 4 REA". The count of ready tools is the part that gets cut.

### 35. `CLAUDE-HAIKU-5-5` is not a model that exists
**minor** · agent node footer. Rule 2 again: nothing on screen is invented. Either use the real id or drop the model line.

### 36. The dot grid does not move with the world
**minor** · canvas, any pan or zoom. The 24 px radial-gradient grid is on the static `.ag-canvas`; only `.world` is transformed. Dragging slides the nodes across a frozen grid and zooming from 0.16 to 1.25 leaves the dot pitch unchanged. The grid gives no sense of scale and no parallax, which is most of what a dot grid is for.

### 37. Minimum zoom is 4.8× further out than any content
**minor** · canvas · `shots/16-zoomed-out.png`. `minScale: 0.16` against an idle fit of 0.766. At the floor the graph is a 220 × 130 px stamp in an empty field. Nothing is revealed by zooming past the fit.

### 38. The minimap disappears the moment the stage opens
**minor** · 1440×900. `.shell[data-stage-open="true"] .minimap { opacity: 0; visibility: hidden }`. The overview is removed exactly when a third of the graph goes behind a panel. Deliberate, but backwards.

### 39. Trace rows have two different heights because the seq column is too narrow
**minor** · trace panel · `shots/17-trace.png`. `.ag-trace` is `grid-template-columns: 64px 148px 1fr`; `#0 +0ms` fits on one line, `#5 +1180ms` wraps to two. Rows 0–4 render ~77 px tall, rows 5–10 ~59 px, and the event label's baseline shifts between them.

### 40. An empty payload well is drawn for SYNTHESIS-START
**minor** · trace panel. The event has no payload; the cell renders as an empty bordered box rather than being omitted.

### 41. `.ag-dock` renders 640 px wide against a 672 px size token
**minor** · 1440×900 with the stage open. `--size-dock-w: 672px` with `max-width: 100%` inside a wrap narrowed by the stage. "the dock width [is a] `size-*` token. Layout code reads them and holds no numbers of its own" — here the token loses.

### 42. The dock is 16 px off centre
**minor** · 1440×900. `.dockwrap` reserves 264 px on the left (`space-4 * 2 + 232px`) and 232 px on the right, so its centre lands at x 736 against a screen centre of 720. The `232px` is also a hard-coded magic number standing in for `.proto`'s width.

### 43. The approval panel's Deny button is enabled while invisible
**minor** · idle state. Measured: panel `opacity: 0`, `pointer-events: none`, `aria-hidden="true"`; `#btn-deny` `disabled: false` (tabIndex −1, so keyboard is safe). `syncApproveEnabled` disables Approve and never Deny.

### 44. The prompt field is a focusable textbox you cannot type in
**minor** · dock. `role="textbox" aria-disabled="true" tabindex="0"`. It takes a focus ring and does nothing.

### 45. Dead camera controls on mobile
**minor** · 390×844. FOLLOW / STILL / RECENTER are displayed while `.viewport` is `display: none` and `isMobile()` makes every camera function a no-op. Three buttons that cannot affect anything.

### 46. The dock note tells mobile users to press ⌘K
**minor** · 390×844. Measured note: "Four recorded runs. Click any node to inspect it. ⌘K for everything." On mobile there are no nodes, no keyboard shortcut, and `.ag-strip__right` (which carries the ⌘K hint) is `display: none`.

### 47. The stage foot scrolls away with the content
**minor** · 1440×900, long stage content · `shots/16-zoomed-out.png`. `.ag-stage__foot` is the last child of a `flex-column` with `overflow-y: auto`, so the run's telemetry line is only visible at the bottom of the scroll and renders half-cut at the viewport edge. It reads as a cut-off row rather than a footer.

### 48. A camera loop that stops can refuse to restart
**minor** · reproduced once, in a backgrounded tab — **marked as not reliably reproducible**

Observed with `document.visibilityState === "hidden"`: `cam` at (102.8, −46.0, z −0.778), `camTarget` at (0, 0, −1.204), `camRaf === 1`. `camRun()` opens with `if (camRaf) return;`, so nothing can restart the loop except the already-queued frame. It does self-heal when the tab returns, but because `camStep` clamps `dt` to 1/30 s, the camera then *animates* a move that was issued minutes earlier instead of being already settled. I could not reproduce this deterministically, so treat it as a hazard rather than a confirmed defect.

---

## Polish

### 49. Nine different control heights
**polish** · Measured: `.ag-pill` 22, `.ag-tab` 26, `.ag-chip` 32, `.ag-btn` 32, `.proto button` 22, `.ag-kbd` 20, `.ag-tag` 18, `.stage__close` 28, `.ag-input` 44, `.ag-itemchip` 40. Six of those sit within 40 px of each other in the top strip and the dock. There is no control-height rhythm, and it is the main reason the chrome reads as assembled rather than designed.

### 50. Spacing off the 4/8/12/16/24/32/48 scale
**polish** · Rendered values not on the scale: `6px` horizontal padding on `.ag-tag` (×5) and `.ag-kbd`; `2px` padding and gap on `.ag-tabs` (×3) and `.ag-check` (×4); `1px` gap on `.ag-io` (×4) and `.ag-itemchip` (×10); `1px` vertical padding on `.ag-btn` and `.stage__close`; `108px` (12vh) palette offset; `120px` reading-view bottom padding. `11px` and `19px` left paddings are derived from the accent bar and are defensible.

### 51. Three radii outside the five tokens
**polish** · Rendered radii: 1, 2, **4**, **6**, **8**, **10**, **12**, 50 %, **999**. The 6 px on `.ag-tab` and the 2 px on `.ag-node__accent` and `.wf__bar` have no token.

### 52. An invented ninth type style
**polish** · `.ag-node--eval .ag-node__telemetry { font-size: 10px }` with the comment `/* DS gap (P7) */`. The DS says "Use the eight styles only". A 10 px telemetry line is a ninth.

### 53. `color-text-faint` prose in cards
**polish** · The `COST · …` lines in the ADR cards are a full sentence set in `mono-telemetry` 11 px muted, directly under 15 px sans body. Measured prose in a measurement style.

### 54. The verdict string mixes two registers
**polish** · failing run. `SCHEMA ✓ · GROUNDING ✗ · TOOL USE ✓ · COMPLETION ✓ · cited [adr-009], which no tool returned` — capitalised state badges and a lowercase sentence fragment in one 11 px mono line, wrapping to two lines in the stage header.

### 55. Coral without its icon in the stage verdict
**polish** · failing run · `shots/04-eval-failed-1440.png`. `#stage-verdict` goes `--color-signal-error` with no triangle. "Never coral alone." The node's telemetry does get `ICON_TRI`; the stage's does not. The same line also paints the three *passing* checks coral.

### 56. The same verdict string in three places at once
**polish** · stage header, evaluator node telemetry, and the four check nodes all carry it simultaneously.

### 57. 73 % of attribute writes are redundant
**polish** · Measured over one ADR run: **546 attribute mutations, 149 of which changed a value** — `render()` rewrites every node's `data-status`, `data-lit` and `data-dimmed` on every event. Not visible at 38 nodes on this machine, but it is avoidable work landing in the same frames as the camera spring.

### 58. The hover peek is richer than the accessible name
**polish** · `search_adrs { query?, tag?, limit=3 }` in the peek (correctly placed above the node, no overlap) against `tool://adr-retriever` as the node's `aria-label`. The peek is `aria-hidden`, so screen-reader users get the poorer string.

### 59. RECENTER is styled as a third segment of a two-state toggle
**polish** · `.proto`. FOLLOW and STILL carry `aria-pressed`; RECENTER sits beside them with identical styling and no pressed state. REDUCED MOTION (a toggle) and 1× / 0.5× (a segmented pair) share the second row with no separation. Three control types, one undifferentiated strip.

### 60. "Flag spelling not verified against the client."
**polish** · MCP panel. Two Copy buttons sit next to admissions that the thing being copied may be wrong. Honest, but on a page aimed at Staff engineers an unverified command is worse than no command.

### 61. `.ag-table td:last-child` is muted
**polish** · MCP tools table. INPUT renders primary and RETURNS muted, for no reason either column earns.

---

## Camera measurements

All at 1440 × 900, rAF 60 Hz, sampled in `writeCam` every frame. A "reversal" is a sign change in per-frame Δx, Δy or Δscale above the noise floor (0.08 px / 4e-5). Full traces in `out-*-raw.json`.

### Current build (`d7cc1921`) — FOLLOW

| run | frames | camera active | rev X | rev Y | rev scale | max step px/frame | scale range | move segments |
|---|---|---|---|---|---|---|---|---|
| adr-run | 149 | 1 316 ms | 0 | 0 | 0 | 5.39 | 0.766 → 0.766 | `17–1333` |
| harness-run | 151 | 716 ms | 1 | 0 | 0 | 1.01 | 0.5746 → 0.5737 | `7800–8516` |
| stack-run | 149 | 1 317 ms | 0 | 0 | 0 | 5.38 | 0.766 → 0.766 | `17–1333` |
| contact-run | 152 | 1 367 ms | 0 | 0 | 0 | 6.39 | 0.766 → 0.766 | `17–1384` |

### Current build — STILL

| run | frames | camera active |
|---|---|---|
| adr-run | 0 | 0 ms |
| stack-run | 0 | 0 ms |

The camera never moves in STILL, as intended.

### Isolated single move

| | current (k=16, c=8) | previous (k=90, c=19) | token cap |
|---|---|---|---|
| within 5 px | 1 700 ms | 765 ms | — |
| within 1 px | 2 167 ms | 965 ms | — |
| settled | **2 700 ms** | 1 215 ms | **900 ms** |
| overshoot frames | 0 | 0 | — |
| max step | 14.8 px | 48.0 px | — |

### Stage opening vs camera

| | measured |
|---|---|
| stage `data-stage-open="true"` | t = 7 186 ms |
| drawer spring settled | +447 ms |
| camera path travelled around the opening | 218.7 px |
| camera still moving at | +2 000 ms and beyond |
| camera max step in that window | 5.38 px/frame |

### Packet vs state change (ADR run)

| event | t |
|---|---|
| run starts, everything dims | 8 ms |
| memory node → `active` | 310 ms |
| its packet departs | 491 ms |
| packet would arrive (650 ms travel) | ≈ 1 141 ms |
| **node leads its packet's arrival by** | **831 ms** |
| memory → `done`, 3 chips → `lit` | 1 441 ms |
| those chips un-dim | 2 512 / 2 621 / 2 732 ms |
| tool → `active` | 3 143 ms; packet 3 322 ms |
| output → `active` | 6 513 ms |
| stage opens | 7 164 ms (+651 ms) |
| all four checks resolve | 8 831 ms (same frame) |
| checks un-dim | 8 836 / 8 941 / 9 052 / 9 161 ms |
| `data-run="finished"` | 9 573 ms |

### Observed vs recorded run length

| run | recorded `atMs` | observed wall clock | ratio |
|---|---|---|---|
| adr-run | 2 360 ms | 9 567 ms | 4.05× |
| harness-run | 2 200 ms | 9 385 ms | 4.27× |
| stack-run | 2 180 ms | 7 803 ms | 3.58× |
| contact-run | 1 020 ms | — (pauses for approval) | — |

### Pre-rewrite build (21:01 snapshot), for reference

The older FRAME/TRACK camera, measured on the same runs before the rewrite:

| mode | run | rev X | rev Y | rev scale | max step | scale range |
|---|---|---|---|---|---|---|
| FRAME | adr | 3 | 3 | 1 | 36.7–47.4 px | 0.46 → 1.00 → 0.45 |
| FRAME | harness | 4 | 4 | 2 | 36.4 px | 0.46 → 1.00 |
| FRAME | stack | 3 | 3 | 1 | 36.9 px | 0.45 → 1.00 |
| FRAME | contact | 1 | 1 | 1 | 36.7 px | 0.45 → 1.00 |
| TRACK | adr | **7** | **11** | **9** | 37.2 px | 0.46 → 1.00 |
| TRACK | harness | **8** | **12** | **10** | 36.4 px | 0.46 → 1.00 |
| TRACK | stack | **7** | **11** | **9** | 36.7 px | 0.45 → 1.00 |
| TRACK | contact | 3 | 3 | 3 | 36.9 px | 0.45 → 1.00 |

The owner's "camera jumps right and left" was a fair description of both: FRAME reversed 1–4 times per axis and slammed from the 0.46 overview to the 1.0 zoom ceiling in ~520 ms at up to 47 px/frame; TRACK reversed up to twelve times because it chased each packet out and was then yanked back by the expanding frame, with rest gaps as short as **17 ms** between a deceleration to zero and the next acceleration. Both also exceeded the 900 ms settle cap on most segments.

The rewrite fixes the reversals completely (0–1 per run, max step down from 47 px to 5–6 px) by making the camera almost stationary. The cost is item 5: a single move now takes three times its own cap, and item 6: the camera can no longer keep up with the stage it is supposed to accompany. The problem has moved from jerk to lag, not been solved.

---

## Design judgement

**Where the hierarchy is weak.** At rest, 1440 × 900, the graph is drawn at scale 0.766: every node title renders at 10 px, every URI at 9 px, every telemetry line at 8 px — and, because of item 1, the URI and telemetry are a 2–10 px sliver anyway. The first impression is a diagram of grey rectangles with no legible content. The idle view has no answer to "what am I looking at"; it fits the whole world because that is what a `camForBox` does, not because the whole world is what a first-time reader needs. A first view framed on the agent and its three memory clusters at scale 1.0, with the rest implied at the edges, would say far more.

**Where the screen is too busy.** The top-left to bottom-right diagonal carries seven zone labels, 38 nodes, 10 item chips, four check nodes, three protocol nodes, a registry node, brackets around all of them, and a 24 px dot grid behind the lot. Every one of those is drawn with the same weight of hairline in the same `border-subtle`. There is no visual ranking between a memory cluster and a protocol node, so the eye has nothing to start from. The zone brackets in particular cost a lot of ink and tell the reader something the labels already said.

**Where the screen is too empty.** At 768 × 1024 the graph occupies y 240–640 of a 976 px canvas: roughly 200 px of empty grid above and 180 px below. At 1280 × 720 the lower-left quadrant is entirely empty. The camera fits by the constraining axis and leaves the other unfilled, so on any aspect ratio that is not the content's, a third of the screen is dot grid.

**Where an interaction is discoverable only by accident.** Double-click to frame a node is advertised nowhere. The hover peek has a 260 ms delay and no cursor change to promise it. The reading view can only be reached by finding a "Read" button inside a card inside the stage inside a run; the palette lists the decisions directly but hides the camera commands behind a 40-item cap (item 13). `Esc` ordering is correct and well thought out, and nothing says it exists. The whole explore layer is good work that most visitors will never find.

**What a Staff engineer would find gimmicky.** Three things.

1. *The replay is four times slower than the telemetry it displays.* The stage says `2360ms · 3120/412 TOK · 2 STEPS` while the visitor watches for 9.6 seconds. The one audience this page is for will notice that the number and the experience disagree by 4×, and will conclude the number is theatre. Either pace the replay at its recorded speed or say plainly that the playback is slowed.
2. *The run waterfall with one zero-width bar.* In the contact run the block renders a single 2 px tick (`call +180ms · result +180ms`) under the heading "One bar per tool call, placed and sized by the events' own offsets". A chart of one datum with no duration is a chart defending itself.
3. *The packets.* Because of item 7 they arrive after the thing they were supposed to cause. Once a reader notices that the dot is late, the whole graph stops being a machine and becomes an animation of a machine. This is the single highest-leverage fix in the document.

Set against that, three things are genuinely good and should not be touched: the refusal to invent values (the empty `IN —` / `OUT —` lines, "Not verified against the client", the SAMPLE tags) is unusual and credible; the Agent trace tab, which shows the exact events the UI is derived from, is the most convincing thing on the page; and `Esc` ordering, the live region announcements and the OS-level reduced-motion path are all correct, which is rare.

### The five changes that would most raise the quality

1. **`.ag-node__title { margin: 0 }`.** One line. It restores the URI and telemetry on 13 nodes and makes the graph legible for the first time. Nothing else on this list matters until this is done.
2. **Make the packet cause the state change.** Fire the packet, then flip the node on its arrival. Stagger the four evaluator checks the same way. This is the difference between a diagram that animates and an instrument that reports.
3. **Fix the camera's settle time, don't fix it by removing motion.** Stiffness ≈ 150 with critical damping lands a 700 px move inside the 900 ms the tokens already promise, with no overshoot and no reversals. Then give the stage-open move the drawer's own spring so the two arrive together. The current build traded a jumpy camera for a camera that lags its own panel by 1.5 seconds.
4. **Raise the four `text-faint` strings to `text-muted` and give the chrome one control height.** The REPLAY badge and the SAMPLE tags carry the page's honesty and currently sit at 2.8:1; the strip holds six different pill heights within 40 px of each other. Both are cheap and both are what "polished" actually means.
5. **Give the resting view a point of view.** Open framed on the agent and its memory at a scale where the text is readable, let the reader zoom out to the whole world rather than starting there, and either wire the three strip links or remove them. The first five seconds currently show an unreadable grey diagram and three links that do nothing.

---

## Not tested

- Video capture: `ffmpeg` is not installed on this machine, so `agent-browser record` could not run. Motion evidence is per-frame transform sampling plus timed screenshot sequences (`shots/seq-1…12.png`) rather than clips.
- Real touch input on 390 × 844 — the viewport was emulated, pointer events were synthetic.
- The TRACK and OFF camera modes, which were removed from the build mid-audit.
- `prefers-reduced-motion` combined with the manual toggle in both orders beyond the single combination reported in item 25.
- Item 48 (stalled camera loop) was seen once and could not be reproduced on demand.

---

# Re-audit of version 5

**File:** same path. sha256 `08016487fa0d0207…`, 194 986 bytes, mtime 22:08:02 (v4 was `d7cc1921…`, 184 958 bytes). Stable throughout this pass — hash re-checked at the end.
**Method:** as before — bare `<!doctype html>` wrapper, fresh local static server on a new free port, headless Chromium via `agent-browser`, my own per-frame sampling. Screenshots `shots/v5-*.png`, events `v5-adr-events.json`.

## Counts

**43 verified fixed · 11 still present · 3 changed but wrong · 2 new · 2 not re-checked** (61 original items + 2 regressions).

Of the author's claims: 52 fixed is close — I confirm 43 outright and accept 5 more as deliberate design positions, which is 48. Of the 4 called "not reproducible", **item 24 reproduces** (54 spring frames from one wheel notch under reduced motion); 5 and 37 are genuinely fixed rather than unreproducible; 48 I could not reproduce either and agree it should be closed.

## Verified fixed (43)

1 · 2 · 3 · 4 · 6 · 7 · 10 · 11 · 12 · 13 · 14 · 15 · 16 · 17 · 18 · 19 · 20 · 21 · 22 · 23 · 26 · 27 · 29 · 30 · 31 · 33 · 34 · 35 · 37 · 41 · 42 · 43 · 44 · 45 · 46 · 52 · 53 · 54 · 56 · 57 · 58 · 59 · 61.

Item 5 is a borderline pass and is listed under "changed but wrong" below only for the discrepancy in the reported number, not the behaviour.

Re-measured numbers:

| what | v3/v4 | v5 measured | author's claim | token |
|---|---|---|---|---|
| node lines under their line-height | 11 of 14 URIs at 2–10 px | **0 of 64 lines** | 0 of 71 | — |
| `.ag-node__title` margin | `13px 0` | **`0px`** | — | — |
| packet out → node active | **−180 ms** (node first) | **+651 ms** | +648 ms | packet 650 ms |
| eval checks resolve | all in 1 frame | **8844 / 8950 / 9060 / 9170 ms** | — | stagger 110 ms |
| memory chips lit | all in 1 frame | **2514 / 2625 / 2729 ms** | — | stagger 110 ms |
| stage drawer settle | 447 ms | **462 ms** | 443 ms | cap 1000 ms |
| graph shift settle | >2000 ms | **666 ms** | 334 ms | cap 900 ms |
| isolated camera move | 2700 ms | **905 ms** (to 5 px 555, to 1 px 721) | 539 ms | cap 900 ms |
| camera overshoot | 0 | **0** | — | — |
| lowest text contrast | 2.80:1 | **5.61:1** (`.ag-tag`); none below 4.5 | 5.6–6.4 | ≥4.5 |
| tab stops to first run chip | 35 | **1** (skip link present) | — | — |
| redundant attribute writes | 397 of 546 | **20 of 155** | — | — |
| 390 px prompt input | 88 px content in 44 px box | **22 px in 56 px**, no overflow | — | — |
| 390 px timeline opacity | 0.22 | **1** | — | — |
| 768 / 1024 `.proto` × dock overlap | 200×70 px | **none** | — | — |
| palette vs reading z-index | 9 < 10 | **60 > 50** | — | — |
| palette items shown | 40 of 45, silent | **44 of 44**, with a count and a key legend | — | — |

Camera per run at 1440×900, FOLLOW:

| run | frames | camera active | rev X / Y / scale | max step px/frame | scale |
|---|---|---|---|---|---|
| adr-run | 54 | 667 ms | 1 / 0 / 0 | 24.7 | 0.817 → 0.689 |
| harness-run | 54 | 667 ms | 1 / 0 / 0 | 24.7 | 0.817 → 0.689 |
| stack-run | 54 | 667 ms | 1 / 0 / 0 | 24.8 | 0.817 → 0.689 |
| contact-run | 31 | 299 ms | 0 / 0 / 0 | 34.4 | 0.817 (no zoom) |
| adr → harness switched at 3 s | — | 666 ms | 1 / 0 / 0 | 25.0 | — |

One deliberate move per run, inside the 900 ms cap, no reversal chains, no stray packets and no stuck `data-dimmed` after a mid-run switch. `minScale` is now 0.45 (was 0.16), so the camera can no longer be lost in empty grid. `springCamera` is `{150, 24.4949, 1}` — damping is exactly 2√(k·m), critically damped, and it measures so.

## Still present (11)

- **24 — reduced motion does not stop the wheel spring.** Claimed not reproducible; measured **54 camera frames over ~1.5 s** from a single `wheel` event with `data-reduced="true"`. The full run under reduced motion is correct (1 camera frame, 0 packets), so the leak is only `panzoom`'s wheel/inertia path, which writes `camTarget` directly and calls `camRun()` instead of going through `camSetTarget`.
- **36 — the dot grid still does not move with the world** (`background-size: 24px 24px` on the static `.ag-canvas`). Deliberate per the author; accepted.
- **38 — the minimap still disappears when the stage opens** (`visibility: hidden`, opacity 0), though it now repositions to x 704, clear of the stage, before hiding.
- **39 — trace rows still have three heights** (45 / 59 / 77 px); the 64 px seq column still wraps on 4 of 9 rows.
- **40 — one empty payload well** is still drawn for `SYNTHESIS-START`.
- **47 — the stage footer still scrolls away.** `position: static`; measured `footVisibleInViewport: false` with the stage scrolled.
- **49 — seven distinct control heights** (18 / 20 / 24 / 24 / 26 / 32 / 44), down from nine. Improved, not resolved.
- **50, 51 — three off-scale radii (1, 2, 6 px) and the off-scale paddings** remain. Deliberate per the author; accepted.
- **32 — approve/deny still duplicated** on the node and the card. Deliberate; accepted.
- **60 — the unverified-snippet notices** remain beside the Copy buttons. Deliberate; accepted.

## Changed but wrong (3)

- **1 (narrower scope) — the four evaluator check nodes still clip their detail text.** The URI and telemetry fix is complete and clean, but `.ag-check__detail` measures `scrollHeight 28–42 px` in `clientHeight 22 px` on all four checks, cut mid-line with no ellipsis: `check_grounding` holds 42 px of text ("cited [adr-009], which no tool returned") in 22 px. The author's "71 lines, none under its line height" test passes here because a 2-line `-webkit-line-clamp` is not shorter than one line-height — it is the *box* that is too short. Either raise `--size-node-check-h` or clamp to one line with an ellipsis.
- **8 (partial) — a denied run still shows a four-tick pass verdict.** The important half is fixed: phase `IDLE`, pill `IDLE`, strip dot `idle`, tool `denied`, nothing green. But `#stage-verdict` still reads `SCHEMA ✓ · GROUNDING ✓ · TOOL USE ✓ · COMPLETION ✓` above a card saying nothing was sent. Clear the verdict on a denial.
- **55 — the coral was removed instead of the triangle being added.** On the failing run the verdict now measures `rgb(139,148,158)` with `hasIcon: false`, on both `#stage-verdict` and the evaluator node's telemetry. The old fault was coral without an icon; the new state is a failure with neither colour nor icon — a single `✗` among three `✓` at 11 px muted is now the only signal that the run failed. The DS asks for coral **and** the triangle, not neither.

## New (2)

- **N1 — zero gap between the parts of a memory row in the stage card.** The new `.topo__row` block renders `adr` / title / `adr-003` butted edge to edge: measured kind ends at x 981 and the title starts at x 981; the title ends at 1276 and the id starts at 1276. On screen: `adrTools are pure functions over a validated registryadr-003`. The inspector's own `.inspect-row` is correctly spaced (76 px kind column, gaps), so only the run-stage variant is affected. `shots/v5-rest-1440.png`. **major**
- **N2 — the Answer node is 82 % hidden behind the stage it produced.** With the stage open at 1440×900, measured coverage: `output_answer` 82 %, `proto_markdown` 49 %. In v4 the camera zoomed from 0.766 to 0.574 to clear the panel; in v5 it holds its frame and the panel simply covers the node whose output the panel is showing. Holding the camera still was the right call, but the resting frame needs to reserve the stage's 520 px. **minor**

## Not re-checked (2)

Items 28 (the palette's last row sliced at the scroll edge) and 48 (the stalled camera rAF, which I could not reproduce in v4 either and agree should be closed).

## Does the run read clearly now?

Yes, and the difference is not marginal. With the packet now arriving 651 ms before its node lights rather than 831 ms after it, the graph finally reads as cause and effect: the dot leaves the agent, reaches the cluster, the cluster turns cyan, its items light one after another 110 ms apart, the result travels back. The camera makes one 667 ms move at the start and then holds, so your eye stays where you put it and the stage arrives 462 ms after you ask for it with the graph settling 200 ms behind it — close enough to read as one gesture rather than two. Three things still break the spell. The 2 360 ms recorded run still takes about 9.5 s of wall clock, so the telemetry line and the stopwatch disagree by four times, and a Staff engineer will believe the stopwatch. The Answer node — the one the whole run is building toward — lights up and is then covered by the panel it just produced, which is the one moment where the camera's new stillness costs more than it saves. And the failing run now ends with no colour and no icon at all, so the single state the design most wants to be honest about is the quietest thing on the screen. Fix those three and the motion is done.
