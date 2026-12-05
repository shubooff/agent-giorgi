// The design suite's comparison of one board with its page (spec 08 section 5.1), shared by the
// Playwright spec and by anyone scripting a by-hand run. The extraction itself is
// `design/extract.ts`; this file builds its requests from the manifest, waits for both sides to
// settle, and turns the result into failure lines. Erasable TypeScript only, so Node can import it.
import type { Browser, Page } from "@playwright/test";
import {
  compareRegion,
  extractScript,
  formatDifference,
  holdAnimations,
  type ExtractRequest,
  type RegionExtract,
  type RegionResult,
} from "../../design/extract.ts";
import {
  type AddedRole,
  BOARD_IDS,
  type Board,
  ROLES_THE_PAGE_ADDS,
  type Region,
  type RegionNote,
  stateOf,
  type Waiver,
} from "../../design/manifest.ts";
import { SUITE_BOUNDS, inContext } from "./bound.ts";

export type Origins = { app: string; boards: string };

export type Side = "board" | "page";

/** The waivers of a board that hold at its width, with their index in `board.waived`. */
export function waiversAt(board: Board): { waiver: Waiver; index: number }[] {
  return board.waived
    .map((waiver, index) => ({ waiver, index }))
    .filter(({ waiver }) => !waiver.match?.widths || waiver.match.widths.includes(board.width));
}

function regionWaivers(board: Board, region: Region): { waiver: Waiver; index: number }[] {
  return waiversAt(board).filter(({ waiver }) => waiver.region === region.region && waiver.match);
}

/** The roles the page adds that hold on a board (its state and width), with their index. */
export function addedRolesAt(
  board: Board,
  table: readonly AddedRole[] = ROLES_THE_PAGE_ADDS,
): { entry: AddedRole; index: number }[] {
  return table
    .map((entry, index) => ({ entry, index }))
    .filter(
      ({ entry }) =>
        (!entry.states || entry.states.includes(stateOf(board))) &&
        (!entry.widths || entry.widths.includes(board.width)),
    );
}

function regionRoles(
  board: Board,
  region: Region,
  table: readonly AddedRole[],
): { entry: AddedRole; index: number }[] {
  return addedRolesAt(board, table).filter(({ entry }) => entry.region === region.region);
}

export function requestFor(
  board: Board,
  regions: readonly Region[],
  side: Side,
  table: readonly AddedRole[] = ROLES_THE_PAGE_ADDS,
): ExtractRequest {
  return {
    regions: regions.map((r) => ({
      region: r.region,
      selector: side === "board" ? r.boardSelector : r.pageSelector,
      hidden: side === "page" ? (r.hidden ?? []).map((h) => h.selector) : [],
      waivers: regionWaivers(board, r).map(({ waiver }) => waiver.match?.selector ?? ""),
      fromRun: (r.textFromRun ?? []).map((t) => t.selector),
      addedRoles:
        side === "page" ? regionRoles(board, r, table).map(({ entry }) => entry.selector) : [],
    })),
  };
}

/**
 * Waits until a side is still: its fonts loaded, a beat for the island to hydrate and lay out,
 * then every running animation held at its start (an infinite one) or its end (a finite one), so
 * the two sides are read at the same instant of the same choreography (D-058 item 6).
 */
export async function settle(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForTimeout(400);
  await page.evaluate(holdAnimations);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
}

export type BoardExtract = { board: RegionExtract[]; page: RegionExtract[] };

