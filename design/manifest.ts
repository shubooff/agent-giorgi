// The board manifest of spec 08 section 4: one entry per board of the pinned canvas
// (design/source/canvas/canvas.json), the eight states of D-032 at 1440, 820 and 390 px.
//
// Written by B-6 (#99). Every board is `pending` and every region `expected-fail` with the issue of
// the U task whose "done when" names that board (docs/ROADMAP.md). A region is often finished by
// more than one task (the top bar's run state is U-5's, its version tag U-11's and its badge U-4's);
// the issue named is the one expected to make the last check pass. Whichever pull request makes a
// region pass flips it to `enforced` (spec 08 section 4.2).
//
// U-2 (#102) built the idle state and made the three idle boards `active`. It flipped the regions it
// checked by hand against a local production build (the design suite is not built yet) and left the
// rest with the issue that now finishes them: the top bar's version tag (U-11) also sets the phone
// board's first row, and the open drawer of the welcome boards dims two columns (U-7).
//
// U-5 (#105) built the gate, the loop, the context cards and the tool cards in every status, and
// compared the running, answer, trace and MCP boards by hand against a local production build. It
// made the three running boards `active` and flipped what matched. What still fails names the
// task that finishes it: the running agent card's think line needs the answer accumulator (U-7), and
// the phone boards sit 8 px high until the version tag sets the top bar's first row (U-11).
//
// The review of batch b-7 (D-043 item 5) measured each region's effective opacity, its own times
// every ancestor's: on the welcome, answer, trace and MCP boards at 1440 and 820 the open drawer
// sets 0.5 on the column wrappers, so every region of all three columns is drawn at half opacity,
// and U-7 (#107) built that dim. U-7 compared those regions with their effective opacity, the
// drawer on the idle, welcome, running and answer boards, and the running agent card's think line,
// and enforced each that matched (D-045); the three drawer waivers below say what the boards draw
// differently on purpose, and the review of batch b-8 added two on `answer@820` for the boxes the
// run's own card text sets there. A board is `active` only while it holds an enforced region (spec 08
// section 4). The phone boards' regions, the drawer included, match but sit 8 px high until U-11,
// so those boards stay `pending`.
//
// U-6 (#106) built the run timeline and compared its region by hand on the running, answer, trace
// and MCP boards at every width, against a flagged local production build, with effective opacity.
// The rows, the segments' boxes and colours, the grid, the now line, the axis and the meta match.
// U-7 fed the answer channel's `text-delta` and `block` events to its events row (#157, D-044) and
// compared the region again on those boards at 1440 and 820: it matches, the ticks included, and is
// enforced there. The phone boards sit 8 px high (U-11). A bar shorter than the board's padding is
// drawn at its measured width; that is waived under D-044 (`shortBars`).
//
// U-11 (#111) built the boot overlay, the version tag and the brand's replay, and compared by hand
// against a flagged local production build, with effective opacity: the boot region on the three
// boot boards, the top bar on every other board, and every region of the phone boards, which no
// longer sit 8 px high now that the version tag sets the top bar's first row. It enforced what
// matched. The waivers it added (D-048) say what differs on purpose: the tag reads `untagged` and
// links nowhere until the first release is tagged (W-8, #129), the held boot frame does not blink,
// the phone gate keeps its checks in the accessible tree, and the phone answer board's cards wrap
// the run's own text as the tablet's do.
//
// The boards are captured agent-v19 markup and carry no `data-region`, so `boardSelector` is
// v19's own id, element or aria-label (spec 08 section 4.2's table). `interactions` are named by the
// task that builds them (spec 09 section 7.2); none is listed yet.
//
// U-8 (#108) built the Trace tab and the page's live region, and compared the drawer on the three
// trace boards by hand against a flagged local production build, with effective opacity: the frame,
// the tab bar, the view toggle, the raw JSON's lines and spans, the totals and, with the board's list
// unhidden, the event rows. Each matches in box and style but for the font family's name; the
// fixture's events are longer than the board's sample, so the JSON is taller and what follows it
// lower (`TRACE_RUN_TEXT`), and at 820 the open drawer's height is U-7's waiver. The drawer is
// enforced on all three, so every region of the trace boards is (D-051).
//
// U-9 (#109) made the ask region a client island and compared it by hand on the idle, welcome,
// answer and colophon boards against a flagged local production build, with effective opacity: it
// renders what the server rendered. On `colophon@1440` and `colophon@820` the region matches but for
// the input's waived line height and is enforced, which makes those boards `active`; on
// `colophon@390` it matches and sits 8 px high like every phone board (U-11).
//
// U-12 (#112) built the MCP and Colophon tabs and compared the drawer on the MCP and Colophon
// boards, and every other region of the Colophon boards, by hand at every width against a flagged
// local production build, with effective opacity (D-052). Everything matches but what its waivers
// name: the snippet's origin, the note that the server is not deployed yet, the recorded call
// printed without a JSON-RPC envelope, the stack rows of packages not installed yet, the version
// row's `untagged`, the house rules' heading and their numbers from spec 00.
//
// With U-8 and U-12 both in the batch no region is `expected-fail` any more, so the `region()`
// helper that wrote one is gone; the type keeps the status for a region a later change breaks.
//
// U-10 (#110) built the wires and the tickets and compared them by hand on the running boards at
// 1440, 820 and 390 and on `answer@820`, against a flagged local production build (D-055). No board
// has a wires or tickets region, so nothing here flips. On the running boards the same wires are
// drawn and lit (the guard's trail and the three open calls' wires), and the three call labels sit
// in the same order and lanes, within 1 px across and 2 to 11 px down: the boards' baked `d` values
// meet the agent card about 15 px lower than its rendered box, and the app's wires end on the
// rendered edges (`tests/e2e/motion.spec.ts`). The second label's input is the fixture's call, not
// the board's sample. At 390 neither draws a wire. The answer boards draw no trails; the app keeps
// the run's trails at `opacity-trail` until the next run starts.

// #151 built the design suite (`pnpm test:design`, D-058) and ran it on every active board against
// a flagged local production build. Each waiver now carries a `match` the suite applies, and the
// suite fails on a stale one: the top bar's `.sp` spacer, the closed drawer's panels and the phone
// gate's checks were drawn by neither side, so their waivers are gone (the checks are a `hidden`
// entry). `hidden` and `textFromRun` are kept per region name below. The run found two
// accessibility failures, filed as #176 and #177; the regions they touch are enforced for check 5.1
// and only their axe run is expected to fail with them (`axeExpectedFail`, D-059). Three new waivers
// (D-058) name what earlier comparisons did not. The review of batch b-12 made a waiver that
// absorbs nothing fail like a stale one (D-059): the held boot frame's opacity waiver is gone, since
// animations are held at their start, the trace totals' waiver holds at 390 only, and the phone
// answer and trace boards' `#4` bar waives its padding only.
//
// #177 (D-061): the timeline's lanes take focus wherever they scroll, which is at 820 and 390 on the
// running, answer and trace boards, so their axe run passes there and the region no longer waits.
// #176 (D-060): a quiet card dims its frame and keeps its words at `color-text-faint`, so the tools,
// and on the MCP run the context and the gate, pass axe at 390 and no longer wait either.
//
// #181 (D-063): an axe run takes the decoration drawn over the columns out of axe's view and fails
// on an `incomplete` contrast node, so axe now measures the columns at 1440 and 820. It found the
// board behind the open drawer under 4.5:1 on the welcome, answer, trace, MCP and Colophon boards at
// both widths; those regions wait for #180 (`axeWaits(…, 180)`), every one of which fails on
// contrast alone. Two contrast waivers name what axe still cannot measure: the drawer toggle's
// glyph, and at 1440 the open pane's text over the board's seams under the drawer.
//
// #180 (D-062): behind the open drawer the columns recede by their frames, not by an opacity, and
// every word in them stays at `color-text-faint` or above, so those regions pass axe at 1440 and 820
// and no longer wait. Nothing waits for an issue now, so the `axeWaits` helper is gone; a region
// can still carry `axeExpectedFail` (D-059).

