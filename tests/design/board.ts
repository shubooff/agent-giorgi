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
  stateOf,
  type Waiver,
} from "../../design/manifest.ts";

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
): Promise<BoardExtract> {
  const open = async (url: string, request: ExtractRequest): Promise<RegionExtract[]> => {
    const context = await browser.newContext({ viewport: board.viewport, colorScheme: "dark" });
    try {
      const page = await context.newPage();
      await page.goto(url, { waitUntil: "networkidle" });
      await settle(page);
      return await page.evaluate<RegionExtract[]>(extractScript(request));
    } finally {
      await context.close();
    }
  };
  const [b, p] = await Promise.all([
    open(`${origins.boards}/${board.board}`, requestFor(board, regions, "board")),
    open(`${origins.app}${board.route}`, requestFor(board, regions, "page")),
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
 * difference: it would stand ready to absorb a regression in the property it names (D-059). The
 * roles the page adds that hold on the board are checked the same way.
 */
export function checkWaivers(
  board: Board,
  reports: readonly RegionReport[],
  table: readonly AddedRole[] = ROLES_THE_PAGE_ADDS,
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
    const own = regionWaivers(board, report.region).findIndex((w) => w.index === index);
    const count = report.result.waiverElements[own] ?? 0;
    const absorbed = report.result.waived.filter((d) => d.waiver === own).length;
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