export async function extractBoard(
  browser: Browser,
  board: Board,
  regions: readonly Region[],
  origins: Origins,
  deadline?: number | undefined,
): Promise<BoardExtract> {
  // Each side's context open, page work and context close are bounded and named, and cut to the
  // test's `deadline` (#195, section 5.7).
  const open = (side: Side, url: string, request: ExtractRequest): Promise<RegionExtract[]> =>
    inContext(
      () => browser.newContext({ viewport: board.viewport, colorScheme: "dark" }),
      `${board.id} · extract the ${side}`,
      async (context) => {
        const page = await context.newPage();
        await page.goto(url, { waitUntil: "networkidle" });
        await settle(page);
        return await page.evaluate<RegionExtract[]>(extractScript(request));
      },
      { ...SUITE_BOUNDS, deadline },
    );
  const [b, p] = await Promise.all([
    open("board", `${origins.boards}/${board.board}`, requestFor(board, regions, "board")),
    open("page", `${origins.app}${board.route}`, requestFor(board, regions, "page")),
  ]);
  return { board: b, page: p };
}

export type RegionReport = {
  region: Region;
  result: RegionResult;
  /** One line per failure, board value first (spec 08 section 6). */
  failures: string[];
  /** The unmatched counts per side, reported whether or not they fail. */
  unmatched: string;
};

export function compareBoardRegion(
  board: Board,
  region: Region,
  extract: BoardExtract,
  index: number,
  table: readonly AddedRole[] = ROLES_THE_PAGE_ADDS,
): RegionReport {
  const b = extract.board[index];
  const p = extract.page[index];
  if (!b || !p) throw new Error(`${board.id} · ${region.region}: no extraction`);
  const waivers = regionWaivers(board, region).map(({ waiver }) => ({
    selector: waiver.match?.selector ?? "",
    properties: waiver.match?.properties ?? [],
  }));
  const roles = regionRoles(board, region, table).map(({ entry }) => entry.role);
  const result = compareRegion(b, p, waivers, BOARD_IDS, roles);
  const prefix = `${board.id} · ${region.region}`;
  const failures = result.differences.map((d) => formatDifference(prefix, d));
  for (const f of result.fonts) failures.push(`${prefix}  font ${f}`);
  for (const h of p.visuallyHidden)
    if (!h.listed)
      failures.push(
        `${prefix}  ${h.label}  visually hidden "${h.text}" and not listed in the region's hidden`,
      );
  const unmatched = `${prefix}  board-side ${result.unmatched.board} unmatched, page-side ${result.unmatched.page}`;
  return { region, result, failures, unmatched };
}

/**
 * The waiver check of spec 08 section 4.3 over the regions that ran: a waiver the suite cannot
 * read (no `match`) fails, so does a stale one, whose selector matched no drawn element of its
 * region on either side, and so does an unused one, which matched elements but absorbed no
 * difference: it would stand ready to absorb a regression in the property it names (D-059). A
 * contrast waiver's uses are the `incomplete` nodes the board's axe runs gave it (`axeAbsorbed`, by
 * index into `board.waived`; D-063). The roles the page adds that hold on the board are checked the
 * same way.
 */
export function checkWaivers(
  board: Board,
  reports: readonly RegionReport[],
  table: readonly AddedRole[] = ROLES_THE_PAGE_ADDS,
  axeAbsorbed: ReadonlyMap<number, number> = new Map(),
): { failures: string[] } {
  const failures: string[] = [];
  const ran = new Map(reports.map((r) => [r.region.region, r]));
  for (const { waiver, index } of waiversAt(board)) {
    const report = ran.get(waiver.region);
    if (!report) continue;
    const label = `${board.id} · ${waiver.region}  waiver ${index} (${waiver.element}, ${waiver.property})`;
    if (!waiver.match) {
      failures.push(`${label}  has no match: the suite cannot apply it`);
      continue;
    }
    if (
      waiver.match.properties.includes(CONTRAST_RULE) &&
      (waiver.match.messageKeys ?? []).length === 0
    ) {
      failures.push(`${label}  names no messageKey: it would absorb axe's every reason`);
      continue;
    }
    const own = regionWaivers(board, report.region).findIndex((w) => w.index === index);
    const count = report.result.waiverElements[own] ?? 0;
    // A contrast waiver absorbs axe's incomplete nodes, not differences (section 5.4, D-063).
    const absorbed =
      report.result.waived.filter((d) => d.waiver === own).length + (axeAbsorbed.get(index) ?? 0);
    if (count === 0)
      failures.push(`${label}  is stale: "${waiver.match.selector}" matches no drawn element`);
    else if (absorbed === 0)
      failures.push(`${label}  matches ${count} elements and absorbs no difference`);
  }
  // The roles the page adds are checked the same way (D-059): an entry that holds on this board and
  // matches no drawn page element of its region is stale, and one that excuses no pair is unused.
  for (const { entry, index } of addedRolesAt(board, table)) {
    const report = ran.get(entry.region);
    if (!report) continue;
    const own = regionRoles(board, report.region, table).findIndex((r) => r.index === index);
    const label = `${board.id} · ${entry.region}  added role ${index} (${entry.role} on "${entry.selector}")`;
    const count = report.result.addedRoleElements[own] ?? 0;
    const uses = report.result.addedRoleUses[own] ?? 0;
    if (count === 0) failures.push(`${label}  is stale: it matches no drawn page element`);
    else if (uses === 0)
      failures.push(`${label}  matches ${count} elements and excuses no role on this board`);
  }
  return { failures };
}

