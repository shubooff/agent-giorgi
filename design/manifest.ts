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

export type Region =
  | {
      region: RegionName;
      boardSelector: string;
      pageSelector: string;
      status: "enforced";
      hidden?: readonly { selector: string; reason: string }[];
    }
  | {
      region: RegionName;
      boardSelector: string;
      pageSelector: string;
      status: "expected-fail";
      issue: number;
      hidden?: readonly { selector: string; reason: string }[];
    };

export type Waiver = {
  region: RegionName;
  element: string;
  property: string;
  reason: string;
  approvedBy: string;
  approvedOn: string;
  issue?: number;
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

function enforced(name: RegionName): Region {
  return {
    region: name,
    boardSelector: BOARD_SELECTOR[name],
    pageSelector: `[data-region="${name}"]`,
    status: "enforced",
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
 * top edge, the second is translated out of view.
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
  ...U7_WAIVER,
};

const ANSWER_CARD_TEXT_Y: Waiver = {
  region: "drawer",
  element:
    "what follows a wrapped line in a .card, and #panel-answer's .sources and .follow, at 820",
  property: "y",
  reason:
    "the run's own card text wraps to other line counts at 820, so what follows it in a card, and below the cards, sits lower",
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
    issue: 129,
    ...U11_WAIVER,
  },
  {
    region: "top-bar",
    element: '[data-part="version"]',
    property: "text",
    reason:
      "the board says v1; the page shows the build's release tag, untagged until one exists (rule 3)",
    issue: 129,
    ...U11_WAIVER,
  },
  {
    region: "top-bar",
    element: '[data-part="version"]',
    property: "width",
    reason:
      "the word untagged is wider than v1: the tag is 29.6 → 70.4 px wide at 1440 and 820, and 36 → 68.4 px at 390",
    issue: 129,
    ...U11_WAIVER,
  },
  {
    region: "top-bar",
    element: ".who, at 1440",
    property: "x",
    reason: "it follows the wider tag, so it starts 40.8 px later (297.6 → 338.4)",
    issue: 129,
    ...U11_WAIVER,
  },
  {
    region: "top-bar",
    element: ".sp, at 1440 and 820",
    property: "x and width",
    reason:
      "the spacer after the who line (1440) or the tag (820) starts 40.8 px later and is 40.8 px narrower, so what follows it stays put: x 539.2 → 580 at 1440 and 297.6 → 338.4 at 820; its width differs by board (674.8 → 634 at idle@1440, 153.6 → 112.8 at answer@820)",
    issue: 129,
    ...U11_WAIVER,
  },
];

const BOOT_MARK_STILL: Waiver = {
  region: "boot",
  element: ".boot__id .mark",
  property: "opacity",
  reason:
    "the board was captured mid-blink (0.3); the held frame runs no animation (spec 03 section 9.2), so the mark is at 1",
  ...U11_WAIVER,
};

/**
 * U-15's waivers (D-054). The boot boards were drawn before the owner brought colour back to the
 * boot: on them every value is text-primary and the mark is the text colour. The page colours each
 * value by the board part its line names (the agent's amber for identity, model and limits, the
 * context cyan for content, the tool violet for tools and mcp, the evaluator green for the input
 * gate; release stays text-primary) and draws the mark in the agent's amber. D-054 item 4 lets the
 * task waive the colour until the canvas is re-pinned; this task does not re-pin it.
 */
const BOOT_COLOURS: readonly Waiver[] = [
  {
    region: "boot",
    element: ".boot li .r[data-k]",
    property: "color",
    reason:
      "each value takes the signal of the board part its line names (D-054 item 1); the boards draw every value in text-primary",
    approvedBy: "the owner, D-054",
    approvedOn: "2026-12-04",
  },
  {
    region: "boot",
    element: ".boot__id .mark",
    property: "color",
    reason: "the mark is the agent's amber (D-054 item 2); the boards draw it in the text colour",
    approvedBy: "the owner, D-054",
    approvedOn: "2026-12-04",
  },
];

const GATE_PHONE_CHECKS: Waiver = {
  region: "gate",
  element: "ol.gate__checks and its items, at 390",
  property: "visibility and box",
  reason:
    "the board hides the checks with visibility; the page takes them out of the layout and keeps them in the accessible tree (spec 02 section 3.4). Neither draws them",
  ...U11_WAIVER,
};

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
  ...U11_WAIVER,
};

const ANSWER_CARD_TEXT_Y_390: Waiver = {
  ...ANSWER_CARD_TEXT_Y,
  element:
    "what follows a wrapped line in the project .card, the .sources' ids and .follow, at 390",
  reason:
    "the run's own card text and source ids wrap to other line counts at 390, so what follows them sits elsewhere",
  ...U11_WAIVER,
};

