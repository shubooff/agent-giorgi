// The design suite (spec 08 sections 4 and 5): each active board's regions against the page in the
// same state, on a flagged local production build. Run through `pnpm test:design`, which narrows it
// with DESIGN_BOARD and DESIGN_REGION and checks the build first.
//
// Per board (`planBoard` in board.ts): one test per `enforced` region (check 5.1, the region's fonts
// and its visually hidden elements), one test marked expected to fail per `expected-fail` region
// (the same checks plus an axe run over that region: it fails the run as soon as everything passes),
// one axe run over the board state's enforced regions (check 5.4), one axe test expected to fail per
// enforced region whose axe run waits for an issue (`axeExpectedFail`, D-059), and the waiver check
// of section 4.3. Checks 5.2 and 5.3 are not built (#151's pull request says why).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser } from "@playwright/test";
import { boards, type Board, type Region } from "../../design/manifest.ts";
import {
  checkWaivers,
  compareBoardRegion,
  extractBoard,
  planBoard,
  settle,
  type BoardExtract,
  type Origins,
  type RegionReport,
} from "./board.ts";

const onlyBoards = (process.env.DESIGN_BOARD ?? "").split(",").filter(Boolean);
const onlyRegion = process.env.DESIGN_REGION ?? "";
const boardsOrigin = `http://127.0.0.1:${process.env.DESIGN_BOARDS_PORT ?? 4173}`;

function regionsOf(board: Board): Region[] {
  return board.regions.filter((r) => onlyRegion === "" || r.region === onlyRegion);
}

const selected = boards.filter(
  (b) =>
    b.status === "active" &&
    (onlyBoards.length === 0 || onlyBoards.includes(b.id)) &&
    regionsOf(b).length > 0,
);

const extracts = new Map<string, Promise<BoardExtract>>();

function extractOnce(browser: Browser, board: Board, origins: Origins): Promise<BoardExtract> {
  let pending = extracts.get(board.id);
  if (!pending) {
    pending = extractBoard(browser, board, regionsOf(board), origins);
    extracts.set(board.id, pending);
  }
  return pending;
}

async function reportsOf(browser: Browser, board: Board, baseURL: string): Promise<RegionReport[]> {
  const extract = await extractOnce(browser, board, { app: baseURL, boards: boardsOrigin });
  return regionsOf(board).map((region, i) => compareBoardRegion(board, region, extract, i));
}

/** Serious and critical axe violations, one line each (section 5.4). */
async function axe(
  browser: Browser,
  board: Board,
  baseURL: string,
  regions: readonly Region[],
): Promise<string[]> {
  if (regions.length === 0) return [];
  const context = await browser.newContext({ viewport: board.viewport, colorScheme: "dark" });
  try {
    const page = await context.newPage();
    await page.goto(`${baseURL}${board.route}`, { waitUntil: "networkidle" });
    await settle(page);
    let builder = new AxeBuilder({ page });
    for (const r of regions) builder = builder.include(r.pageSelector);
    const result = await builder.analyze();
    return result.violations
      .filter((v) => v.impact === "serious" || v.impact === "critical")
      .flatMap((v) =>
        v.nodes.map((n) => `${board.id} · axe  ${v.id} (${v.impact})  ${n.target.join(" ")}`),
      );
  } finally {
    await context.close();
  }
}

test.beforeAll(async ({ baseURL }) => {
  // States are reached only on a flagged build (rule 19): /e2e/states exists on no other.
  const response = await fetch(`${baseURL}/e2e/states`);
  if (response.status !== 200)
    throw new Error(
      `${baseURL}/e2e/states answered ${response.status}: the server is not a build made with NEXT_PUBLIC_E2E=1`,
    );
});

for (const board of selected) {
  test.describe(board.id, () => {
    for (const planned of planBoard(regionsOf(board))) {
      if (planned.kind === "region") {
        const { region } = planned;
        test(planned.title, async ({ browser, baseURL }) => {
          test.fail(planned.expectFail !== null, `#${planned.expectFail ?? 0}`);
          const reports = await reportsOf(browser, board, baseURL ?? "");
          const report = reports.find((r) => r.region === region);
          if (!report) throw new Error(`${board.id} · ${region.region}: not compared`);
          // Printed as well as annotated: the list reporter shows a test's output, not its
          // annotations, and spec 08 section 5.1 reports the counts whether or not they fail.
          test.info().annotations.push({ type: "unmatched", description: report.unmatched });
          console.log(report.unmatched);
          const failures = [...report.failures];
          if (planned.withAxe)
            failures.push(...(await axe(browser, board, baseURL ?? "", [region])));
          expect(failures, [report.unmatched, ...failures].join("\n")).toEqual([]);
        });
      } else if (planned.kind === "axe") {
        test(planned.title, async ({ browser, baseURL }) => {
          test.fail(planned.expectFail !== null, `#${planned.expectFail ?? 0}`);
          const failures = await axe(browser, board, baseURL ?? "", planned.regions);
          expect(failures, failures.join("\n")).toEqual([]);
        });
      } else {
        test(planned.title, async ({ browser, baseURL }) => {
          const reports = await reportsOf(browser, board, baseURL ?? "");
          const { failures, notes } = checkWaivers(board, reports);
          for (const note of notes) {
            test.info().annotations.push({ type: "note", description: note });
            console.log(`note: ${note}`);
          }
          expect(failures, failures.join("\n")).toEqual([]);
        });
      }
    }
  });
}