export type BoardState =
  | "boot"
  | "idle"
  | "welcome"
  | "running"
  | "answer"
  | "trace"
  | "mcp"
  | "colophon";
export type BoardWidth = 1440 | 820 | 390;
export type RegionName =
  | "top-bar"
  | "context"
  | "ask"
  | "gate"
  | "agent"
  | "timeline"
  | "tools"
  | "drawer"
  | "boot";

/** An element of a region the suite treats specially, and why (spec 08 section 4.2). */
export type RegionNote = { selector: string; reason: string };

export type Region =
  | {
      region: RegionName;
      boardSelector: string;
      pageSelector: string;
      status: "enforced";
      /**
       * The issue its axe run waits for (spec 08 section 5.4, D-059): check 5.1 is enforced as for
       * any enforced region, and only the axe run over this region is one test expected to fail.
       */
      axeExpectedFail?: number;
      /** Page elements visually hidden on purpose that no board draws (D-058 item 2). */
      hidden?: readonly RegionNote[];
      /** Elements whose text the run writes: compared by style, not by text (section 4.4). */
      textFromRun?: readonly RegionNote[];
    }
  | {
      region: RegionName;
      boardSelector: string;
      pageSelector: string;
      status: "expected-fail";
      issue: number;
      hidden?: readonly RegionNote[];
      textFromRun?: readonly RegionNote[];
    };

/**
 * What the design suite reads of a waiver (D-058 item 4): a CSS selector tried against each drawn
 * element of the region on the board and on the page, the compared properties it suppresses (a
 * property of `design/extract.ts`'s `COMPARED_PROPERTIES` or a group of `PROPERTY_GROUPS`), and,
 * for a waiver listed on boards of several widths that holds at only some, those widths. A waiver
 * whose selector matches no drawn element of its region is stale and fails the suite.
 */
export type WaiverMatch = {
  selector: string;
  properties: readonly string[];
  widths?: readonly BoardWidth[];
  /**
   * A `color-contrast` waiver's reasons: the axe `messageKey`s of the incomplete nodes it absorbs,
   * and no other. The suite fails a contrast waiver that names none (review of batch b-14,
   * finding 4).
   */
  messageKeys?: readonly string[];
};

export type Waiver = {
  region: RegionName;
  element: string;
  property: string;
  reason: string;
  approvedBy: string;
  approvedOn: string;
  issue?: number;
  /** Optional in the type so older entries still read; the suite fails on a waiver without it. */
  match?: WaiverMatch;
};

export type Board = {
  id: `${BoardState}@${BoardWidth}`;
  board: string;
  name: string;
  width: BoardWidth;
  height: number;
  route: `/?state=${BoardState}`;
  viewport: { width: number; height: number };
  owner: string;
  status: "pending" | "active";
  reason?: string;
  regions: readonly Region[];
  interactions: readonly string[];
  waived: readonly Waiver[];
};

/**
 * A role the page gives an element that the boards draw as plain text (spec 08 section 4.3): on the
 * page, an element of `region` matching `selector` may carry `role` where the board's element has
 * none, and every other drawn property is still compared. `states` and `widths` say on which boards
 * the element is drawn (every board of the region when absent). On those boards an entry that
 * excuses no pair fails the suite, as a stale waiver does (D-059).
 */
export type AddedRole = {
  region: RegionName;
  selector: string;
  role: string;
  reason: string;
  states?: readonly BoardState[];
  widths?: readonly BoardWidth[];
};

/** The states whose boards draw a run's bars on the timeline. */
const RUN_STATES: readonly BoardState[] = ["running", "answer", "trace", "mcp"];

/** Every role the page adds, each with the decision that settles it (D-058 item 3, D-059). */
export const ROLES_THE_PAGE_ADDS: readonly AddedRole[] = [
  {
    region: "context",
    selector: "h2",
    role: "heading",
    reason: "D-041: the column head is a heading with the board's text",
  },
  {
    region: "tools",
    selector: "h2",
    role: "heading",
    reason:
      "D-041: the column head is a heading with the board's text; neither side draws it at 390",
    widths: [1440, 820],
  },
  {
    region: "timeline",
    selector: ".run__h h2",
    role: "heading",
    reason: "D-041: the timeline's title is a heading with the board's text",
  },
  {
    region: "timeline",
    selector: "figure.run__lanes",
    role: "figure",
    reason: "spec 02 section 8: the timeline's lanes are a figure named by the run's meta",
  },
  {
    region: "timeline",
    selector: ".seg",
    role: "img",
    reason: "D-044 item 3: a timeline bar is an img, so its accessible name is announced",
    states: RUN_STATES,
  },
  {
    region: "drawer",
    selector: "#panel-trace .tview",
    role: "group",
    reason: "spec 03 section 7: the trace view's two buttons are a group named by the config",
    states: ["trace"],
  },
];

const STATES: readonly BoardState[] = [
  "boot",
  "idle",
  "welcome",
  "running",
  "answer",
  "trace",
  "mcp",
  "colophon",
];

/** The state a board draws, from its route. */
export function stateOf(board: Board): BoardState {
  const state = STATES.find((s) => board.route === `/?state=${s}`);
  if (state === undefined) throw new Error(`${board.id}: no state in ${board.route}`);
  return state;
}

/** v19's own selector for each region on a board (spec 08 section 4.2). */
export const BOARD_SELECTOR: Readonly<Record<RegionName, string>> = {
  "top-bar": "header",
  context: '[aria-label="What the agent always knows"]',
  ask: '[aria-label="Ask"]',
  gate: "#guard",
  agent: "#agent",
  timeline: "#run",
  tools: '[aria-label="Tools: the portfolio"]',
  drawer: "#drawer",
  boot: "#boot",
};

/**
 * v19's element ids and what the page calls the same element (spec 08 section 5.1's third match
 * key): `part:x` is `data-part="x"`, `context:x` is `data-context="x"`, `step:x` is
 * `data-step="x"`, `id:x` the page's own id. An empty value drops the id: v19's `ol#rules` has no
 * counterpart id on the page (D-052), so the list is matched by its place.
 */
export const BOARD_IDS: Readonly<Record<string, string>> = {
  ver: "part:version",
  state: "part:run-state",
  badge: "part:replay-badge",
  "guard-t": "part:gate-verdict",
  round: "part:round",
  think: "part:think",
  meter: "part:meter",
  "run-meta": "part:run-meta",
  dstat: "part:drawer-status",
  tjson: "part:trace-json",
  tlist: "part:trace-list",
  live: "part:live-region",
  totals: "part:trace-totals",
  "cx-who": "context:who",
  "cx-profile": "context:profile",
  "cx-q": "context:question",
  "cx-rules": "context:rules",
  "cx-tools": "context:tools",
  "cx-format": "context:format",
  "cx-limits": "context:limits",
  "st-plan": "step:plan",
  "st-call": "step:call",
  "st-read": "step:read",
  "st-answer": "step:answer",
  "rules-h": "id:rules",
  rules: "",
};