const DRAWER_CLOSED_HEIGHT: Waiver = {
  region: "drawer",
  element: "section.drawer and .drawer__b, closed",
  property: "height",
  reason:
    "closed, the board keeps v18's last --drawer-h; the page keeps the selected panel's height, so opening only moves it; only the bar shows either way",
  ...U7_WAIVER,
};

const DRAWER_CLOSED_PANELS: Waiver = {
  region: "drawer",
  element: ".drawer__b and its subtree, closed",
  property: "visibility",
  reason:
    "D-041: closed, the panels are hidden so nothing in them takes focus; the board draws them visible behind the transform",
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
    approvedBy: "Claude under D-051 (delegated by the owner, D-037)",
    approvedOn: "2026-12-04",
  },
  {
    region: "drawer",
    element: "#panel-trace .totals and its cells; at 390 section.drawer and .drawer__b",
    property: "y; at 390 height",
    reason:
      "the totals follow the taller JSON, and at 390 the drawer in the page flow grows with its panel",
    approvedBy: "Claude under D-051 (delegated by the owner, D-037)",
    approvedOn: "2026-12-04",
  },
];

/**
 * D-044 item 2: a timeline bar is exactly as wide as its measured duration, so a bar shorter than
 * the board's 12 px of padding is drawn narrower than the board draws it (v18's padding widens it).
 * Each such bar of a board is waived for its width and its padding; the choice is meant to last.
 */