/**
 * One test of a board's run of the suite (spec 08 sections 4.2 and 5.4): a region's check 5.1, an
 * axe run over some regions, or the waiver check. `expectFail` is the issue a test marked expected
 * to fail waits for, or null.
 */
export type PlannedTest =
  | { kind: "region"; title: string; region: Region; withAxe: boolean; expectFail: number | null }
  | { kind: "axe"; title: string; regions: Region[]; expectFail: number | null }
  | { kind: "waivers"; title: string };

/**
 * The tests one board runs over the given regions, in order. An `enforced` region's check 5.1 is
 * one test that must pass. An `expected-fail` region (not built yet) is one test expected to fail
 * that also runs axe over the region (spec 08 section 4.2). An enforced region whose axe run waits
 * for an issue (`axeExpectedFail`) keeps its check 5.1 enforced, is left out of the board's axe run,
 * and gets one axe test of its own expected to fail (section 5.4, D-059): only axe may fail there.
 */
export function planBoard(regions: readonly Region[]): PlannedTest[] {
  const out: PlannedTest[] = [];
  const waiting: PlannedTest[] = [];
  for (const region of regions) {
    if (region.status === "expected-fail") {
      out.push({
        kind: "region",
        title: `${region.region} (expected to fail, #${region.issue})`,
        region,
        withAxe: true,
        expectFail: region.issue,
      });
      continue;
    }
    out.push({ kind: "region", title: region.region, region, withAxe: false, expectFail: null });
    if (region.axeExpectedFail !== undefined)
      waiting.push({
        kind: "axe",
        title: `${region.region} axe (expected to fail, #${region.axeExpectedFail})`,
        regions: [region],
        expectFail: region.axeExpectedFail,
      });
  }
  out.push({
    kind: "axe",
    title: "axe",
    regions: regions.filter((r) => r.status === "enforced" && r.axeExpectedFail === undefined),
    expectFail: null,
  });
  out.push(...waiting);
  out.push({ kind: "waivers", title: "waivers" });
  return out;
}

/* ------------------------------------------------------------------------------------------ */
/* Check 5.4: axe                                                                               */
/* ------------------------------------------------------------------------------------------ */

/**
 * What the suite takes out of axe's view for its axe runs, and only there (spec 08 section 5.4,
 * D-063). Each is decoration drawn over the regions' text: an `aria-hidden` layer, holding no text
 * where it lies inside a region, or a pseudo-element with no content. axe works out the ground
 * behind a word from what is stacked over it, so at 1440 and 820, where the wire layer and the
 * tickets' layer lie over the three columns, it left every word there `incomplete` and measured
 * none (#181). The suite hides them with a stylesheet it adds to its own copy of the page after
 * the page has settled; the page's markup, styles and z-order are not changed for the test.
 * `outOfViewProblems` fails the run if an entry ever matches something that is not decoration.
 */