/**
 * The text the run writes, per region, compared by its style and never by its words (spec 08
 * section 4.4): the fixtures are the content's runs, not v18's sample. The selectors hold on both
 * the board and the page, and a selector that matches nothing on a board costs nothing.
 */
const TEXT_FROM_RUN: Readonly<Partial<Record<RegionName, readonly RegionNote[]>>> = {
  timeline: [
    {
      selector: ".seg",
      reason:
        "a bar's label is the run's (`#n tool`), clipped by CSS where it does not fit; v19 wrote its first word or nothing by measuring (D-044 item 3)",
    },
  ],
  drawer: [
    {
      selector:
        "#panel-answer .ans-line, #panel-answer .card__k > span:first-child, #panel-answer .card__k code, #panel-answer .card h3, #panel-answer .card p, #panel-answer .sources code",
      reason:
        "the answer's line, the cards' kinds, tools, titles and text, and the source ids are the fixture's run, from content/ (D-045)",
    },
    {
      selector: "#panel-trace pre, #panel-trace pre *",
      reason: "the raw JSON is the fixture's events, not v18's sample run (D-051)",
    },
  ],
};

/**
 * Page elements kept in the accessible tree but not drawn, per region (spec 08 section 4.2): the
 * extractor fails on any other visually hidden element. A selector that matches nothing drawn
 * costs nothing; the boards draw none of these at the widths where the page hides them.
 */
const HIDDEN: Readonly<Partial<Record<RegionName, readonly RegionNote[]>>> = {
  gate: [
    {
      selector: "ol.gate__checks",
      reason:
        "at 390 the page takes the checks out of the layout and keeps them in the accessible tree (spec 02 section 3.4); the phone boards hide them",
    },
  ],
  timeline: [
    {
      selector: ".run__l",
      reason:
        "at 820 and 390 the events row's label is kept for assistive technology and not drawn, as on the boards",
    },
  ],
  tools: [
    {
      selector: ".tool__line",
      reason:
        "a card's caption is kept in the accessible tree where the card shows no caption: at 820 and 390, and while a call runs (spec 02 section 3.6); the boards do not draw it there",
    },
  ],
  drawer: [
    {
      selector: "#panel-trace h3.sr-only",
      reason:
        "the trace totals' heading names the totals for assistive technology; the boards draw no heading",
    },
  ],
};

function enforced(name: RegionName): Extract<Region, { status: "enforced" }> {
  const textFromRun = TEXT_FROM_RUN[name];
  const hidden = HIDDEN[name];
  return {
    region: name,
    boardSelector: BOARD_SELECTOR[name],
    pageSelector: `[data-region="${name}"]`,
    status: "enforced",
    ...(hidden ? { hidden } : {}),
    ...(textFromRun ? { textFromRun } : {}),
  };
}

/**
 * The two disagreements U-2 (#102) found between the idle boards and the specs, decided by D-040
 * under the owner's standing rule: each suppresses one property of one element. The first ends
 * when `get_lab` is built (#152); the second is meant to last.
 */
const U2_WAIVERS: readonly Waiver[] = [
  {
    region: "context",
    element: 'card-line of data-context="tools"',
    property: "text",
    reason:
      "the board says 6 tools; the model has 5 (get_lab is later), and rule 3 shows the config's count",
    match: { selector: '[data-context="tools"] [data-part="card-line"]', properties: ["text"] },
    approvedBy: "Claude under D-040 (delegated by the owner, D-037)",
    approvedOn: "2026-12-03",
    issue: 152,
  },
  {
    region: "ask",
    element: 'textbox "Ask Giorgi\'s agent"',
    property: "lineHeight",
    reason:
      "the board's input inherits 22px; the pinned type-input style is 17/24 and the input's 60px height fixes its box",
    match: { selector: "input", properties: ["lineHeight"] },
    approvedBy: "Claude under D-040 (delegated by the owner, D-037)",
    approvedOn: "2026-12-03",
  },
];

/**
 * U-7's waivers on the drawer (D-045). The boards' `--drawer-h` is v18's: `scrollHeight` read while
 * the cards' land transform was still in flight, and kept from an earlier pane while closed. The
 * page measures the selected panel at rest, always (spec 03 section 5.1), so its height is the
 * content's. Closed, the panels are `visibility: hidden` (D-041); the boards draw them visible
 * behind the transform. Neither difference shows: the first is a few pixels of the open drawer's
 * top edge, the second is translated out of view, so neither side draws the closed panels
 * and that waiver was removed as stale (D-058).
 */
const U7_WAIVER = {
  approvedBy: "Claude under D-040 (delegated by the owner, D-037)",
  approvedOn: "2026-12-03",
} as const;

const DRAWER_OPEN_HEIGHT: Waiver = {
  region: "drawer",
  element: "section.drawer and .drawer__b, open",
  property: "height",
  reason:
    "the board's --drawer-h was read mid card-land (v18 scrollHeight); the page fits the panel at rest, and on the answer boards the panel holds the run's own text",
  match: { selector: ".drawer, .drawer__b", properties: ["height", "y"] },
  ...U7_WAIVER,
};

/**
 * The review of batch b-8 (finding 8) on `answer@820`: the fixture's cards carry the run's own text
 * (`content/`), not v18's sample, and at 820 it wraps differently: the role card's first line and
 * the project card's paragraph take more lines, the project card's kind label fewer. The grid row is
 * 16 px taller, so the pane, its `.cards` and each `.card` are, and what follows a wrapped line moves
 * down by the same. At 1440 the same text wraps alike and nothing moves. Spec 08 section 4.4 compares
 * run-dependent text by its style; these are the boxes that text sets, waived for as long as the
 * fixtures are not v18's run.
 */
const ANSWER_CARD_TEXT_HEIGHT: Waiver = {
  region: "drawer",
  element: "#panel-answer, its .cards, each .card and each card's text lines, at 820",
  property: "height",
  reason:
    "the run's own card text (the fixture's content, not v18's sample) wraps to other line counts at 820, so the cards' row is 16 px taller",
  match: {
    selector: "#panel-answer, #panel-answer .cards, #panel-answer .card, #panel-answer .card *",
    properties: ["height"],
  },
  ...U7_WAIVER,
};

const ANSWER_CARD_TEXT_Y: Waiver = {
  region: "drawer",
  element:
    "what follows a wrapped line in a .card, and #panel-answer's .sources and .follow, at 820",
  property: "y",
  reason:
    "the run's own card text wraps to other line counts at 820, so what follows it in a card, and below the cards, sits lower",
  match: {
    selector:
      "#panel-answer .card *, #panel-answer .sources, #panel-answer .sources *, #panel-answer .follow, #panel-answer .follow *",
    properties: ["y"],
  },
  ...U7_WAIVER,
};