function shortBars(names: readonly string[]): readonly Waiver[] {
  return names.flatMap((name) =>
    (["width", "padding"] as const).map((property) => ({
      region: "timeline" as const,
      element: `img "${name}"`,
      property,
      reason:
        "a bar is as wide as its measured duration (rule 3); the board's 6 px padding widens one shorter than 12 px",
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
    ...U12_WAIVER,
  },
  {
    region: "drawer",
    element: "#panel-mcp p.mcp-note, and what follows it in the panel",
    property: "presence and y",
    reason:
      "until the MCP route is in the built tree the tab says the command does not work yet (rule 3); the note is 32 px plus the pane's gap, and what follows sits that much lower",
    issue: 122,
    ...U12_WAIVER,
  },
  {
    region: "drawer",
    element: "#panel-mcp pre#mcp-out, the pane and, at 390, the drawer",
    property: "text and height",
    reason:
      "the board prints a JSON-RPC envelope with an id and a result body; a trace holds neither, so the page prints the request and the reply from the call's own fields (spec 05 section 6) and the block is shorter",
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
    issue: 115,
    ...U12_WAIVER,
  },
  {
    region: "drawer",
    element: '#panel-colophon .col-rows: the "mcp" row',
    property: "presence",
    reason:
      "mcp-handler is not installed until W-1, so its row is not shown (rule 3) and the rows and the pane are one row shorter",
    issue: 122,
    ...U12_WAIVER,
  },
  {
    region: "drawer",
    element: '#panel-colophon .col-rows: the "version" row, and the .sig line',
    property: "text and tag",
    reason:
      "the board says v1; the page shows the build's release tag linking to its release, or untagged, which links nowhere, as the top bar does (D-048)",
    issue: 129,
    ...U12_WAIVER,
  },
  {
    region: "drawer",
    element: "#panel-colophon the house rules' heading",
    property: "tag and id",
    reason:
      "the board's heading is div#rules-h and its list ol#rules; the page's heading is h3#rules, the anchor /rules focuses (spec 03 section 5.5), and the list has no id",
    ...U12_WAIVER,
  },
  {
    region: "drawer",
    element: "#panel-colophon .rules li::before",
    property: "content",
    reason:
      "the board counts the list from 01; each house rule carries its own number in spec 00 section 4 (03 to 08)",
    ...U12_WAIVER,
  },
];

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
    waived: [BOOT_MARK_STILL, ...BOOT_COLOURS],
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
    waived: [...U2_WAIVERS, DRAWER_CLOSED_HEIGHT, DRAWER_CLOSED_PANELS, ...UNTAGGED],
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
    waived: [...U2_WAIVERS, DRAWER_OPEN_HEIGHT, ...UNTAGGED],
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
      ...U2_WAIVERS,
      DRAWER_CLOSED_HEIGHT,
      DRAWER_CLOSED_PANELS,
      ...shortBars([
        "#1 get_roles · open (t 2400–2420 ms)",
        "#2 get_skills · open (t 2410–2420 ms)",
        "#3 get_projects · open (t 2420–2420 ms)",
      ]),
      ...UNTAGGED,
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
    waived: [...U2_WAIVERS, DRAWER_OPEN_HEIGHT, ...UNTAGGED],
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
    waived: [...U2_WAIVERS, ...TRACE_RUN_TEXT, ...UNTAGGED],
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
    waived: [...U2_WAIVERS, ...UNTAGGED, ...MCP_TAB],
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
    waived: [...U2_WAIVERS, ...UNTAGGED, ...COLOPHON_TAB],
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
    waived: [BOOT_MARK_STILL, ...BOOT_COLOURS],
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
    waived: [...U2_WAIVERS, DRAWER_CLOSED_HEIGHT, DRAWER_CLOSED_PANELS, ...UNTAGGED],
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
    waived: [...U2_WAIVERS, DRAWER_OPEN_HEIGHT, ...UNTAGGED],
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
      enforced("timeline"), // U-7 compared it with the answer channel's ticks (#157, D-045)
      enforced("tools"), // U-5
      enforced("drawer"), // U-7 compared it (D-045)
    ],
    interactions: [],
    waived: [
      ...U2_WAIVERS,
      DRAWER_CLOSED_HEIGHT,
      DRAWER_CLOSED_PANELS,
      ...shortBars([
        "#1 get_roles · open (t 2400–2420 ms)",
        "#2 get_skills · open (t 2410–2420 ms)",
        "#3 get_projects · open (t 2420–2420 ms)",
      ]),
      ...UNTAGGED,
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
      enforced("timeline"), // U-7 compared it with the answer channel's ticks (#157, D-045)
      enforced("tools"), // U-7 compared it (D-045)
      enforced("drawer"), // U-7 compared it (D-045)
    ],
    interactions: [],
    waived: [
      ...U2_WAIVERS,
      DRAWER_OPEN_HEIGHT,
      ANSWER_CARD_TEXT_HEIGHT,
      ANSWER_CARD_TEXT_Y,
      ...UNTAGGED,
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
      enforced("timeline"), // U-7 compared it with the answer channel's ticks (#157, D-045)
      enforced("tools"), // U-7 compared it (D-045)
      enforced("drawer"), // U-8 compared it (D-051)
    ],
    interactions: [],
    waived: [...U2_WAIVERS, DRAWER_OPEN_HEIGHT, ...TRACE_RUN_TEXT, ...UNTAGGED],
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
    waived: [...U2_WAIVERS, DRAWER_OPEN_HEIGHT, ...UNTAGGED, ...MCP_TAB],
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
    waived: [...U2_WAIVERS, DRAWER_OPEN_HEIGHT, ...UNTAGGED, ...COLOPHON_TAB],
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
    waived: [BOOT_MARK_STILL, ...BOOT_COLOURS],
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
    waived: [...U2_WAIVERS, ...UNTAGGED, GATE_PHONE_CHECKS],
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
    waived: [...U2_WAIVERS, ...UNTAGGED, GATE_PHONE_CHECKS],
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
      enforced("timeline"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("tools"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("drawer"), // U-11 compared it: no longer 8 px high (D-048)
    ],
    interactions: [],
    waived: [
      ...U2_WAIVERS,
      ...shortBars([
        "#1 get_roles · open (t 2400–2420 ms)",
        "#2 get_skills · open (t 2410–2420 ms)",
        "#3 get_projects · open (t 2420–2420 ms)",
      ]),
      ...UNTAGGED,
      GATE_PHONE_CHECKS,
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
      enforced("timeline"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("tools"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("drawer"), // U-11 compared it: no longer 8 px high (D-048)
    ],
    interactions: [],
    waived: [
      ...U2_WAIVERS,
      ...shortBars(["#4 get_projects · 260 ms (t 3900–4160 ms)"]),
      ...UNTAGGED,
      GATE_PHONE_CHECKS,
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
      enforced("timeline"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("tools"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("drawer"), // U-8 compared it (D-051)
    ],
    interactions: [],
    waived: [
      ...U2_WAIVERS,
      ...shortBars(["#4 get_projects · 260 ms (t 3900–4160 ms)"]),
      ...UNTAGGED,
      GATE_PHONE_CHECKS,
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
      enforced("context"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("ask"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("gate"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("agent"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("timeline"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("tools"), // U-11 compared it: no longer 8 px high (D-048)
      enforced("drawer"), // U-12 compared it (D-052)
    ],
    interactions: [],
    waived: [
      ...U2_WAIVERS,
      ...shortBars(["#1 get_skills · 41 ms (t 3–44 ms)"]),
      ...UNTAGGED,
      GATE_PHONE_CHECKS,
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
    waived: [...U2_WAIVERS, GATE_PHONE_CHECKS, ...UNTAGGED, ...COLOPHON_TAB],
  },
];