export const AXE_OUT_OF_VIEW: readonly RegionNote[] = [
  {
    selector: ".wires",
    reason:
      "the wire layer (spec 02 section 11): an aria-hidden SVG over the whole board, under the columns' text in paint but over it in axe's stack (imgNode)",
  },
  {
    selector: ".tickets",
    reason:
      "the tickets' layer: an aria-hidden layer over the whole board (z-index 4), so every word of the three columns is overlapped in axe's stack (bgOverlap)",
  },
  {
    selector: '.tool[data-s="active"]::after',
    reason:
      "an active tool card's scan line, a hairline pseudo-element with no content that sweeps over the card's words; axe gives up on any word under a pseudo-element (pseudoContent)",
  },
  {
    selector: ".run__grid",
    reason: "the timeline's grid lines: aria-hidden, 1 px, drawn over the tracks and their labels",
  },
  {
    selector: ".run__now",
    reason: "the timeline's now line: aria-hidden, 1 px, drawn over the tracks and their labels",
  },
];

/** The stylesheet that takes the layers out of axe's view (every one is positioned absolutely). */
export function outOfViewStyle(notes: readonly RegionNote[] = AXE_OUT_OF_VIEW): string {
  if (notes.length === 0) return "";
  return `${notes.map((n) => n.selector).join(",\n")} { display: none !important; }`;
}

/**
 * In the page, before the stylesheet goes in: one line per entry that matches something other
 * than decoration. An element must be `aria-hidden="true"`, and inside a compared region it must
 * hold no text (the tickets' labels lie outside every region); a pseudo-element must have no
 * content. Self-contained, so it can be sent to the page.
 */
export function outOfViewProblems(selectors: readonly string[]): string[] {
  const problems: string[] = [];
  for (const selector of selectors) {
    const pseudo = /::(before|after)$/.exec(selector);
    const host = pseudo ? selector.slice(0, pseudo.index) : selector;
    for (const element of document.querySelectorAll(host)) {
      if (pseudo) {
        const content = getComputedStyle(element, `::${pseudo[1]}`).content;
        if (content !== "none" && content !== "normal" && content !== '""')
          problems.push(`${selector} has content ${content}`);
        continue;
      }
      if (element.getAttribute("aria-hidden") !== "true")
        problems.push(`${selector} matches an element that is not aria-hidden`);
      const region = element.closest("[data-region]");
      const name = region?.getAttribute("data-region") ?? "board";
      if (name !== "board" && (element.textContent ?? "").trim() !== "")
        problems.push(`${selector} matches an element with text inside the ${name} region`);
    }
  }
  return problems;
}

/** What the suite learns in the page about one node axe reports (`describeAxeNodes`). */
export type AxeNodeInfo = {
  /** The compared region the node lies in, or null. */
  region: string | null;
  /** The indices, into the selectors given, of the contrast waivers whose selector it matches. */
  waivers: number[];
  /**
   * The compared region whose opaque element lies over every sampled point of the node's text,
   * or null: text the open drawer covers, which nobody can see (D-063).
   */
  coveredBy: string | null;
};

/**
 * In the page, for each axe target (a selector in the top document): its region, the contrast
 * waivers it matches and whether it is covered. Covered means that at the centre and the four
 * inset corners of every line box of its text, the topmost element is neither the node, inside it,
 * nor around it, belongs to another compared region, is fully opaque on the way up to the
 * document, and has, on the way up to that region, an opaque background whose box holds the
 * point. Anything less, a point outside the viewport included, is not covered. A background whose
 * alpha cannot be read throws, naming it, rather than counting as opaque or not (review of batch
 * b-14, finding 5). Self-contained, so it can be sent to the page.
 */
