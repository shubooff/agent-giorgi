// The design suite's comparison of one board with its page (spec 08 section 5.1), shared by the
// Playwright spec and by anyone scripting a by-hand run. The extraction itself is
// `design/extract.ts`; this file builds its requests from the manifest, waits for both sides to
// settle, and turns the result into failure lines. Erasable TypeScript only, so Node can import it.
import type { Browser, Page } from "@playwright/test";
import {
  compareRegion,
  extractRegions,
  formatDifference,
  holdAnimations,
  type ExtractRequest,
  type RegionExtract,
  type RegionResult,
} from "../../design/extract.ts";
import { BOARD_IDS, type Board, type Region, type Waiver } from "../../design/manifest.ts";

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

export function requestFor(board: Board, regions: readonly Region[], side: Side): ExtractRequest {
  return {
    regions: regions.map((r) => ({
      region: r.region,
      selector: side === "board" ? r.boardSelector : r.pageSelector,
      hidden: side === "page" ? (r.hidden ?? []).map((h) => h.selector) : [],
      waivers: regionWaivers(board, r).map(({ waiver }) => waiver.match?.selector ?? ""),
      fromRun: (r.textFromRun ?? []).map((t) => t.selector),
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
      return await page.evaluate(extractRegions, request);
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
): RegionReport {
  const b = extract.board[index];
  const p = extract.page[index];
  if (!b || !p) throw new Error(`${board.id} · ${region.region}: no extraction`);
  const waivers = regionWaivers(board, region).map(({ waiver }) => ({
    selector: waiver.match?.selector ?? "",
    properties: waiver.match?.properties ?? [],
  }));
  const result = compareRegion(b, p, waivers, BOARD_IDS);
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
 * read (no `match`) fails, and so does a stale one, whose selector matched no drawn element of
 * its region on either side. A waiver that matched elements but absorbed no difference is a note.
 */
export function checkWaivers(
  board: Board,
  reports: readonly RegionReport[],
): { failures: string[]; notes: string[] } {
  const failures: string[] = [];
  const notes: string[] = [];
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
      notes.push(`${label}  matches ${count} elements and absorbs no difference`);
  }
  return { failures, notes };
}