/**
 * U-11's waivers (D-048). The boards' tag reads `v1`, a link to the releases; the page reads the
 * release tag the build found, and there is none until the owner tags the first release (W-8, #129):
 * it reads `untagged` and is not a link, because there is no release to open. The longer word
 * widens the tag and moves what follows it in the bar, measured on every board (review of batch b-9,
 * finding 9): at 1440 the who line and the `.sp` spacer, at 820 the `.sp` spacer only (the who line
 * is not shown there), at 390 nothing but the tag. These end when a `v…` tag is reachable from the
 * built commit.
 */
const U11_WAIVER = {
  approvedBy: "Claude under D-048 (delegated by the owner, D-037)",
  approvedOn: "2026-12-03",
} as const;

const UNTAGGED: readonly Waiver[] = [
  {
    region: "top-bar",
    element: '[data-part="version"]',
    property: "tag",
    reason: "untagged is a span, not a link: no release exists to link to (D-048)",
    match: { selector: '[data-part="version"]', properties: ["role"] },
    issue: 129,
    ...U11_WAIVER,
  },
  {
    region: "top-bar",
    element: '[data-part="version"]',
    property: "text",
    reason:
      "the board says v1; the page shows the build's release tag, untagged until one exists (rule 3)",
    match: { selector: '[data-part="version"]', properties: ["text"] },
    issue: 129,
    ...U11_WAIVER,
  },
  {
    region: "top-bar",
    element: '[data-part="version"]',
    property: "width",
    reason:
      "the word untagged is wider than v1: the tag is 29.6 → 70.4 px wide at 1440 and 820, and 36 → 68.4 px at 390",
    match: { selector: '[data-part="version"]', properties: ["width"] },
    issue: 129,
    ...U11_WAIVER,
  },
  {
    region: "top-bar",
    element: ".who, at 1440",
    property: "x",
    reason: "it follows the wider tag, so it starts 40.8 px later (297.6 → 338.4)",
    match: { selector: ".who", properties: ["x"], widths: [1440] },
    issue: 129,
    ...U11_WAIVER,
  },
];

/**
 * W-3's waiver (D-068). Spec 05 section 3 (D-011) links the plain résumé from the top bar; the
 * boards predate it and draw no such link. It sits after the spacer, before the source link, so
 * every element the boards draw keeps its box; on a phone it takes the second row's free end.
 */
const RESUME_LINK: Waiver = {
  region: "top-bar",
  element: '[data-part="resume"]',
  property: "presence",
  reason: "the boards predate the résumé link spec 05 section 3 (D-011) requires",
  match: { selector: '[data-part="resume"]', properties: ["presence"] },
  approvedBy: "Claude under D-068 (delegated by the owner, D-037)",
  approvedOn: "2026-12-05",
};

/**
 * U-15's waivers (D-054). The boot boards were drawn before the owner brought colour back to the
 * boot: on them every value is text-primary and the mark is the text colour. The page colours each
 * value by the board part its line names (the agent's amber for identity, model and limits, the
 * context cyan for content, the tool violet for tools and mcp, the evaluator green for the input
 * gate; release stays text-primary) and draws the mark in the agent's amber. D-054 item 4 lets the
 * task waive the colour until the canvas is re-pinned; this task does not re-pin it. The painted
 * fill follows the colour, so each waives both since the suite compares the fill (review of batch
 * b-14, finding 2).
 */
const BOOT_COLOURS: readonly Waiver[] = [
  {
    region: "boot",
    element: ".boot li .r[data-k]",
    property: "color",
    reason:
      "each value takes the signal of the board part its line names (D-054 item 1); the boards draw every value in text-primary",
    match: { selector: ".boot li .r[data-k]", properties: ["color", "webkitTextFillColor"] },
    approvedBy: "the owner, D-054",
    approvedOn: "2026-12-04",
  },
  {
    region: "boot",
    element: ".boot__id .mark",
    property: "color",
    reason: "the mark is the agent's amber (D-054 item 2); the boards draw it in the text colour",
    match: { selector: ".boot__id .mark", properties: ["color", "webkitTextFillColor"] },
    approvedBy: "the owner, D-054",
    approvedOn: "2026-12-04",
  },
];

/**
 * The phone answer board's cards wrap the run's own text as `answer@820`'s do (the review of batch
 * b-8, finding 8): the project card's kind label and paragraph take other line counts, and the
 * sources' ids are the content's, so they wrap to a second row.
 */
const ANSWER_CARD_TEXT_HEIGHT_390: Waiver = {
  ...ANSWER_CARD_TEXT_HEIGHT,
  element:
    "the drawer, #panel-answer, its .cards, the project .card and its kind label, and .sources, at 390",
  reason:
    "the run's own card text and source ids (the fixture's content, not v18's sample) wrap to other line counts at 390",
  match: {
    selector:
      ".drawer, .drawer__b, #panel-answer, #panel-answer .cards, #panel-answer .card, #panel-answer .card *, #panel-answer .sources",
    properties: ["height"],
  },
  ...U11_WAIVER,
};

const ANSWER_CARD_TEXT_Y_390: Waiver = {
  ...ANSWER_CARD_TEXT_Y,
  element:
    "what follows a wrapped line in the project .card, the .sources' ids and .follow, at 390",
  reason:
    "the run's own card text and source ids wrap to other line counts at 390, so what follows them sits elsewhere",
  match: {
    selector:
      "#panel-answer .card *, #panel-answer .sources, #panel-answer .sources *, #panel-answer .follow, #panel-answer .follow *",
    properties: ["x", "y"],
  },
  ...U11_WAIVER,
};

const DRAWER_CLOSED_HEIGHT: Waiver = {
  region: "drawer",
  element: "section.drawer and .drawer__b, closed",
  property: "height",
  reason:
    "closed, the board keeps v18's last --drawer-h; the page keeps the selected panel's height, so opening only moves it; only the bar shows either way",
  match: { selector: ".drawer, .drawer__b", properties: ["height", "transform"] },
  ...U7_WAIVER,
};

/**
 * U-8 (D-051): the trace boards' raw JSON is v18's sample run; the page's is the fixture's events,
 * the same keys in the same order but longer values (more `sourceIds`, the gate's own check details,
 * the fit run's own text), so the same 25 lines wrap to more rows. Spec 08 section 4.4 compares
 * run-dependent text by its style; these are the boxes that text sets, waived for as long as the
 * fixtures are not v18's run.
 */
const TRACE_RUN_TEXT: readonly Waiver[] = [
  {
    region: "drawer",
    element: "#panel-trace and its pre.json and the spans in it",
    property: "height, and the spans' x and y",
    reason:
      "the fixture's events (not v18's sample) are longer, so the same 25 JSON lines wrap to more rows",
    match: {
      selector: "#panel-trace, #panel-trace pre, #panel-trace pre *",
      properties: ["height", "x", "y", "presence"],
    },
    approvedBy: "Claude under D-051 (delegated by the owner, D-037)",
    approvedOn: "2026-12-04",
  },
  {
    region: "drawer",
    element: "#panel-trace .totals and its cells, section.drawer and .drawer__b, at 390",
    property: "y, height and presence",
    reason:
      "at 390 the drawer in the page flow grows with the taller JSON and pushes the totals below the board's height; at 1440 and 820 nothing it names differs, so it holds at 390 only (D-059)",
    match: {
      selector: "#panel-trace .totals, #panel-trace .totals *, .drawer, .drawer__b",
      properties: ["y", "height", "presence"],
      widths: [390],
    },
    approvedBy: "Claude under D-051 (delegated by the owner, D-037)",
    approvedOn: "2026-12-04",
  },
];