export function describeAxeNodes(input: {
  targets: readonly string[];
  regions: readonly { name: string; selector: string }[];
  waivers: readonly string[];
}): AxeNodeInfo[] {
  const alpha = (value: string): number => {
    const v = value.trim();
    if (v === "transparent") return 0;
    const fn = /^(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\((.*)\)$/.exec(v);
    const body = fn?.[2];
    if (fn === null || body === undefined)
      throw new Error(`describeAxeNodes: cannot read the alpha of the background "${value}"`);
    let a: string | undefined;
    if (body.includes("/")) a = body.slice(body.lastIndexOf("/") + 1).trim();
    else if (body.includes(",")) a = body.split(",")[3]?.trim();
    if (a === undefined) return 1;
    const n = a.endsWith("%") ? Number(a.slice(0, -1)) / 100 : Number(a);
    if (a === "" || !Number.isFinite(n))
      throw new Error(`describeAxeNodes: cannot read the alpha of the background "${value}"`);
    return n;
  };
  const regionOf = (element: Element): string | null => {
    for (const r of input.regions) if (element.closest(r.selector) !== null) return r.name;
    return null;
  };
  const coverAt = (element: Element, x: number, y: number): string | null => {
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return null;
    const top = document.elementFromPoint(x, y);
    if (top === null || element.contains(top) || top.contains(element)) return null;
    const region = input.regions.find((r) => top.closest(r.selector) !== null);
    if (region === undefined) return null;
    const root = top.closest(region.selector);
    if (root === null || root.contains(element)) return null;
    // Opacity counts all the way up, since a translucent wrapper above the region shows what is
    // under it too; a background counts only up to the region and only where its box holds the
    // point, since an opaque card does not cover what lies beside it.
    let opaque = false;
    let inRegion = true;
    for (let e: Element | null = top; e !== null; e = e.parentElement) {
      const style = getComputedStyle(e);
      if (Number(style.opacity) < 1) return null;
      if (inRegion && alpha(style.backgroundColor) >= 1) {
        const box = e.getBoundingClientRect();
        if (x >= box.left && x < box.right && y >= box.top && y < box.bottom) opaque = true;
      }
      if (e === root) inRegion = false;
    }
    return opaque ? region.name : null;
  };
  const covered = (element: Element): string | null => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const boxes = [...range.getClientRects()].filter((r) => r.width >= 2 && r.height >= 2);
    if (boxes.length === 0) return null;
    let by: string | null = null;
    for (const r of boxes) {
      const points: [number, number][] = [
        [r.left + r.width / 2, r.top + r.height / 2],
        [r.left + 1, r.top + 1],
        [r.right - 1, r.top + 1],
        [r.left + 1, r.bottom - 1],
        [r.right - 1, r.bottom - 1],
      ];
      for (const [x, y] of points) {
        const cover = coverAt(element, x, y);
        if (cover === null) return null;
        by = cover;
      }
    }
    return by;
  };
  return input.targets.map((target) => {
    const element = document.querySelector(target);
    if (element === null) return { region: null, waivers: [], coveredBy: null };
    const waivers: number[] = [];
    input.waivers.forEach((selector, i) => {
      if (element.matches(selector)) waivers.push(i);
    });
    return { region: regionOf(element), waivers, coveredBy: covered(element) };
  });
}

/** The parts of an axe result the suite reads; `@axe-core/playwright`'s result is one. */
export type AxeCheckLite = { data?: unknown };
export type AxeNodeLite = {
  target: readonly unknown[];
  any: readonly AxeCheckLite[];
  all: readonly AxeCheckLite[];
  none: readonly AxeCheckLite[];
};
export type AxeRuleLite = { id: string; impact?: string | null; nodes: readonly AxeNodeLite[] };
export type AxeResultLite = {
  passes: readonly AxeRuleLite[];
  violations: readonly AxeRuleLite[];
  incomplete: readonly AxeRuleLite[];
};

/** The rule whose `incomplete` results fail the run, and the property a waiver names for it. */
export const CONTRAST_RULE = "color-contrast";

/** A node's selector, as `describeAxeNodes` takes it; null for one inside a frame or shadow root. */
export function axeTarget(node: AxeNodeLite): string | null {
  const [first, ...rest] = node.target;
  return rest.length === 0 && typeof first === "string" ? first : null;
}

