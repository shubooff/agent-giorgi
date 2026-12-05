# 03 — Replay, drawer and contact

Scope: what drives a run and what the visitor does with the page — the run sources, the replay player and the REPLAY badge, the ask box with its slash commands, the chips and the tool cards as controls, the drawer and its four tabs, the accessible run log, contact's draft, approve and deny, and the test-only fixture states. Spec 02 owns the page's regions, the run state, the reducer, the selectors, the pacer and the timeline; spec 05 owns the MCP data contract; spec 04 owns the live endpoint.

Serves: **U-4** replay player and named states (with spec 02's pacer), **U-7** drawer and Answer tab, **U-8** Trace tab and accessible run log, **U-9** ask box, chips and slash commands, **U-12** MCP and Colophon tabs, **U-13** contact draft, approve and deny, and the replay half of **S-6** recorded traces. **S-5** replaced the contact mock of section 8.4 (D-066).

Relies on: **D-005** (recorded traces, labelled, gaps capped), **D-006** and **D-018** as amended by **D-029** (`draft_contact` only drafts; `POST /api/contact` is the only sender; the events after `run-finish`), **D-007** (one prompt, one run), **D-013** as amended by **D-031** (launch is recorded runs plus contact; with live off the ask box takes slash commands only), **D-016** (sample content), **D-021** and **D-022** as amended by **D-032** (named fixture states, test-only routes, the 24 boards), **D-027** (the drawer and its tabs), **D-030** (the gate), **D-035** (the version tag), **D-043** (a play's own `runId`; `env.ts` is server only; `/e2e/states` plays its fixtures).

Durations and easings are named by their token (rule 8); figures quoted are v18's and spec 07 owns the values. Attributes are spec 02 §2's and no others.

## 1. Run sources

Everything here consumes `AgentEvent`s and nothing else. Three sources feed **one union** (rule 4); each parses every event with `AgentEventSchema`, counts a value that fails to parse instead of passing it on, and hands each valid event to spec 02's pacer, which calls `apply`.

| Source | Produces | Started by |
|---|---|---|
| `playTrace(trace)` | a recorded run from `traces/<queryId>.json` (S-6), or an MCP trace (section 5.4) | a suggestion, follow-up or start chip, a tool card, `/whoami`, `Replay an MCP call` |
| `contactSequence(config)` | the scripted contact run of section 8.1, built in code from the real gate, tool and evaluator when `/` prerenders, in every build, and handed to `RunPlayer` as a trace (#174) | the `draft_contact` tool card, the contact chip and `Start again` |
| `liveSource(response)` | events parsed from `/api/agent`'s stream (spec 04) | the ask box, only once live mode is on (milestone Y) |

**A featured query plays its recording** (S-6, D-074): `traces/<queryId>.json`, written by `pnpm trace:record` (spec 04 §9). The route handler `src/app/traces/[queryId]/route.ts` serves each file as JSON; it is prerendered at build time for every featured query that has a file (`generateStaticParams`, `dynamicParams = false`), reads the file on the server only (`src/lib/replay/trace-file.ts`, which fails the build on an invalid file or a `queryId` that is not its name), and answers 404 for any other id. `querySource` (`src/lib/replay/query-source.ts`) fetches `/traces/<queryId>` when the query is played, so no trace is in the page's first load or its client bundle. A 404 makes the source fail, and the loader's `run-error` reads `trace '<queryId>' could not be loaded: no recorded run yet`: nothing plays in a query's place (D-031). In a build made with `NEXT_PUBLIC_E2E=1`, a query a fixture covers plays the fixture instead: the table is `QUERY_FIXTURES` in `src/lib/replay/state-presets.ts` (`fit` → `fit-run`, `mcp-skills` → `mcp-run`), which `page.tsx` hands to `RunPlayer` only in that build (rule 19, section 9.4), so the browser suite's assertions stay pinned to runs a re-recording does not move; every other query plays its recording there too. The controls reach the player through `usePlayQuery()` (a query id) and `usePlayTrace()` (a trace in hand); each start takes a ticket, so a query whose trace is still loading when a newer start is made plays nothing. **The contact query is the exception** (#174): it has no entry in `QUERY_FIXTURES` and loads nothing. `page.tsx` runs `contactSequence(registry.config)` as it prerenders and passes the trace as `RunPlayer`'s `contactRun` prop, in every build, and `playQuery` plays that trace at once for the query it names, with the badge's `scripted` envelope (section 2).

Only the REPLAY badge reads which source ran. In a contact run the browser emits up to two more events after the source has finished, `approval-response` and then the call's `tool-result` or `tool-error` (section 8, D-018); they go through `apply` directly, because they are the visitor's own actions and have no recorded gap to pace. The approval module holds the second for `approval-response`'s cost, so its ticket waits for the call ticket (section 8.3, D-057).

## 2. The replay player and the badge

`src/lib/replay/player.ts`, with the loader in `src/lib/replay/load.ts`. The interface carries over from the archived player (`archive/batch-m1`):

```
createPlayer(opts: {
  apply: (event: AgentEvent) => void
  signal?: AbortSignal
  pauseAt?: number | 'last'     // stop after emitting this event index (section 9)
  pacer?: Pacer                 // spec 02 §10; default: the table for this width and motion setting
}): {
  play(trace: Trace): Promise<'finished' | 'cancelled' | 'paused'>
  cancel(): void
}
```

- **Pacing is the pacer's** (spec 02 §10.1): recorded gaps capped at about 1.2 s (D-005), never shorter than the previous event's cost. The Trace tab and the timeline still show the recorded `atMs`.
- **Restart.** Calling `play` again supersedes the current run: it resolves `'cancelled'` and the new one starts at index 0 with its own `runId`, which the reducer treats as a fresh run. A chip clicked during a run, or during a pending approval, is exactly this path; a pending approval is abandoned with nothing sent.
- **Each play is its own run** (D-043). The player stamps a play number on the `run-start`'s `runId` (`fit-1` becomes `fit-1#3`, cut to the schema's 64 characters), counted once per page load across every player, so the same trace played twice, or restarted mid-run, reaches the reducer with a new `runId` and resets the board. No other field of any event changes.
- **Cancel** emits nothing further, ends the pending wait at once (spec 02 §10.1: no timer of a cancelled run is left), and leaves the store where the run reached; a superseded `play` resolves `'cancelled'` without waiting out its timer. There is no synthetic `run-error` for a cancel. `RunPlayer` cancels its player when it unmounts, so a run in flight never writes to a store the page has left.
- **Timer** is `setTimeout`, not `requestAnimationFrame`, so a background tab keeps playing and a test that switches focus does not stall.
- **The loader** parses a file through `TraceSchema` and answers `{ ok: true, trace }` or `{ ok: false, message }`; a failure is a value, never a throw. `runErrorEvent(message, runId?)` turns it into a `run-error`. Each trace is its own lazily fetched file, so nothing is in the first load.
- **A query that cannot be loaded is a run of its own** (D-049). `RunPlayer.playQuery` cancels the player and applies `runErrorEvent(message, ownRunId(queryId))`: `ownRunId` takes the next number of the same count the plays stamp (`projects#4`), so the failure never repeats a play's `runId`. The reducer takes a `run-error` with another `runId` in any status, the end of a run included, as a fresh run that ends in `error` at once (spec 02 §6). So a chip, follow-up, tool card or `/whoami` whose query has no recording, clicked after a run has finished or failed, replaces that run's board with the loader's message on the think line, the drawer's status line and the Answer tab, exactly as it does before any run. The state route's failures (section 9) apply `runErrorEvent(message)` without a `runId`, which the reducer takes while idle.

**The badge** (`ReplayBadge`, `data-part="replay-badge"`) is the only component that reads `RunState.mode` and the trace's envelope (rule 4). It is visible at every width.

| What is playing | Badge |
|---|---|
| nothing yet | `REPLAY` |
| a recorded trace | `REPLAY · recorded <recordedAt>` — the date is a field of the trace's envelope |
| a hand-written trace (`sample: true` in its envelope) | `REPLAY · sample run`; it never claims a date (D-016 applied to runs) |
| the scripted contact sequence | `REPLAY · scripted` |
| a fixture under the state route | `REPLAY · fixture <name>` |
| a live run | `LIVE` |

The envelope (recording date, sample flag, fixture name) is not run state: it travels in a small client context, `src/components/shell/trace-meta.ts`, which the player writes and the badge reads.

## 3. The ask box

`src/components/ask/AskBox.tsx`, a client island inside the server-rendered `<form>` (spec 02 §1). Without JavaScript the form says the box needs JavaScript and links to `/resume`. The server's form is `method="dialog"` with no `action`: outside a `<dialog>` a submission of that method ends without a request, so before `AskBox` takes the form over, and always without JavaScript, `Enter` neither leaves the page nor drops the text (D-041). Nothing the form could send has a server to answer it while live questions are off (D-031).

### 3.1 Typing

- One `<input>` with `maxlength` from `config.model.promptMax` (300), a visible label for assistive technology, and the placeholder from the config. The submit button is labelled `Ask`.
- The text is UI state (`askText` in the UI store, spec 02 §9.2). While no run is in progress, the gate card shows it as `N chars`, or `command` when it starts with `/`, leading spaces aside, by the same `isCommandText` the box uses (spec 02 §7.3). **The context card "This question" is not updated while typing**: its line comes only from `context-ready`.
- Typing `/` as the first character swaps the suggestion chips for the command chips, filtered by what has been typed (section 3.3). Clearing the leading `/` brings the suggestion chips back.

### 3.2 Submitting

- **Live mode off** (`config.features.livePrompts` is `false`, the launch state, D-031): text that starts with `/` runs a command (section 3.3). Any other text runs nothing: no model call, no recorded run in its place. The box keeps the text and shows the config's message (`ui.ask.liveOff`) under it — that live questions are off, that `/` lists the commands and that the chips play recorded runs — as a hint linked by `aria-describedby` and announced once through the live region (section 7.2). The hint goes when the box changes. The announcement is U-8's, which fills the live region (D-047). A free question is never answered from a "closest" recorded run.
- **Live mode on** (milestone Y, Y-2): until Y-2 the ask box does not read `livePrompts`, and a question shows the hint whatever the flag, because nothing answers it yet (D-047). Then the text is posted to `/api/agent` as `{ prompt }` and the response feeds `liveSource` (spec 04). Until then nothing in this spec reaches `/api/agent`.
- An empty or whitespace-only box submits nothing.

### 3.3 Slash commands

The commands are the config's list, in this order, each with a one-line caption:

| Command | Does | Needs a model |
|---|---|---|
| `/whoami` | plays the recorded about run (its featured query id is in the config) | no |
| `/stack` | opens the drawer on the Colophon tab | no |
| `/rules` | opens the Colophon tab and moves focus to its house-rules heading, which is scrolled into view | no |
| `/replay` | replays the boot sequence (spec 02 §12) by calling the UI store's `requestBoot()`; the overlay refuses while a run is in progress | no |
| `/help` | shows every command chip and keeps focus in the box | no |

- **Matching** is case-insensitive on the first word; anything after a space is ignored. An exact command runs. Otherwise a **unique prefix** runs its command (`/wh` runs `/whoami`). A prefix that matches several, or none, runs nothing: the box keeps its text, and the gate's verdict slot reads `unknown · try /help` until the box changes (`askUnknown`, UI state, shown only while no run is in progress). v18 cleared the box; keeping it lets the visitor correct a typo (D-047). The pure rules are `src/lib/ui/ask.ts`.
- A command that ran clears the box, restores the suggestion chips and moves focus to the box, so a command chip the clear removes does not take focus with it; `/stack` and `/rules` then move it into the drawer.
- `/whoami` plays its query through `usePlayQuery()` (section 1). `/stack` and `/rules` call `requestDrawer(tab, anchor)` (spec 02 §9.2); the drawer's island opens the drawer as the visitor's own open, so focus moves to the tab and `Esc` or the toggle returns it to the box, then focuses the element whose id is the anchor and scrolls it into view. `/rules`'s anchor is the Colophon's house-rules heading, `h3#rules` (section 5.5); an anchor a panel does not have leaves focus on the tab. `/replay` calls `requestBoot()` unless the run is `running` or `awaiting-approval`; the box clears either way. `/help` shows every command chip with an empty box until the box changes.
- Command chips (`data-command`) are buttons that run their command, with the command in mono and its caption faint after it (v18's `.chip--cmd`). The caption is an inline block, so the accessible name reads `/whoami who Giorgi is` as two words. On phones their captions are hidden and they are **not** capped at three.

### 3.4 Keys

- **`/`** anywhere outside a text field (and with no Control, Meta or Alt held; Shift is allowed, because `/` is Shift+7 on a German layout) focuses the ask box **and the slash arrives in it**: the box's value then starts with `/` and the command chips show. v18 swallows the character (spec 02 §13.19). While the boot overlay is showing, the first key both skips the boot and does its own work: the overlay's listener never calls `preventDefault()`, so the ask box's `/` handler still acts on it and the boot never consumes a key (spec 02 §12, D-048, which settles this against D-047's reading).
- **`Esc`**, one step at a time: in the ask box it blurs the box; otherwise, while an approval is pending, it does nothing (section 8.2); otherwise, on desktop and tablet, it closes the open drawer (section 5.1). On a phone the drawer has no closed state, so `Esc` there does nothing more.
- **`Enter`** in the box submits.

## 4. Chips and tool cards as controls

- **Suggestion chips** (`data-chip-id`) sit under the ask box: one per featured query the config marks as a suggestion, in config order. **Follow-up chips** appear under an answer, from the featured query's own `followUps` in the config. **Start chips** are in the welcome pane (section 5.2). All three play `traces/<queryId>.json` through the player (section 1); a click always starts that run, restarting any run in progress (section 2). The chips in the drawer's panels are rendered without handlers, by the server or by the answer's views, and the drawer's island plays the query of any `[data-chip-id]` clicked inside them. A run-start replaces what the panels show, so when focus is inside them (the chip that started the run) it moves to the selected tab first (D-047).
- **On phones at most three suggestion chips show** (CSS on the chip list; v18's rule). The rest stay in the DOM and are reachable as follow-ups.
- **Tool cards** are buttons. A click, `Enter` or `Space` plays the featured query the config attaches to that tool (`ToolConfig.query`, spec 01, v18's `data-run`; D-047). The `draft_contact` card starts the contact run (section 8.1); it plays the `contact` query like the contact chip, which is the scripted sequence in every build (#174). The `get_lab` card is `aria-disabled="true"` and says `later` (D-029); activating it does nothing.
- Every chip and card is in the tab order with a visible focus ring, and its accessible name contains its visible text.

## 5. The drawer

`src/components/drawer/`. The frame (the `<section data-region="drawer">`, the tab bar, the four panels and their static content) is server-rendered (spec 02 §1); `DrawerTabs` owns open, closed and the selected tab, from the UI store.

### 5.1 Frame, opening and closing

**Tabs.** The tab bar is a `role="tablist"` with four `role="tab"` buttons — `Answer`, `Trace · N`, `MCP`, `Colophon` (`data-tab`) — each with `aria-selected` and `aria-controls="panel-<tab>"`. Each panel is a `role="tabpanel"` with `id="panel-<tab>"` and `aria-labelledby` its tab. One tab is in the tab order at a time (roving `tabindex`); **Left and Right** move between tabs and select them, **Home** and **End** go to the first and last. The open/close toggle and the status line (spec 02 §7.6) are outside the tablist. `N` in `Trace · N` is the number of events in the trace (section 7).

**On desktop and tablet** the drawer opens and closes. **Opens** on: a tab being clicked or activated (on that tab); the toggle; the run's answer reaching it: the answer ticket landing after the run's first card, or that card itself where no answer ticket flies (a phone, reduced motion, the state route's own fixture) (on the Answer tab, spec 07 §4.1, spec 02 §11.2); `run-finish` (on the Answer tab, or the MCP tab for an MCP run); `/stack` and `/rules` (Colophon); the welcome after the board assembles on desktop and tablet (section 5.2). **Closes** on: the toggle; `Esc` (section 3.4); on desktop and tablet, a click on the board outside the drawer that is not on a control (v18); and a `run-start`, so the board is visible while the run plays. A query that cannot be loaded (section 2, D-049) neither opens nor closes it: there is no run to watch, and an open drawer shows the message in place of what it showed. Focus inside the panels moves to the selected tab, as it does on a `run-start`.

**Desktop and tablet** (768 px and wider). The drawer is positioned over the bottom of the board (spec 02 §3).

- Closed, only the tab bar shows (`size.bar-h`), and the panels are `visibility: hidden` as well as translated out of view, so no control in them is in the tab order and nothing makes the browser scroll the board to one (D-041). `DrawerTabs` shows them while the drawer is open; the `<noscript>` style shows them without JavaScript. Open, its height fits the selected panel's content, at least 260 px and at most 64% of the board's height, never less than 320 px for the cap (v18's rule). On a tablet that scrolls the page (spec 02 §3.2) the cap is taken from the viewport less the top bar, because the drawer is fixed to the viewport there. The height is measured with a `ResizeObserver` on the selected panel, the bar and the board, **always, while closed too**, so opening only moves the drawer; the island writes `--drawer-h` on its own section, and a closed drawer takes a new height with its transition off for that one change, so it never slides as if opening (D-045). While closing, the panels stay visible until the transform has finished (`visibility` waits `delay.after-drawer`), so the closing drawer is not empty.
- **It opens and closes by `transform`, not by animating its height**: the element takes its open height and is translated down so that only the bar shows when closed; opening animates `transform` over `drawer` with `easing.standard` (v18: 520 ms). A change of content while open resizes it without animation. Nothing animates a layout property (spec 09).
- While open, the board's three columns recede behind it over `dim`, by CSS alone (`.board:has(> .drawer[data-drawer="open"])`), and the drawer does not (D-045, amended by D-062). They recede by their frames, never their words: the columns stay opaque, every ground, border, hairline and signal fill in them takes `opacity.behind-drawer` as alpha, the top highlight switches to `shadow-inset-top-behind`, and `text-primary` and `text-muted` turn `text-faint`, so every word stays at 4.5:1 or better (spec 07 §1 rules 3 and 9). A live signal's word (the gate's verdict, the active step, the think line) and a timeline segment's word keep their colour, at 4.5:1 or better on the receded ground. The drawer is not modal, so the columns stay usable; nothing is made `inert`.
- **It is not a modal and never traps focus**: the board stays usable and `Tab` leaves the drawer normally.

**Phone** (below 768 px). The drawer is kept as v18 has it (spec 02 §13.24): **in the page flow at the end of the column, full width and edge to edge, always expanded**.

- There is no toggle and no closed state: the open and close triggers above select a tab and nothing else, and `run-start` leaves it as it is. Its height is its content's; the page scrolls, not the drawer.
- **It never traps focus** and nothing is made `inert`: it is part of the page. Its tabs work exactly as on desktop.
- Nothing dims. On `run-finish` the page scrolls it into view (spec 02 §3.5).

**Focus.**

- Opened by the visitor (a tab, the toggle, a command): focus moves to the selected tab. Closed by the visitor while focus is inside (desktop and tablet): focus returns to the element that opened it, which the drawer records when the visitor opens it and forgets when it closes. A drawer the run opened has no opener: closing it from inside returns focus to the selected tab.
- Opened by `run-finish`: focus stays where it is, and the live region announces the result (section 7.2) — except while an approval is pending, where section 8.2 decides.

### 5.2 The Answer tab before a run: the welcome pane

Server-rendered from the config: a kicker, the owner's name and role as a heading, one line about the page, three fact cards and start chips (section 4). The fact cards are the config's own text about the site, not tool results, and are labelled as such (the kicker reads `hello`). After the board assembles on desktop and tablet the drawer opens on this pane once per page load (v18); on phones it is always there, at the end of the page, until a run replaces it. The `welcome` state shows it (section 9).

### 5.3 The Answer tab during and after a run

Section 6.

### 5.4 The MCP tab

`src/components/drawer/McpPanel.tsx`, server-rendered, with two islands: `CopyButton` and `McpReplay` (spec 02 §4.2). The data contract (which tools are exposed, the recorded call) is spec 05's; this is the interface. Everything but the recorded call is in the HTML without JavaScript (rule 9). D-052 settles what this section adds to the board.

- A kicker `Model Context Protocol · /api/mcp`, a heading and a line from the config saying that other agents can use the read tools and that contact is not exposed because only a person can approve a message (D-029).
- **The install snippet**: one line, built from the config's server name (`mcp.name`) and the site's origin through `siteOrigin()` in `src/env.ts` (rule 10) and the path `/api/mcp`, in v18's form `claude mcp add --transport http <name> <origin>/api/mcp` (`src/lib/content/mcp-snippet.ts`). The command's syntax is v18's; W-1 ran it as printed with Claude Code 2.1.325 against a local production build, and the server it added connected and listed its tools (spec 05 §6). A `Copy` button writes it with the Clipboard API inside a `try` and says `Copied` (`ui.mcp.copied`) for `fast` plus a hold — only once the write resolved; where the API is missing or refused it claims nothing and throws nothing (the text is selectable either way). The label is the visible confirmation; once the write resolved the button also announces `ui.mcp.copied` through the UI store's `announce()`, because a new name on the focused control is not a status message a screen reader has to read (WCAG 4.1.3). It adds no live region: the page's one live region is `LiveRegion` on the board (U-8, section 7.2), not the Trace tab, whose run log is not `aria-live`. **A build that does not know the origin** (`NEXT_PUBLIC_SITE_ORIGIN` unset, as in CI's build step, or blank or whitespace only once trimmed, #193) prints `ui.mcp.noOrigin` in the snippet's place and no button, rather than a host it does not have (rule 3); a set value that is not an http(s) URL once trimmed fails the build. **While the MCP route is not in the built tree**, a caption under the snippet says the command does not work yet (`ui.mcp.notServed`); the version module records whether the route exists (spec 00 §2). Since W-1 it is, so a build shows no caption.
- **Exposure rows**: one per `config.tools` entry — name, what it returns (the tool's `returns`) and `exposed`, `later` or `not exposed`. A tool reads `exposed` only when the registry's `mcpTools` (what `mcpTools()` serves) lists it, `later` when its `mcp` is `later`, `not exposed` otherwise; so `get_lab` reads `later`, `draft_contact` `not exposed`, and with `features.mcp` off nothing reads `exposed`. Signal colour marks none of them (rule 7).
- **`Replay an MCP call`** plays the featured query whose `source` is `'mcp'` through `usePlayQuery()`, the same player and pacer as a chip. It is a replay and the badge says so; the button does not know it (rule 4). The board shows it as spec 02 has it: gate `not used · mcp`, context quiet, the loop Call only, one tool card, one timeline bar. Under the button, `pre#mcp-out` shows the current run's call while that run came over MCP (`useMcpCall()`), hidden otherwise: `request · tools/call <tool>` and the recorded input as JSON, then, once the result or error has arrived, `ui.mcp.response` and the result's `summary`, `itemCount`, `sourceIds` and `durationMs` (or the error's `message` and `durationMs`) as JSON — no JSON-RPC envelope, id or result body, which a trace does not hold (spec 05 §6). Preformatted, no signal colours. The drawer opens on this tab at that run's finish (section 5.1).

### 5.5 The Colophon tab

`src/components/drawer/ColophonPanel.tsx`, server-rendered and complete without JavaScript (D-052).

- A kicker, a heading and a line from the config.
- **Rows**, each a name and a value: `version` (the release the page was built from, `src/lib/release.ts`, D-035 and D-048: the tag linking to its release, then ` · ` and `ui.colophon.versionNote`; or `untagged` alone, linking nowhere), `source` (the repository link from the config), and the build rows from `ui.colophon.stack` — framework, agent, MCP, validation, state, motion. A row that names a package prints the **major version installed when the page was built**, which the build writes into the version module (spec 00 §2), in the place of `{major}`, so a row cannot drift from `package.json`; a package that is not installed drops its row (as the AI SDK's did until S-1 and `mcp-handler`'s until W-1), because the page states no version it was not built with (rule 3). The `state` row says the run state changes only through events; the `motion` row, which names no package, that it is CSS and the Web Animations API with reduced motion honoured. **There is no "graph" row** (D-027).
- **House rules**: a heading `h3#rules` (`ui.colophon.rulesTitle`), the anchor `/rules` focuses, out of the tab order (`tabindex="-1"`), then an ordered list from `ui.colophon.rules`, each entry a plain sentence of one of the project's rules carrying that rule's number from spec 00 §4, two digits (`03`), drawn before it as the board draws its counter. The list states no rule the project does not have; a unit test checks each number against spec 00's table.
- A signature line: the mark, then the name, the release tag (or `untagged`) and `type /help in the ask box`.

## 6. The Answer tab during and after a run

`src/components/drawer/AnswerPane.tsx`, reading the answer accumulator (spec 02 §9.3) and the run store's selectors. Its only state is which cards it has landed and when (D-046), never the run's.

| Moment | The pane shows |
|---|---|
| `run-start` (web) | the kicker `composing` and a skeleton of three cards, pulsing over `skeleton` (v18: 1100 ms); still under reduced motion, without the pulse. The skeleton stays until the first card lands or the run ends, as the running board shows it mid-step; the step's text is on the think line meanwhile (D-045) |
| text arrives | once the pane has left the skeleton, the answer line: the text of the run's last step that wrote text, as it accumulates, **without the model's citation markers**: a bracket whose every id a tool returned in this run, or a card of it carries, is dropped with the space before it (`withoutCitations`); any other bracket stays (D-046). The sources below name the same ids. In a paced run the line is typed out, one character every `type-char`, continuing as the text extends and only ever showing a beginning of the recorded text; its accessible text is the whole line at once, and under reduced motion and in the fixture states it shows whole (D-053 item 4) |
| each `block` | its card, in arrival order, built by the card registry from the block's typed fields (spec 01), headed by its kind and the tool whose call returned it (`<callId>-<n>` names the call; spec 07 §3.10, D-045). Each lands over `card-land` (v18: 420 ms) when it mounts, or one `stagger` (90 ms) after the previous card landed if that is later: cards that mount together land one stagger apart, and a card of a later block waits at most one stagger (`landTimes`, D-046). Each lands **once**: `AnswerPane` runs it with the Web Animations API as it mounts the card, so showing the pane again lands nothing (D-046); at once under reduced motion. A card whose items are samples carries the `SAMPLE` tag (D-016) |
| after the cards | **Sources**: the distinct content ids of the run's `done` calls' `sourceIds`, as code chips, in first-returned order. Nothing is shown when there are none |
| `run-finish` | **Follow-up chips** from the featured query's `followUps`, under a `next` label |
| gate refused | the kicker `refused`, the prompt, and each failing check's name and `detail` from `gate-result`; then the suggestion chips |
| `run-error` | the message, and the suggestion chips |
| a contact run awaiting approval | the draft card (section 8) |

The heading is the run's prompt. A card is never built from the model's text (D-003), and the pane prints no number that is not a field of an event or a card.

## 7. The Trace tab and the accessible run log

`src/components/drawer/TracePane.tsx`, with the rows, the JSON and the totals built by `src/lib/run/trace.ts`; `src/components/board/LiveRegion.tsx`, with the announcements built by `src/lib/run/announce.ts` (D-051).

### 7.1 The trace

The trace is **every event of the run in `seq` order**: the run store's accepted events (spec 02 §5) interleaved with the answer accumulator's `text-delta` and `block` events by their `seq`. Two views, switched by a pair of buttons with `aria-pressed` in a group named by the config (`ui.trace.views`; `traceView` in the UI store):

- **Events**: an ordered list, one row per event: `t` is the event's own `atMs` in milliseconds, then its `type`, then its detail built from its fields only — the tool and `callId`, the input as compact JSON, `summary`, `itemCount`, `durationMs`, `message`, the step and `finishReason`, the verdict and the gate's and the evaluator's checks (a passing check as its name and `✓`, as the boards draw it; a failing one as its name, `✗` and its `detail`, D-051), or for a `text-delta` its text and for a `block` its card kind and id. The board's formats: `c1 get_roles {"role":"tech lead"}`, `c1 get_roles → 1 role · 1 items · 380 ms`, `step 1 · tool-calls`, `33 chars · 5 tools`, `3 steps · 6080 ms`.
- **Raw JSON**: each event as one line of `JSON.stringify`, in a `<pre>`, `seq`, `atMs` and `type` first and every other field in the event's own order, as the boards write it; keys, strings and numbers in spans with no signal colours (spec 02 §13.13). The line is the event and nothing else: parsed back, it equals the event.
- Below the list: the run's totals **as `run-finish` carries them** — `inputTokens`, `outputTokens`, `steps`, `finishReason`, `totalMs` — with a `null` token count shown as an empty cell, never `0`; and `dropped` when it is above zero, with what it means (`ui.trace.dropped`). The totals are a description list, each name a `<dt>` and its value the `<dd>` after it, laid out as the board's two rows (D-051), under a visually hidden heading (`ui.trace.totals`).
- **Nothing is summed or computed in the browser** that is not a field: if a number is not in an event, it is not here. `t` is never the time the pacer released the event.
- Before a run: one sentence from the config saying that every event of the next run will land here.
- The contact run's events after `run-finish` appear in order, after it.

### 7.2 Accessibility

- **The Trace tab's event list is the accessible run log**, present at every width, phones included: an ordered list whose rows read in event order. It is a tab in the tab order, so a screen reader user reaches it like anyone else.
- **One `aria-live="polite"` region** for the whole page (spec 02 §1, `data-part="live-region"`), visually hidden. It announces: a run starting, with its prompt (`working · <prompt>`, `mcp call · <prompt>`); a refusal, with the failing check (the status line); each loop phase change, by its word (`ui.agent.loop`) — a change, so a phase the loop enters twice is announced twice, and each entry once; an approval request (`ui.live.approval`); the finished run's status line (spec 02 §7.6), or after an approval settles the run state's word (`answered`, `not sent`); a run error (the status line); the ask box's live-off message (section 3.2), once each time the hint appears; and `Copied` (`ui.mcp.copied`) once for each copy the clipboard took (section 5.4). It announces nothing for `text-delta`, which would flood it, and never the same text twice in a row. No other element on the page is `aria-live`; v18's live Answer panel is not copied. Next.js's own route announcer (`<next-route-announcer>`, in a shadow root, for client-side navigations this page never makes) is the framework's and is left alone (D-051).
- The region holds one paragraph per announcement, keyed by its run and its place, and the list only grows while a run plays: a paragraph is added once, when its event is applied, and a re-render, a tab switch or the drawer opening adds none (D-051). A new run replaces the paragraphs and clears the live-off message.
- The announcement texts are built by the same functions that build the visible labels (`runStateLabel`, `drawerStatus` and `loopPhase` in `src/lib/run/selectors.ts`), folded over the accepted events by `runAnnouncements()` in `src/lib/run/announce.ts`, so the two cannot disagree.

## 8. Contact: draft, approve, deny

Contact is **draft, then approve** (D-018, D-029). A draft is produced; a human edits and approves it; and the only thing that sends is `POST /api/contact`, called by the browser, which reaches `dispatchContact()` and nothing else (rule 5). The flow is identical on the replay and the live path, which is why BotID and the one WAF rule protect every send (spec 06).

### 8.1 The run

**On the replay path** the contact run is scripted in code (`src/lib/replay/contact-sequence.ts`), because the message is the visitor's and cannot be recorded (D-005). Its events are a function of the config, apart from the offsets it measures and the date it ran, and they are real in the same sense as a recording's: nothing in it is a value typed for show.

| # | Event | Where its fields come from |
|---|---|---|
| 0 | `run-start` | `mode: 'replay'`, `source: 'web'`, the contact chip's prompt and query id from the config |
| 1 | `gate-result` | **the gate function itself** (spec 04, D-030), run over that prompt at build time |
| 2 | `context-ready` | `promptChars` is the prompt's length, `toolCount` the config's |
| 3 | `step-start` | step 1 |
| 4 | `tool-call` | `draft_contact`, input `{ intent: 'question' }`: the one field the tool's input schema requires, written in the script, because no model chose it; the message is left to the visitor |
| 5 | `approval-request` | what **the `draft_contact` tool itself** (`draftContact`) returns for that input: the intent set, every visitor-written field empty |
| 6 | `step-finish` | step 1, `finishReason: 'stop'`, every usage field `null` (input, output and cached input), because no model ran |
| 7 | `eval-result` | **the evaluator function itself** (spec 04) over events 0 to 6, with the config's limits: no cards, no text, a ledger holding the tool's output, one step that stopped with no token count; whatever it reports is shown |
| 8 | `run-finish` | usage `null`, `steps: 1`, `finishReason: 'stop'`, and `totalMs` |

`seq` and `atMs` are assigned by the live endpoint's own emitter (`createEmitter`, spec 04 §3.1) as each event is written, so `atMs` is measured from the sequence's own `run-start`: real and near zero (`totalMs` 2 or 3 ms in the two local builds and the unit run of #174), and the timeline says honestly that the script took no time. `run-finish.totalMs` is read as it is built, as the endpoint reads it. The run ends `awaiting-approval` (spec 02 §6). If the gate refuses the config's contact prompt, the sequence ends there as the endpoint does: `run-finish` with `steps: 0` and every usage field null (spec 04 §7.5).

**Where it runs** (#174). `src/lib/replay/contact-sequence.ts` is server only (`server-only`): the gate reads the registry's topic words and the tool reads the registry, so a client module that imported it would ship the content and the config. Rule 4 does not stop it, because neither the gate nor the evaluator reaches `ai` (the evaluator's one import from the adapter is `import type`); the `server-only` import does. `page.tsx` awaits `contactSequence(registry.config)` when `/` prerenders and hands the trace to `RunPlayer`, so it is in the page's own payload and in no chunk of `.next/static/`. The envelope carries the contact query's id and prompt, the config's model id (a web trace names one, spec 01 §1.6) and the build's date as `recordedAt`, which the badge does not show: it reads `REPLAY · scripted`. There is no `sample` flag, because nothing in it is written by hand.

**`contact-run`** (`tests/fixtures/contact-run.json`, `sample: true`) is the sequence written down: the same envelope and events apart from the measured `atMs` and `totalMs` (it keeps 0 to 4), which `tests/unit/contact-sequence.test.ts` asserts. The sheet (section 9.3) and the unit tests play it, because the state route plays fixture files and a unit test needs no build; `tests/unit/rule-24.test.ts` ties its gate and eval results to the functions as it does `fit-run`'s.

**On the live path** (milestone Y) the order is the same shape: the gate and context events, the model's steps, `tool-call` for `draft_contact`, `approval-request` carrying the draft the tool validated, optional text, `step-finish`, `eval-result`, `run-finish` (D-018).

### 8.2 The draft card and focus

At `run-finish` with an approval pending (the run going from `running` to `awaiting-approval`), the drawer opens on the Answer tab, which shows the **draft card**: a form with the visitor-written fields of `ContactDraftSchema` (spec 01: name, email, message), pre-filled from the draft (empty fields on the replay path), the visitor's text editable in every field, and two buttons: **`Approve and send`** and **`Deny`**. What is sent is the form as the human left it, not what the model wrote. The card is built from the run's own approval (spec 02 §7), not from a `block`; its words are the config's `ui.contact` (spec 01). The decision that follows does not move the drawer (D-057).

- The form validates with `ContactRequestSchema` (spec 01 §1.8: what `POST /api/contact` accepts; `ContactDraftSchema` allows empty fields) in the browser as the visitor types; a field's error shows once the visitor has edited it, as visible text linked by `aria-describedby`, and the field is `aria-invalid`. The server validates again, and its validation is the one that counts (D-057).
- **`Approve and send` is disabled until the form is valid.** Approving is one step: there is no separate submit.
- **Focus** (the ruling made at the R-4 pause): a disabled button cannot take focus, so when the approval is raised focus moves to **the first empty or invalid field**; once the form is valid the button is enabled and is the next tab stop. **On the live path**, where the draft arrives valid, focus moves **straight to `Approve and send`**.
- **`Esc` does nothing while an approval is pending**: it neither closes the drawer nor denies, because an `Esc` that silently denied would send a decision the visitor did not make. `Deny` is the way out. On a phone the drawer is always expanded, so nothing changes there either.
- The `draft_contact` tool card reads `awaiting` (spec 02 §7.4) and the top bar `awaiting approval`.
- **Focus after the decision** (D-057): while sending and after a send, to the note below the buttons (`tabindex="-1"`), so a screen reader hears it; after a failure or a denial, to `Start again`. Either way a button that turns disabled under focus never drops it to the page. It moves only when focus was inside the card or had fallen to the page.
- **The note sits below the buttons**, with `Start again` under it: spec 07 §3.10 lets a state add lines only there. Once decided the fields are read-only and keep the text.

### 8.3 Approve, deny, and what follows

`src/lib/contact/approval.ts`, the one module that emits the events after `run-finish`, ported from `archive/r-4-contact-card-and-approval` (D-033). Each event continues the run's `seq`, and its `atMs` is `run-finish`'s `atMs` plus the browser's own milliseconds (`performance.now`) since the card first showed the pending approval; the timeline ignores them (spec 02 §8) and the Trace tab lists them (D-057).

1. **Approve.** The browser emits `approval-response { approved: true }`; the card reads `sending` and both buttons are disabled. It then calls `postContact(form)`, the one seam that posts to `/api/contact`.
   - **The hold.** The approved call's ticket flies for `approval-response`'s cost (spec 02 §10.2: `status + ticket-call`, 1250 ms in v18 on desktop and tablet, `status + hold` on a phone, 0 under reduced motion), so the outcome below is applied no sooner than that after the decision. Its `atMs` and `durationMs` are those measured when the answer came, not when it was shown (D-057). A hold whose wait rejects, or throws before it returns a promise, ends at once: the outcome is applied then, unchanged, because the hold decides when it is shown, never what it says (#191).
   - **A 2xx whose body parses with `ContactResponseSchema` and says `sent`**: it emits `tool-result` for the contact call with the `durationMs` it measured, the server's message as `summary` (at most 160 characters), `itemCount: 0` and no `sourceIds`. The card reads `Sent` with that message. The run is `finished`.
   - **Anything else** (a non-2xx, a 2xx that says `mocked` or `refused`, a body that cannot be read, a network failure, or a send that rejects, or throws before it returns a promise, instead of answering): it emits `tool-error` with the server's message (or the error's, or `ui.contact.noReason` when the error has none) and the measured `durationMs`. `approve` never rejects, so every approved run ends with its `tool-result` or `tool-error` and the card never stays `sending` (#191; review of batch b-16, finding 2). The card reads `Not sent` with the message, keeps the form, and offers `Start again`. The run is `finished` and the status says so. There is no retry loop.
2. **Deny.** No request is made. The browser emits `approval-response { approved: false }`; the call is `denied` and **the run is done, not awaiting approval** (the ruling on #66 and #90). The card says plainly `Not sent` below the buttons (D-057), with the visitor's text kept, and offers `Start again`. Nothing on the card or the status line reads as success next to "not sent".
3. **Start again** plays the contact query anew as a new run (the reducer will not reopen a denied or errored call) and carries the form's values into the new card through the UI store's `contactCarry` (spec 02 §9.2). A carried form that is valid sends focus straight to `Approve and send`. **The carry belongs to the replay it was made for** (#190): `Start again` hands it to the start it makes, `playQuery(queryId, { carry })`, which writes it as that replay starts; every other start through `RunPlayer` (a chip, a follow-up, a tool card, a command, `Replay an MCP call`, a trace played in hand) writes `null`, and so does the replay's own load when it fails. So only the draft card that replay reaches takes it, and a later contact run opens with the agent's draft.

**Edge cases.** A second `Approve` while a send is in flight is ignored (the button is disabled, the module finds the approval `sending`, and the reducer ignores a second `approval-response` after `run-finish`). A send whose answer comes after another run has started applies nothing to that run. A chip clicked while the approval is pending starts a new run and abandons the draft, with nothing sent. `Approve` never makes a request to `/api/agent` (D-018).

### 8.4 The send target

`postContact` (`src/lib/contact/endpoint.ts`) takes its endpoint as a parameter. Its post carries `AbortSignal.timeout(CONTACT_POST_TIMEOUT_MS)`, 20 s, longer than the server's own waits together (BotID 5 s, the provider 10 s, spec 04 §8): a post that has not answered by then is aborted, and the card reads `Not sent` in the abort's own words, so it never stays `sending` (correctness 8 of batch b-20's review). A server that answered after the deadline may still have sent the message; the card cannot know, and says only what it saw. The page gives the card a `ContactTarget`: a path, which the card posts to on every approval, or null, the mock, which makes no request and answers with a failure whose message (`ui.contact.mock`) says nothing was sent. S-5 made the switch D-059 item 2 prepared: `Board` passes `CONTACT_PATH` (`/api/contact`) in every build, and no other module changed. The browser tests' target, which posted only when the page's URL had `?contact=endpoint` in a build made with `NEXT_PUBLIC_E2E=1`, went with it (D-066): the browser tests now intercept the real path with Playwright's `page.route` to drive the success and failure paths, and one test lets the request reach the build's own route (section 10). The mock stays for a null target, which no build passes; `tests/unit/contact.test.ts` covers it.

The page also registers `/api/contact` with BotID (`initBotId` in `src/instrumentation-client.ts`, spec 04 §8). In a production build its client wraps `fetch`: before the card's post it loads a challenge script from the site's own origin, which only Vercel serves, and sends the answer as the `x-is-human` header. Under `next dev` it does nothing. A failure to load the script rejects the post, which the card shows as `Not sent` with the error's words (section 8.3).

## 9. Fixture states and the test-only routes

**Owned here** (D-032, amending D-021). Specs 08 and 09 and both project skills use these names and nothing else. **None of it exists in a build without `NEXT_PUBLIC_E2E=1`** (rule 19), so no check may rely on it on a preview or production deployment; fixture states are checked against a local production build (`next build && next start` with the flag).

### 9.1 The fixtures

`tests/fixtures/<name>.json`, hand-written valid `Trace` objects with `sample: true`. They drive the board and the tests and never ship. The exact event indexes are a property of each committed file; `tests/unit/fixtures.test.ts` asserts the table against the files.

| Name | Covers |
|---|---|
| `fit-run` | the design's main run: gate pass, context, step 1 with three parallel calls (`get_roles`, `get_skills`, `get_projects`), a `read`, step 2 with one call, the answer's text and cards, `eval-result` verified. Its `run-finish` carries one `null` token count, so the Trace tab's empty cell has a fixture |
| `mcp-run` | an MCP call: `run-start` with `source: 'mcp'`, one `get_skills` call and result, `run-finish`; the recorded request is the `tool-call`'s `input` and the response its `tool-result` (spec 05 §6), so the envelope is the plain trace envelope with `model: null` |
| `gate-<check>-run` | one per gate check that can fail (D-030, rule 24): the gate refuses on that check alone, then `run-finish` with zero steps. The one exception is `gate-length-run`: rule 24's length fixture is a whitespace-only prompt (spec 04 §7.2), which holds no topic word either, so `on-topic` fails beside `length` |
| `eval-<check>-run` | one per evaluator check (D-019, rule 24): that check fails, the others pass; `eval-grounding-run` cites an id no tool returned; `eval-schema-run` has a `get_skills` output that did not match its schema, which the adapter shows as a `tool-error`. Each `eval-result`, and `fit-run`'s and `tool-error-run`'s, is exactly what the evaluator returns over the run (`tests/unit/rule-24.test.ts`, S-3) |
| `tool-error-run` | a `tool-error` mid-run; the run continues and ends with its verdict |
| `contact-run` | the contact run of section 8.1, written down from the scripted sequence (#174): one `draft_contact` call with `{ intent: 'question' }`, an empty draft, `step-finish` with every usage field `null`, `eval-result` verified, the run ending `awaiting-approval`. The page plays the sequence itself; the sheet and the unit tests play this file |

Every featured query but `contact` has a recording in `traces/` (S-6, D-074), served as section 1 says; none is hand-written, and none carries `sample`. `tests/unit/traces.test.ts` fails a featured query without one, so a chip added without a recording fails CI rather than playing `no recorded run yet` on production. The contact query plays its scripted sequence (section 8.1) and has no file, which the same test checks: the recorder never records it (spec 04 §9, D-074 item 3), and its live run fails grounding today (#248).

### 9.2 The state route

```
/?state=<boot|idle|welcome|running|answer|trace|mcp|colophon>&pause=<index|last>
```

Each state is a preset — a fixture, a pause index and the drawer's tab — and the design boards are these eight states at 1440, 820 and 390 px wide (`<state>@<width>`, for example `answer@1440`).

| State | Fixture | Pause | Drawer | Also |
|---|---|---|---|---|
| `boot` | none | — | closed | the boot overlay held after its sixth line, the bar at 75% (v18's frame), no timers or animations running, not skippable; the head script sets `data-boot="hold"` (spec 02 §12, D-048) |
| `idle` | none | — | closed | the board assembled, no boot |
| `welcome` | none | — | open, Answer | the welcome pane |
| `running` | `fit-run` | the third `tool-call` of step 1 | closed | the Answer skeleton; the three call tickets paused part-way (v18: 72%, 50% and 30% of their wires) |
| `answer` | `fit-run` | `last` | open, Answer | |
| `trace` | `fit-run` | `last` | open, Trace, Raw JSON | |
| `mcp` | `mcp-run` | `last` | open, MCP | the recorded request and response shown |
| `colophon` | none | — | open, Colophon | |

- The Drawer column applies at 1440 and 820 px. At 390 px the drawer is always expanded in the flow (section 5.1), so the column names only the selected tab: Answer where it says closed.
- `pause` overrides the preset's index; `last` plays to the end. An optional `fixture=<name>` replaces the state's fixture, which is how the rule-24 fixtures reach the page.
- **Under the route** the pacer's costs and the gap cap are zero, the boot does not run (except in `boot`), the board assembles at once, the heartbeat and the phone's follow-scroll are off, and tickets that are still in flight at the pause are held with `Animation.pause()` at a fixed `currentTime`, so a state renders the same every time. A call ticket whose result has not arrived is held at 72 %, 50 % or 30 % of its wire, in the order of the open calls; every ticket that arrived before the pause shows only its trail, at `opacity-trail` (spec 02 §11.2, D-055). That holds for the state's own fixture only: a chip, a tool card or a command played afterwards runs through the page's player and pacer, and its tickets fly as on `/`.
- **The preset's drawer is applied again once the fixture has played to its pause**, because the run's own moves (a `run-start` closes the drawer, a card and `run-finish` open it) would otherwise leave it in another state than the preset's (D-045).
- An unknown `state` or `fixture`, an out-of-range `pause`, or a `pause` that is neither a number nor `last`: the page renders `idle` and the drawer's status line shows the loader's `run-error`. It never falls back to another state.

### 9.3 `/e2e/states`

Every component state on one page, each in its own `data-region`, for the component sheets of spec 08: each context-card, gate, loop-step and tool-card status of spec 02 §2; the timeline live, done, with a tool error, after a run-error and on an MCP run (D-044); every answer card kind with and without `SAMPLE`; the draft card empty, invalid, valid, sending, sent, not sent and denied; every run-state label and badge text. These are not reachable by a `pause` value, which is why the page exists.

**The sheet shows only what a run can produce (D-043).** Where a fixture reaches a status, the page plays it: on the server, at render, through the state route's own runner (`startStateRun` with the instant pacer) and a run store's `apply`, reading the file through `src/lib/replay/fixture-file.ts` (server only, the reader the fixture route uses too). The URLs are `SHEET_RUNS` in `state-presets.ts`, so that file stays the one place in `src/` a fixture is named: the running, finished and error agent cards come from `?state=running`, `?state=answer` and `?state=unknown`, the run-state label's error from the last, and the tool card's `error` from `?state=answer&fixture=tool-error-run`, its message the fixture's. The contact statuses (the tool card's `awaiting`, `sending` and `denied`, the agent's `awaiting-approval` and the draft card's seven states) come from `contact-run` played the same way, then the approval module's own event builders applied to it (`approvalResponseEvent`, `outcomeEvent`); the sent state's message is the sheet's own stand-in until S-5 gives the server's, and the failed state's is the mock's (D-057). The statuses no fixture reaches yet (the gate's and the cards' resting and active states) are a small hand-built run state read through the same selectors, and none of them carries a message or a think line of its own.

### 9.4 How it stays out of production

- The runner is `src/components/replay/FixtureRunner.tsx`, rendered by `page.tsx`; it renders nothing and reads `window.location.search` in an effect rather than `useSearchParams`, because that hook opts the route into dynamic rendering and `/` must prerender (rule 9). Its logic is `src/lib/replay/fixture-states.ts`.
- **No client module names a fixture.** The preset table of section 9.2, the one place in `src/` a fixture is named, is `src/lib/replay/state-presets.ts`. Only the server reads it: `page.tsx` renders `<FixtureRunner presets={e2e ? STATE_PRESETS : null} />`, so in a build without the flag the runner gets `null` and does nothing, and no fixture name reaches `.next/static/`, which `pnpm check:routes` greps for.
- **Nothing imports `tests/fixtures/`.** The archived R-1 measured three import shapes on `pnpm build` with no flag, and all three put the fixtures in `.next/static/`. So the runner fetches `/e2e/fixtures/<name>`, a route (`src/app/e2e/fixtures/[name]/route.ts`, `force-dynamic`) that reads the file from disk at request time: the name must match `^[a-z][a-z0-9-]*$`, the resolved path must stay inside `tests/fixtures/`, a missing file is a 404, and a file that is not JSON or does not parse with `TraceSchema` is a 422, and the whole body is behind the flag, so it answers 404 without it.
- The flag is `e2e`, exported from `src/env.ts` as `process.env.NEXT_PUBLIC_E2E === "1"` on its own, so asking whether the routes exist does not parse the whole public environment. Only server modules read it (`page.tsx`, the fixture route, `/e2e/states`): `env.ts` is server only (D-043), and the runner and `fixture-states.ts` learn the flag from the presets alone.
- `pnpm check:routes` builds without the flag and asserts: `/e2e/states` and `/e2e/fixtures/<name>` answer 404, `<name>` being a fixture that exists (the first in `tests/fixtures/`, listed, never imported), so the 404 can only come from the flag check, `/?state=answer` renders idle, and no fixture name or path appears in `.next/static/`.
- The runner's own code is in the bundle, inert: it acts only on presets, which a build without the flag never passes, so its guarded bodies never run. What must not ship is the fixtures and the server's variable names, and they do not.

## 10. How this is verified

| Claim | How |
|---|---|
| The player paces, cancels, restarts and pauses | `tests/unit/player.test.ts` and `tests/unit/run-player.test.ts` (`RunPlayer` cancels on unmount) with fake timers: a 4 s recorded gap advances after the cap; abort and `cancel()` emit nothing further, leave no timer pending and resolve `'cancelled'` at once; a second `play` cancels the first and starts at index 0; `pauseAt: 0`, an index and `'last'` stop in the right place. U-4's "done when" |
| A failed load is a `run-error`, not a throw | the same suite: a source that throws, a truncated trace, a non-2xx fetch and every bad `pause` value |
| A query that cannot be loaded is a run of its own (D-049) | `tests/unit/run-player.test.ts`: `playQuery` applies a `run-error` with a `runId` from the play count, a new one each time, which the real reducer takes after `fit-run` has finished; `tests/unit/player.test.ts`: `runErrorEvent` with and without a `runId`. `tests/unit/drawer.test.ts`: the failure neither opens nor closes the drawer. `tests/e2e/ask.spec.ts` at 1440: after `fit-run` finishes, a follow-up chip with no recording sets `data-run="error"`, shows the loader's message on the think line, the drawer's status line and the Answer tab with none of `fit`'s cards, keeps the drawer open with focus on the Answer tab, and the badge reads `REPLAY` (#161) |
| The badge says what is playing, at every width | `tests/e2e/replay.spec.ts`: a chip plays its trace, the badge reads `REPLAY · sample run` (or the recorded date once S-6 lands), a second click restarts from index 0; the badge is visible at 390 px |
| The ask box takes slash commands only with live off | `tests/e2e/ask.spec.ts`: a free question runs nothing, makes no request to `/api/agent`, shows the live-off message linked by `aria-describedby` (the announcement is U-8's, below); each command does what section 3.3 says (`/replay`'s boot is U-11's); `/wh` runs `/whoami`; `/x` and an ambiguous prefix read `unknown · try /help` and keep their text; the gate shows `N chars` while typing and the question card does not change; axe on the ask region at rest, with the command chips and with the hint. `tests/unit/ask.test.ts` for the matching, the prefixes and the keys; `tests/unit/run-player.test.ts` for a query with no recording, the start tickets, and `Start again`'s carry: written by its own start, dropped by any other start and by its failed load (#190). U-9's "done when" |
| `/` focuses the box without swallowing the slash | the same suite: with focus on the page, pressing `/` leaves the box focused with a value starting `/` and the command chips shown |
| Chips and tool cards play their runs; three chips on a phone | the same suite, at 1440, 820 and 390: a suggestion chip by keyboard plays `fit-run` to `finished`; a tool card by `Space` plays its query's recording to `finished` with the badge `REPLAY · recorded <recordedAt>`, the date read from the file; a follow-up chip after a finished run plays its recording, and with its route answering 404 ends in the loader's error; `get_lab` does nothing; a start chip in the drawer plays its run and focus moves to the tab; at 390 px three suggestion chips are visible and all command chips are, without captions |
| The tablist is a tablist | `tests/e2e/drawer.spec.ts`: roles, `aria-selected`, `aria-controls` pointing at a panel that exists, Left, Right, Home and End; axe has no serious issue on any tab |
| The drawer opens, closes, fits and handles focus | the same suite: opens on `run-finish`, on a tab, on `/stack`; closes on `Esc`, the toggle and an outside click (desktop); its open height is between 260 px and the cap; it moves by `transform` only (spec 09's collector); on desktop `Tab` leaves it and focus returns to the opener; at 390 px it is in the flow after the context cards, expanded, with no toggle, its tabs switch panels, and `Tab` passes through it to the end of the page. U-7's "done when" |
| The Answer tab shows only events and cards | `tests/e2e/answer.spec.ts` over `fit-run`: the skeleton while running, each card from a `block` in order, the sources equal to the fixture's `sourceIds`, the follow-up chips from the config; a `gate-<check>-run` shows that check's detail |
| Every value in the Trace tab is a field of an event | `tests/e2e/trace.spec.ts` compares each row and the totals with the fixture cell by cell, including that `t` is `atMs`, that a `null` token count is an empty cell, and that `text-delta` and `block` rows sit at their `seq`; the raw JSON parses back to the fixture's events, apart from the play number stamped on `run-start`'s `runId` (section 2), with no colour but the two text tokens; the views switch by keyboard; axe on both views; reduced motion; the panel without JavaScript. `tests/unit/trace.test.ts`: the rows, the JSON tokens joined equal `JSON.stringify`, and the totals. U-8's "done when" |
| One live region, announcing the right things | the same suite: exactly one `aria-live` element in the document (the framework's route announcer is in a shadow root); during a replay of `fit-run`, recorded from the region's DOM mutations because no screen reader runs here, it adds the start, each phase change once and the verdict, in order, and changes or removes nothing, tabs switched while it plays; nothing for `text-delta`; the live-off message once each time the hint appears. `tests/unit/announce.test.ts`: every run's announcements, that they only grow as events arrive and never repeat a text in a row. U-8's "done when" (D-051) |
| The MCP and Colophon tabs come from the config | `tests/e2e/mcp-tab.spec.ts`: one exposure row per configured tool with its returns and exposure word; the snippet is the template over the build's origin; Copy says `Copied` and the live region gains it with the clipboard granted, and claims nothing, announces nothing and throws nothing with it refused or missing; `Replay an MCP call`, by keyboard, plays `mcp-run` with the badge reading REPLAY and the loop showing Call only, and prints the call with no JSON-RPC id; axe; reduced motion; JavaScript off. `tests/e2e/colophon.spec.ts`: the version row is the build's release or `untagged`; the stack rows match the packages installed; there is no "graph" row; each house rule carries its number; `/rules` focuses `h3#rules`; axe; reduced motion; JavaScript off. `tests/unit/mcp-colophon.test.ts`: every house rule's number is in spec 00 §4's table, and the snippet, rows, recorded call and build facts. U-12's "done when" |
| The contact flow, by keyboard, all outcomes | `tests/e2e/contact.spec.ts` at 1440, with BotID's challenge script served by a stand-in (`window.V_C.push`, botid 1.5.14's protocol, pinned by the exact version) and `/api/contact` intercepted: the contact chip opens the drawer on Answer with focus on the first empty field; `Approve and send` is disabled until the form validates (an invalid address shows its error tied by `aria-describedby`) and is then the next tab stop; `Esc` while pending, from a field and from `Deny`, changes nothing and makes no request; approve with a 200 → `sending`, then `Sent` with the server's message no sooner than `status + ticket-call` after the press, run `finished`, focus on the note, the body the form plus the intent; approve with a 502 → `Not sent` with the message, the tool card `error`; deny → no request, `Not sent`, the run `finished`, the label `not sent` and done; `Start again` keeps the text and focuses `Approve and send`; no request ever reaches `/api/agent`; the request carries the `x-is-human` header, which proves the build registered the route with BotID. Unintercepted, the approve reaches the build's own route, which answers 503 because BotID cannot run off Vercel, and the card reads `Not sent` with the server's line (D-066). Axe on the landed card. At 390, from `fit`'s follow-up chip, focus lands on the first field in view and deny ends the run. `tests/unit/contact.test.ts`: the form's validation, the pending approval, the events' `seq` and `atMs`, the hold, a failed send, a send and a hold that reject (#191), a second press, a run replaced mid-send, deny, and `postContact`'s mock, 2xx, refusals and failures. `tests/unit/drawer.test.ts`: the drawer opens on `awaiting-approval`. U-13's "done when" (D-057) |
| The scripted contact run uses the real gate and evaluator | `tests/unit/contact-sequence.test.ts` (#174): the sequence parses as a trace in the table's order and plays to `awaiting-approval`; its query, prompt and tool count come from the config; its `gate-result` and `eval-result` equal what the gate and evaluator functions return for its prompt and events; its call input is one the tool accepts and its draft is the tool's output; no usage field is a number; `atMs` follows an injected clock; a refused prompt ends at the gate; `contact-run` equals it apart from the offsets. `tests/unit/rule-24.test.ts` ties `contact-run` to the gate and the evaluator. `tests/unit/run-player.test.ts`: the contact query plays the trace in hand with no fixture table, writes the `scripted` envelope, and stamps only the play number. `tests/e2e/contact.spec.ts`: the contact chip fetches no fixture and the badge reads `REPLAY · scripted` |
| `Start again`'s carry belongs to its replay (#190) | `tests/e2e/contact.spec.ts` at 1440: deny, `Start again`, and the replay's draft opens with the carried form and focus on `Approve and send`; deny again, `Start again`, then the `fit` chip at once: once `fit` has answered, the contact chip opens the agent's draft, empty, with focus on the first field; the contact run loads nothing since #174, so a `Start again` cannot fail to load and that case is the unit test's alone. `tests/unit/run-player.test.ts`: the carry is written by its own start, kept by the contact replay, and dropped by another query, by a trace played in hand and by a carried start whose trace fails to load |
| The fixture table matches the files, and every rule-24 check has one | `tests/unit/fixtures.test.ts` |
| Each named state renders, and none exists without the flag | `tests/e2e/states.spec.ts` against a local production build with the flag: each of the eight states at the three widths reaches its preset (the attributes of spec 02 §2, the tab, the paused tickets in `running`); `pnpm check:routes` over a build without it (rule 19) |
| Each state matches its board | spec 08's comparison over the 24 boards. Not this spec's check |