/**
 * D-044 item 2: a timeline bar is exactly as wide as its measured duration, so a bar shorter than
 * the board's 12 px of padding is drawn narrower than the board draws it (v18's padding widens it).
 * Each such bar of a board is waived for its width and its padding; the choice is meant to last.
 */
function shortBars(
  names: readonly string[],
  properties: readonly ("width" | "padding")[] = ["width", "padding"],
): readonly Waiver[] {
  return names.flatMap((name) =>
    properties.map((property) => ({
      region: "timeline" as const,
      element: `img "${name}"`,
      property,
      reason:
        "a bar is as wide as its measured duration (rule 3); the board's 6 px padding widens one shorter than 12 px",
      match: { selector: `[aria-label="${name}"]`, properties: [property] },
      approvedBy: "Claude under D-044 (delegated by the owner, D-037)",
      approvedOn: "2026-12-03",
    })),
  );
}

/**
 * U-12's waivers (D-052), from comparing the MCP and Colophon tabs by hand against a flagged local
 * production build at every width, with effective opacity. Each says what the page draws
 * differently on purpose; the first two of the MCP tab and the Colophon's two stack rows end with
 * the task named, the rest are meant to last.
 */
const U12_WAIVER = {
  approvedBy: "Claude under D-052 (delegated by the owner, D-037)",
  approvedOn: "2026-12-04",
} as const;

const MCP_TAB: readonly Waiver[] = [
  {
    region: "drawer",
    element: "#panel-mcp .snip code",
    property: "text",
    reason:
      "the board prints https://<site>; the page prints the build's NEXT_PUBLIC_SITE_ORIGIN (spec 05 section 6), or says it has none",
    match: { selector: "#panel-mcp .snip code", properties: ["text"] },
    ...U12_WAIVER,
  },
  {
    region: "drawer",
    element: "#panel-mcp p.mcp-note, and what follows it in the panel",
    property: "presence and y",
    reason:
      "until the MCP route is in the built tree the tab says the command does not work yet (rule 3); the note is 32 px plus the pane's gap, and what follows sits that much lower",
    match: {
      selector:
        "#panel-mcp .mcp-note, #panel-mcp .mcp-note ~ *, #panel-mcp .mcp-note ~ * *, #panel-mcp #mcp-out",
      properties: ["presence", "y"],
    },
    issue: 122,
    ...U12_WAIVER,
  },
  {
    region: "drawer",
    element: "#panel-mcp pre#mcp-out, the pane and, at 390, the drawer",
    property: "text and height",
    reason:
      "the board prints a JSON-RPC envelope with an id and a result body; a trace holds neither, so the page prints the request and the reply from the call's own fields (spec 05 section 6) and the block is shorter",
    match: {
      selector: "#panel-mcp, #mcp-out, .drawer, .drawer__b",
      properties: ["text", "height"],
    },
    ...U12_WAIVER,
  },
];

const COLOPHON_TAB: readonly Waiver[] = [
  {
    region: "drawer",
    element: '#panel-colophon .col-rows: the "agent" row',
    property: "presence",
    reason:
      "a stack row prints the major installed at build; the AI SDK is not installed until S-1, so the row is not shown (rule 3) and the rows and the pane are one row shorter",
    match: {
      selector:
        ".drawer, .drawer__b, #panel-colophon, #panel-colophon .col-rows, #panel-colophon .col-rows > :nth-child(7), #panel-colophon .col-rows > :nth-child(8), #panel-colophon .col-rows > :nth-child(n + 11), #panel-colophon .col-rows ~ *, #panel-colophon .col-rows ~ * *",
      properties: ["presence", "y", "height"],
    },
    issue: 115,
    ...U12_WAIVER,
  },
  {
    region: "drawer",
    element: '#panel-colophon .col-rows: the "mcp" row',
    property: "presence",
    reason:
      "mcp-handler is not installed until W-1, so its row is not shown (rule 3) and the rows and the pane are one row shorter",
    match: {
      selector:
        "#panel-colophon .col-rows > :nth-child(9), #panel-colophon .col-rows > :nth-child(10)",
      properties: ["presence"],
    },
    issue: 122,
    ...U12_WAIVER,
  },
  {
    region: "drawer",
    element: '#panel-colophon .col-rows: the "version" row, and the .sig line',
    property: "text and tag",
    reason:
      "the board says v1; the page shows the build's release tag linking to its release, or untagged, which links nowhere, as the top bar does (D-048)",
    match: {
      selector: "#panel-colophon .col-rows > :nth-child(2), #panel-colophon .sig",
      properties: ["text", "role"],
    },
    issue: 129,
    ...U12_WAIVER,
  },
  {
    region: "drawer",
    element: "#panel-colophon the house rules' heading",
    property: "tag and id",
    reason:
      "the board's heading is div#rules-h and its list ol#rules; the page's heading is h3#rules, the anchor /rules focuses (spec 03 section 5.5), and the list has no id",
    match: { selector: "#panel-colophon #rules-h, #panel-colophon #rules", properties: ["role"] },
    ...U12_WAIVER,
  },
  {
    region: "drawer",
    element: "#panel-colophon .rules li::before",
    property: "content",
    reason:
      "the board counts the list from 01; each house rule carries its own number in spec 00 section 4 (03 to 08)",
    match: { selector: "#panel-colophon .rules li", properties: ["before"] },
    ...U12_WAIVER,
  },
];

/**
 * The waivers #151 added when the suite first ran (D-058). Each is a difference the by-hand
 * comparisons did not name, and each follows a choice a decision or a spec already made.
 */
const D058_WAIVER = {
  approvedBy: "Claude under D-058 (delegated by the owner, D-037)",
  approvedOn: "2026-12-04",
} as const;

const PHONE_PLACEHOLDER: Waiver = {
  region: "ask",
  element: 'textbox "Ask Giorgi\'s agent", at 390',
  property: "text",
  reason:
    "the phone boards' placeholder is shorter (Ask, or type / for commands); the page has the config's one placeholder at every width (D-040 item 3, spec 02 section 13 item 27)",
  match: { selector: "input", properties: ["text"] },
  ...D058_WAIVER,
};

const ANSWER_RUN_TEXT_X: Waiver = {
  region: "drawer",
  element: "#panel-answer: a card head's tool and the source ids, at 1440 and 820",
  property: "x",
  reason:
    "they follow the run's own text (a card's kind, the source ids before them), which is the fixture's content and not v18's sample, so they start elsewhere on the line (spec 08 section 4.4)",
  match: {
    selector: "#panel-answer .card__k code, #panel-answer .sources code",
    properties: ["x"],
  },
  ...D058_WAIVER,
};

const COLOPHON_SOURCE_LINK: Waiver = {
  region: "drawer",
  element: '#panel-colophon .col-rows: the "source" row\'s value',
  property: "role",
  reason:
    "the page's source row is the repository link from the config (spec 03's colophon rows); the boards draw it as plain text",
  match: { selector: "#panel-colophon .col-rows > :nth-child(4)", properties: ["role"] },
  ...D058_WAIVER,
};