/** Why axe left a node incomplete: the `messageKey` of its checks, or `unknown`. */
export function messageKeyOf(node: AxeNodeLite): string {
  for (const check of [...node.any, ...node.all, ...node.none]) {
    const data = check.data;
    if (typeof data === "object" && data !== null && "messageKey" in data) {
      const key = (data as { messageKey: unknown }).messageKey;
      if (typeof key === "string" && key !== "") return key;
    }
  }
  return "unknown";
}

/** The contrast waivers of a board at its width over these regions, with their index. */
export function contrastWaivers(
  board: Board,
  regions: readonly Region[],
): { waiver: Waiver; index: number }[] {
  const names = new Set(regions.map((r) => r.region));
  return waiversAt(board).filter(
    ({ waiver }) => names.has(waiver.region) && waiver.match?.properties.includes(CONTRAST_RULE),
  );
}

export type AxeOutcome = {
  /** One line per failure (spec 08 section 6). */
  failures: string[];
  /** For each waiver index of `board.waived`, how many incomplete nodes it absorbed. */
  absorbed: Map<number, number>;
  /** What axe measured of contrast, printed for every run whether or not it fails. */
  summary: string;
};

/**
 * Turns one axe run over some regions into the suite's lines (spec 08 section 5.4, D-063): every
 * serious or critical violation fails; so does every `incomplete` `color-contrast` node, named with
 * axe's `messageKey`, unless the open drawer covers it (`coveredBy`) or a contrast waiver of its own
 * region matches it and names that `messageKey`, which then counts as used. `info` is `describeAxeNodes`'s answer by target.
 */
export function axeFindings(
  board: Board,
  regions: readonly Region[],
  result: AxeResultLite,
  info: ReadonlyMap<string, AxeNodeInfo>,
): AxeOutcome {
  const prefix = `${board.id} · axe`;
  const waivers = contrastWaivers(board, regions);
  const failures: string[] = [];
  const absorbed = new Map<number, number>();
  for (const v of result.violations)
    if (v.impact === "serious" || v.impact === "critical")
      for (const n of v.nodes)
        failures.push(`${prefix}  ${v.id} (${v.impact})  ${n.target.join(" ")}`);
  const count = (list: readonly AxeRuleLite[]): number =>
    list.filter((r) => r.id === CONTRAST_RULE).reduce((sum, r) => sum + r.nodes.length, 0);
  let incomplete = 0;
  let covered = 0;
  let waived = 0;
  for (const rule of result.incomplete) {
    if (rule.id !== CONTRAST_RULE) continue;
    for (const node of rule.nodes) {
      incomplete++;
      const target = axeTarget(node);
      const about = target === null ? undefined : info.get(target);
      const key = messageKeyOf(node);
      if (about?.coveredBy) {
        covered++;
        continue;
      }
      // A contrast waiver absorbs only the reasons it names (review of batch b-14, finding 4).
      const first =
        about === undefined
          ? undefined
          : waivers.find(
              ({ waiver }, i) =>
                waiver.region === about.region &&
                about.waivers.includes(i) &&
                (waiver.match?.messageKeys ?? []).includes(key),
            );
      if (first !== undefined) {
        absorbed.set(first.index, (absorbed.get(first.index) ?? 0) + 1);
        waived++;
        continue;
      }
      const where = about?.region ? `  in ${about.region}` : "";
      failures.push(
        `${prefix}  ${CONTRAST_RULE} incomplete (${key})  ${node.target.join(" ")}${where}  axe measured no contrast`,
      );
    }
  }
  const names = regions.map((r) => r.region).join(", ");
  const summary =
    `${prefix}  ${CONTRAST_RULE} over ${names}: ${count(result.passes)} passed, ` +
    `${count(result.violations)} failed, ${incomplete} incomplete ` +
    `(${covered} covered by another region, ${waived} waived, ${incomplete - covered - waived} failing)`;
  return { failures, absorbed, summary };
}