/**
 * #181 (D-063): what axe still cannot measure once the decoration over the columns is out of its
 * view. Each covers `incomplete` colour-contrast nodes only, never a violation, and only for the
 * reasons (axe's `messageKey`s) it names; it fails the run where it absorbs none (D-059). The ratios are composited by the suite's author on a flagged local
 * production build, each colour over its ancestors' backgrounds as `tests/e2e/contrast.spec.ts`
 * does.
 */
const D063_WAIVER = {
  approvedBy: "Claude under D-063 (delegated by the owner, D-037)",
  approvedOn: "2026-12-04",
} as const;

const DRAWER_TOGGLE_GLYPH: Waiver = {
  region: "drawer",
  element: 'button "▴" (the drawer toggle)',
  property: "color-contrast",
  reason:
    "axe leaves the toggle's ▴ incomplete as a symbol it does not measure (nonBmp); it is the control's icon, a graphical object (SC 1.4.11, 3:1), measured at 6.05:1 on the drawer's head",
  match: { selector: ".dtog", properties: ["color-contrast"], messageKeys: ["nonBmp"] },
  ...D063_WAIVER,
};

const DRAWER_TEXT_OVER_COLUMNS: Waiver = {
  region: "drawer",
  element: "the open pane's paragraphs and card titles at 1440",
  property: "color-contrast",
  reason:
    "a word whose line boxes lie over different elements of the board under the opaque drawer is left incomplete (elmPartiallyObscuring): axe compares whole stacks, below the drawer's background too; measured at 5.61:1 (card text) and 15.67 to 16.90:1 (answer line, card title) on the drawer",
  match: {
    selector: '[role="tabpanel"] :is(p, h3)',
    properties: ["color-contrast"],
    messageKeys: ["elmPartiallyObscuring"],
  },
  ...D063_WAIVER,
};

export const boards: readonly Board[] = [
  {
    id: "boot@1440",
    board: "Desktop-boot.dc.html",
    name: "Desktop · boot",
    width: 1440,
    height: 900,
    route: "/?state=boot",
    viewport: { width: 1440, height: 900 },
    owner: "U-11",
    status: "active",
    regions: [
      enforced("boot"), // U-11 compared it (D-048)
    ],
    interactions: [],
    waived: [...BOOT_COLOURS],
  },
  {
    id: "idle@1440",
    board: "Desktop-idle.dc.html",
    name: "Desktop · idle",
    width: 1440,
    height: 900,
    route: "/?state=idle",
    viewport: { width: 1440, height: 900 },
    owner: "U-2",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-2
      enforced("ask"), // U-2
      enforced("gate"), // U-2
      enforced("agent"), // U-2
      enforced("timeline"), // U-2
      enforced("tools"), // U-2
      enforced("drawer"), // U-7 compared it (D-045)
    ],
    interactions: [],
    waived: [DRAWER_TOGGLE_GLYPH, ...U2_WAIVERS, DRAWER_CLOSED_HEIGHT, ...UNTAGGED, RESUME_LINK],
  },
  {
    id: "welcome@1440",
    board: "Desktop-welcome.dc.html",
    name: "Desktop · welcome",
    width: 1440,
    height: 900,
    route: "/?state=welcome",
    viewport: { width: 1440, height: 900 },
    owner: "U-7",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-7 compared it (D-045)
      enforced("ask"), // U-7 compared it (D-045)
      enforced("gate"), // U-7 compared it (D-045)
      enforced("agent"), // U-7 compared it (D-045)
      enforced("timeline"), // U-7 compared it (D-045)
      enforced("tools"), // U-7 compared it (D-045)
      enforced("drawer"), // U-7 compared it (D-045)
    ],
    interactions: [],
    waived: [
      DRAWER_TOGGLE_GLYPH,
      DRAWER_TEXT_OVER_COLUMNS,
      ...U2_WAIVERS,
      DRAWER_OPEN_HEIGHT,
      ...UNTAGGED,
      RESUME_LINK,
    ],
  },
  {
    id: "running@1440",
    board: "Desktop-running.dc.html",
    name: "Desktop · running, step 1 calls",
    width: 1440,
    height: 900,
    route: "/?state=running",
    viewport: { width: 1440, height: 900 },
    owner: "U-5",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-5
      enforced("ask"), // U-2
      enforced("gate"), // U-5
      enforced("agent"), // U-7 compared it (D-045)
      enforced("timeline"), // U-7 compared it with the answer channel's ticks (#157, D-045)
      enforced("tools"), // U-5
      enforced("drawer"), // U-7 compared it (D-045)
    ],
    interactions: [],
    waived: [
      DRAWER_TOGGLE_GLYPH,
      ...U2_WAIVERS,
      DRAWER_CLOSED_HEIGHT,
      ...shortBars([
        "#1 get_roles · open (t 2400–2420 ms)",
        "#2 get_skills · open (t 2410–2420 ms)",
        "#3 get_projects · open (t 2420–2420 ms)",
      ]),
      ...UNTAGGED,
      RESUME_LINK,
    ],
  },
  {
    id: "answer@1440",
    board: "Main.dc.html",
    name: "Desktop · answer",
    width: 1440,
    height: 900,
    route: "/?state=answer",
    viewport: { width: 1440, height: 900 },
    owner: "U-7",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-7 compared it (D-045)
      enforced("ask"), // U-7 compared it (D-045)
      enforced("gate"), // U-7 compared it (D-045)
      enforced("agent"), // U-7 compared it (D-045)
      enforced("timeline"), // U-7 compared it with the answer channel's ticks (#157, D-045)
      enforced("tools"), // U-7 compared it (D-045)
      enforced("drawer"), // U-7 compared it (D-045)
    ],
    interactions: [],
    waived: [
      DRAWER_TOGGLE_GLYPH,
      DRAWER_TEXT_OVER_COLUMNS,
      ANSWER_RUN_TEXT_X,
      ...U2_WAIVERS,
      DRAWER_OPEN_HEIGHT,
      ...UNTAGGED,
      RESUME_LINK,
    ],
  },
  {
    id: "trace@1440",
    board: "Desktop-trace.dc.html",
    name: "Desktop · trace, raw JSON",
    width: 1440,
    height: 900,
    route: "/?state=trace",
    viewport: { width: 1440, height: 900 },
    owner: "U-8",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-7 compared it (D-045)
      enforced("ask"), // U-7 compared it (D-045)
      enforced("gate"), // U-7 compared it (D-045)
      enforced("agent"), // U-7 compared it (D-045)
      enforced("timeline"), // U-7 compared it with the answer channel's ticks (#157, D-045)
      enforced("tools"), // U-7 compared it (D-045)
      enforced("drawer"), // U-8 compared it (D-051)
    ],
    interactions: [],
    waived: [DRAWER_TOGGLE_GLYPH, ...U2_WAIVERS, ...TRACE_RUN_TEXT, ...UNTAGGED, RESUME_LINK],
  },
  {
    id: "mcp@1440",
    board: "Desktop-mcp.dc.html",
    name: "Desktop · MCP",
    width: 1440,
    height: 900,
    route: "/?state=mcp",
    viewport: { width: 1440, height: 900 },
    owner: "U-12",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-7 compared it (D-045)
      enforced("ask"), // U-7 compared it (D-045)
      enforced("gate"), // U-7 compared it (D-045)
      enforced("agent"), // U-7 compared it (D-045)
      enforced("timeline"), // U-7 compared it with the answer channel's ticks (#157, D-045)
      enforced("tools"), // U-7 compared it (D-045)
      enforced("drawer"), // U-12 compared it (D-052)
    ],
    interactions: [],
    waived: [DRAWER_TOGGLE_GLYPH, ...U2_WAIVERS, ...UNTAGGED, RESUME_LINK, ...MCP_TAB],
  },
  {
    id: "colophon@1440",
    board: "Desktop-colophon.dc.html",
    name: "Desktop · colophon",
    width: 1440,
    height: 900,
    route: "/?state=colophon",
    viewport: { width: 1440, height: 900 },
    owner: "U-12",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-12 compared it (D-052)
      enforced("ask"), // U-9 compared it (D-047)
      enforced("gate"), // U-12 compared it (D-052)
      enforced("agent"), // U-12 compared it (D-052)
      enforced("timeline"), // U-12 compared it (D-052)
      enforced("tools"), // U-12 compared it (D-052)
      enforced("drawer"), // U-12 compared it (D-052)
    ],
    interactions: [],
    waived: [
      DRAWER_TOGGLE_GLYPH,
      ...U2_WAIVERS,
      ...UNTAGGED,
      RESUME_LINK,
      ...COLOPHON_TAB,
      COLOPHON_SOURCE_LINK,
    ],
  },
  {
    id: "boot@820",
    board: "Tablet-boot.dc.html",
    name: "Tablet · boot",
    width: 820,
    height: 1180,
    route: "/?state=boot",
    viewport: { width: 820, height: 1180 },
    owner: "U-11",
    status: "active",
    regions: [
      enforced("boot"), // U-11 compared it (D-048)
    ],
    interactions: [],
    waived: [...BOOT_COLOURS],
  },
  {
    id: "idle@820",
    board: "Tablet-idle.dc.html",
    name: "Tablet · idle",
    width: 820,
    height: 1180,
    route: "/?state=idle",
    viewport: { width: 820, height: 1180 },
    owner: "U-2",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-2
      enforced("ask"), // U-2
      enforced("gate"), // U-2
      enforced("agent"), // U-2
      enforced("timeline"), // U-2
      enforced("tools"), // U-2
      enforced("drawer"), // U-7 compared it (D-045)
    ],
    interactions: [],
    waived: [DRAWER_TOGGLE_GLYPH, ...U2_WAIVERS, DRAWER_CLOSED_HEIGHT, ...UNTAGGED, RESUME_LINK],
  },
  {
    id: "welcome@820",
    board: "Tablet-welcome.dc.html",
    name: "Tablet · welcome",
    width: 820,
    height: 1180,
    route: "/?state=welcome",
    viewport: { width: 820, height: 1180 },
    owner: "U-7",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-7 compared it (D-045)
      enforced("ask"), // U-7 compared it (D-045)
      enforced("gate"), // U-7 compared it (D-045)
      enforced("agent"), // U-7 compared it (D-045)
      enforced("timeline"), // U-7 compared it (D-045)
      enforced("tools"), // U-7 compared it (D-045)
      enforced("drawer"), // U-7 compared it (D-045)
    ],
    interactions: [],
    waived: [DRAWER_TOGGLE_GLYPH, ...U2_WAIVERS, DRAWER_OPEN_HEIGHT, ...UNTAGGED, RESUME_LINK],
  },
  {
    id: "running@820",
    board: "Tablet-running.dc.html",
    name: "Tablet · running, step 1 calls",
    width: 820,
    height: 1180,
    route: "/?state=running",
    viewport: { width: 820, height: 1180 },
    owner: "U-5",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-5
      enforced("ask"), // U-2
      enforced("gate"), // U-5
      enforced("agent"), // U-7 compared it (D-045)
      enforced("timeline"), // U-6; its lanes take focus where they scroll (#177, D-061)
      enforced("tools"), // U-5
      enforced("drawer"), // U-7 compared it (D-045)
    ],
    interactions: [],
    waived: [
      DRAWER_TOGGLE_GLYPH,
      ...U2_WAIVERS,
      DRAWER_CLOSED_HEIGHT,
      ...shortBars([
        "#1 get_roles · open (t 2400–2420 ms)",
        "#2 get_skills · open (t 2410–2420 ms)",
        "#3 get_projects · open (t 2420–2420 ms)",
      ]),
      ...UNTAGGED,
      RESUME_LINK,
    ],
  },
  {
    id: "answer@820",
    board: "Tablet-answer.dc.html",
    name: "Tablet · answer",
    width: 820,
    height: 1180,
    route: "/?state=answer",
    viewport: { width: 820, height: 1180 },
    owner: "U-7",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-7 compared it (D-045)
      enforced("ask"), // U-7 compared it (D-045)
      enforced("gate"), // U-7 compared it (D-045)
      enforced("agent"), // U-7 compared it (D-045)
      enforced("timeline"), // U-6; its lanes take focus where they scroll (#177, D-061)
      enforced("tools"), // U-7 compared it (D-045)
      enforced("drawer"), // U-7 compared it (D-045)
    ],
    interactions: [],
    waived: [
      DRAWER_TOGGLE_GLYPH,
      ANSWER_RUN_TEXT_X,
      ...U2_WAIVERS,
      DRAWER_OPEN_HEIGHT,
      ANSWER_CARD_TEXT_HEIGHT,
      ANSWER_CARD_TEXT_Y,
      ...UNTAGGED,
      RESUME_LINK,
    ],
  },
  {
    id: "trace@820",
    board: "Tablet-trace.dc.html",
    name: "Tablet · trace, raw JSON",
    width: 820,
    height: 1180,
    route: "/?state=trace",
    viewport: { width: 820, height: 1180 },
    owner: "U-8",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-7 compared it (D-045)
      enforced("ask"), // U-7 compared it (D-045)
      enforced("gate"), // U-7 compared it (D-045)
      enforced("agent"), // U-7 compared it (D-045)
      enforced("timeline"), // U-6; its lanes take focus where they scroll (#177, D-061)
      enforced("tools"), // U-7 compared it (D-045)
      enforced("drawer"), // U-8 compared it (D-051)
    ],
    interactions: [],
    waived: [
      DRAWER_TOGGLE_GLYPH,
      ...U2_WAIVERS,
      DRAWER_OPEN_HEIGHT,
      ...TRACE_RUN_TEXT,
      ...UNTAGGED,
      RESUME_LINK,
    ],
  },
  {
    id: "mcp@820",
    board: "Tablet-mcp.dc.html",
    name: "Tablet · MCP",
    width: 820,
    height: 1180,
    route: "/?state=mcp",
    viewport: { width: 820, height: 1180 },
    owner: "U-12",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-7 compared it (D-045)
      enforced("ask"), // U-7 compared it (D-045)
      enforced("gate"), // U-7 compared it (D-045)
      enforced("agent"), // U-7 compared it (D-045)
      enforced("timeline"), // U-7 compared it with the answer channel's ticks (#157, D-045)
      enforced("tools"), // U-7 compared it (D-045)
      enforced("drawer"), // U-12 compared it (D-052)
    ],
    interactions: [],
    waived: [
      DRAWER_TOGGLE_GLYPH,
      ...U2_WAIVERS,
      DRAWER_OPEN_HEIGHT,
      ...UNTAGGED,
      RESUME_LINK,
      ...MCP_TAB,
    ],
  },
  {
    id: "colophon@820",
    board: "Tablet-colophon.dc.html",
    name: "Tablet · colophon",
    width: 820,
    height: 1180,
    route: "/?state=colophon",
    viewport: { width: 820, height: 1180 },
    owner: "U-12",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-12 compared it (D-052)
      enforced("ask"), // U-9 compared it (D-047)
      enforced("gate"), // U-12 compared it (D-052)
      enforced("agent"), // U-12 compared it (D-052)
      enforced("timeline"), // U-12 compared it (D-052)
      enforced("tools"), // U-12 compared it (D-052)
      enforced("drawer"), // U-12 compared it (D-052)
    ],
    interactions: [],
    waived: [
      DRAWER_TOGGLE_GLYPH,
      ...U2_WAIVERS,
      DRAWER_OPEN_HEIGHT,
      ...UNTAGGED,
      RESUME_LINK,
      ...COLOPHON_TAB,
      COLOPHON_SOURCE_LINK,
    ],
  },
  {
    id: "boot@390",
    board: "Phone-boot.dc.html",
    name: "Phone · boot",
    width: 390,
    height: 844,
    route: "/?state=boot",
    viewport: { width: 390, height: 844 },
    owner: "U-11",
    status: "active",
    regions: [
      enforced("boot"), // U-11 compared it (D-048)
    ],
    interactions: [],
    waived: [...BOOT_COLOURS],
  },
  {
    id: "idle@390",
    board: "Phone-idle.dc.html",
    name: "Phone · idle, full scroll",
    width: 390,
    height: 1954,
    route: "/?state=idle",
    viewport: { width: 390, height: 1954 },
    owner: "U-2",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("ask"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("gate"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("agent"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("timeline"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("tools"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("drawer"), // U-11 compared it: no longer 8 px high (D-048)
    ],
    interactions: [],
    waived: [PHONE_PLACEHOLDER, ...U2_WAIVERS, ...UNTAGGED, RESUME_LINK],
  },
  {
    id: "welcome@390",
    board: "Phone-welcome.dc.html",
    name: "Phone · welcome, full scroll",
    width: 390,
    height: 1954,
    route: "/?state=welcome",
    viewport: { width: 390, height: 1954 },
    owner: "U-7",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("ask"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("gate"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("agent"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("timeline"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("tools"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("drawer"), // U-11 compared it: no longer 8 px high (D-048)
    ],
    interactions: [],
    waived: [PHONE_PLACEHOLDER, ...U2_WAIVERS, ...UNTAGGED, RESUME_LINK],
  },
  {
    id: "running@390",
    board: "Phone-running.dc.html",
    name: "Phone · running, step 1 calls, full scroll",
    width: 390,
    height: 1797,
    route: "/?state=running",
    viewport: { width: 390, height: 1797 },
    owner: "U-5",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("ask"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("gate"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("agent"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("timeline"), // U-6; its lanes take focus where they scroll (#177, D-061)
      enforced("tools"), // D-060: quiet cards keep their words at text-faint
      enforced("drawer"), // U-11 compared it: no longer 8 px high (D-048)
    ],
    interactions: [],
    waived: [
      PHONE_PLACEHOLDER,
      ...U2_WAIVERS,
      ...shortBars([
        "#1 get_roles · open (t 2400–2420 ms)",
        "#2 get_skills · open (t 2410–2420 ms)",
        "#3 get_projects · open (t 2420–2420 ms)",
      ]),
      ...UNTAGGED,
      RESUME_LINK,
    ],
  },
  {
    id: "answer@390",
    board: "Phone-answer.dc.html",
    name: "Phone · answer, full scroll",
    width: 390,
    height: 2111,
    route: "/?state=answer",
    viewport: { width: 390, height: 2111 },
    owner: "U-7",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("ask"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("gate"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("agent"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("timeline"), // U-6; its lanes take focus where they scroll (#177, D-061)
      enforced("tools"), // D-060: quiet cards keep their words at text-faint
      enforced("drawer"), // U-11 compared it: no longer 8 px high (D-048)
    ],
    interactions: [],
    waived: [
      PHONE_PLACEHOLDER,
      ...U2_WAIVERS,
      // About 11 px wide here: its width is within the 1 px box tolerance, its padding is not (D-059).
      ...shortBars(["#4 get_projects · 260 ms (t 3900–4160 ms)"], ["padding"]),
      ...UNTAGGED,
      RESUME_LINK,
      ANSWER_CARD_TEXT_HEIGHT_390,
      ANSWER_CARD_TEXT_Y_390,
    ],
  },
  {
    id: "trace@390",
    board: "Phone-trace.dc.html",
    name: "Phone · trace, raw JSON, full scroll",
    width: 390,
    height: 3375,
    route: "/?state=trace",
    viewport: { width: 390, height: 3375 },
    owner: "U-8",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("ask"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("gate"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("agent"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("timeline"), // U-6; its lanes take focus where they scroll (#177, D-061)
      enforced("tools"), // D-060: quiet cards keep their words at text-faint
      enforced("drawer"), // U-8 compared it (D-051)
    ],
    interactions: [],
    waived: [
      PHONE_PLACEHOLDER,
      ...U2_WAIVERS,
      // About 11 px wide here: its width is within the 1 px box tolerance, its padding is not (D-059).
      ...shortBars(["#4 get_projects · 260 ms (t 3900–4160 ms)"], ["padding"]),
      ...UNTAGGED,
      RESUME_LINK,
      ...TRACE_RUN_TEXT,
    ],
  },
  {
    id: "mcp@390",
    board: "Phone-mcp.dc.html",
    name: "Phone · MCP, full scroll",
    width: 390,
    height: 2536,
    route: "/?state=mcp",
    viewport: { width: 390, height: 2536 },
    owner: "U-12",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // D-060: quiet cards keep their words at text-faint
      enforced("ask"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("gate"), // D-060: a quiet gate keeps its words at text-faint
      enforced("agent"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("timeline"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("tools"), // D-060: quiet cards keep their words at text-faint
      enforced("drawer"), // U-12 compared it (D-052)
    ],
    interactions: [],
    waived: [
      PHONE_PLACEHOLDER,
      ...U2_WAIVERS,
      ...shortBars(["#1 get_skills · 41 ms (t 3–44 ms)"]),
      ...UNTAGGED,
      RESUME_LINK,
      ...MCP_TAB,
    ],
  },
  {
    id: "colophon@390",
    board: "Phone-colophon.dc.html",
    name: "Phone · colophon, full scroll",
    width: 390,
    height: 2480,
    route: "/?state=colophon",
    viewport: { width: 390, height: 2480 },
    owner: "U-12",
    status: "active",
    regions: [
      enforced("top-bar"), // U-11 compared it (D-048)
      enforced("context"), // U-12 compared it (D-052)
      enforced("ask"), // U-9 and U-11 compared it: no longer 8 px high (D-048)
      enforced("gate"), // U-12 compared it (D-052)
      enforced("agent"), // U-12 compared it (D-052)
      enforced("timeline"), // U-12 compared it (D-052)
      enforced("tools"), // U-12 compared it (D-052)
      enforced("drawer"), // U-12 compared it (D-052)
    ],
    interactions: [],
    waived: [
      PHONE_PLACEHOLDER,
      ...U2_WAIVERS,
      ...UNTAGGED,
      RESUME_LINK,
      ...COLOPHON_TAB,
      COLOPHON_SOURCE_LINK,
    ],
  },
];
