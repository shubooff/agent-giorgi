// The design suite (spec 08 sections 4 and 5): each active board's regions against the page in the
// same state, on a flagged local production build. Run through `pnpm test:design`, which narrows it
// with DESIGN_BOARD and DESIGN_REGION and checks the build first.
//
// Per board (`planBoard` in board.ts): one test per `enforced` region (check 5.1, the region's fonts
// and its visually hidden elements), one test marked expected to fail per `expected-fail` region
// (the same checks plus an axe run over that region: it fails the run as soon as everything passes),
// one axe run over the board state's enforced regions (check 5.4), one axe test expected to fail per
// enforced region whose axe run waits for an issue (`axeExpectedFail`, D-059), and the waiver check
// of section 4.3. An axe run takes the decoration drawn over the regions' text out of axe's view
// first, and an `incomplete` colour-contrast result fails it like a violation (D-063). Checks 5.2
// and 5.3 are not built (#151's pull request says why). Each context's open, page work and close run
// inside their own named bounds, cut to the time left in the test (`tests/design/bound.ts`,
// section 5.7, #195): each test reads its deadline first and passes it down.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser } from "@playwright/test";
import { boards, type Board, type Region } from "../../design/manifest.ts";
import {
  AXE_OUT_OF_VIEW,
  CONTRAST_RULE,
  axeFindings,
  axeTarget,
  checkWaivers,
  compareBoardRegion,
  contrastWaivers,
  describeAxeNodes,
  extractBoard,
  outOfViewProblems,
  outOfViewStyle,
  planBoard,
  settle,
  type AxeOutcome,
  type BoardExtract,
  type Origins,
  type RegionReport,
} from "./board.ts";
import { SUITE_BOUNDS, deadlineOf, inContext } from "./bound.ts";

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

/** The test's deadline on `performance.now()`'s clock, read as its body starts. */
function testDeadline(): number | undefined {
  return deadlineOf(test.info().timeout);
}

/**
 * A board's two sides, extracted once and shared by its tests. The extraction runs under the
 * deadline of the test that started it, the earliest of the tests that read it.
 */
function extractOnce(
  browser: Browser,
  board: Board,
  origins: Origins,
  deadline: number | undefined,
): Promise<BoardExtract> {
  let pending = extracts.get(board.id);
  if (!pending) {
    pending = extractBoard(browser, board, regionsOf(board), origins, deadline);
    extracts.set(board.id, pending);
  }
  return pending;
}

async function reportsOf(
  browser: Browser,
  board: Board,
  baseURL: string,
  deadline: number | undefined,
): Promise<RegionReport[]> {
  const origins = { app: baseURL, boards: boardsOrigin };
  const extract = await extractOnce(browser, board, origins, deadline);
  return regionsOf(board).map((region, i) => compareBoardRegion(board, region, extract, i));
}

/**
 * One axe run over some regions of a board state (section 5.4, D-063): the page settled, the
 * decoration of `AXE_OUT_OF_VIEW` taken out of axe's view, then every serious or critical
 * violation and every `incomplete` contrast node not covered or waived is a failure. Each run is
 * made once per board and region set: the waiver test reads the same runs' uses.
 */
async function runAxe(
  browser: Browser,
  board: Board,
  baseURL: string,
  regions: readonly Region[],
  deadline: number | undefined,
): Promise<AxeOutcome> {
  if (regions.length === 0) return { failures: [], absorbed: new Map(), summary: "" };
  // The context open, page work and context close are bounded and named, and cut to the test's
  // deadline (#195, spec 08 section 5.7).
  return inContext(
    () => browser.newContext({ viewport: board.viewport, colorScheme: "dark" }),
    `${board.id} · axe over ${regions.map((r) => r.region).join(", ")}`,
    async (context) => {
      const page = await context.newPage();
      await page.goto(`${baseURL}${board.route}`, { waitUntil: "networkidle" });
      await settle(page);
      const hiding = AXE_OUT_OF_VIEW.map((n) => n.selector);
      const problems = await page.evaluate(outOfViewProblems, hiding);
      await page.addStyleTag({ content: outOfViewStyle() });
      let builder = new AxeBuilder({ page });
      for (const r of regions) builder = builder.include(r.pageSelector);
      const result = await builder.analyze();
      const targets = result.incomplete
        .filter((rule) => rule.id === CONTRAST_RULE)
        .flatMap((rule) => rule.nodes.map(axeTarget))
        .filter((t): t is string => t !== null);
      const described = await page.evaluate(describeAxeNodes, {
        targets,
        // Every region of the board, whatever is selected: a cover may be one not compared here.
        regions: board.regions.map((r) => ({ name: r.region, selector: r.pageSelector })),
        waivers: contrastWaivers(board, regions).map(({ waiver }) => waiver.match?.selector ?? ""),
      });
      const info = new Map(targets.map((t, i) => [t, described[i] ?? noInfo]));
      const outcome = axeFindings(board, regions, result, info);
      outcome.failures.unshift(...problems.map((p) => `${board.id} · axe  out of view: ${p}`));
      return outcome;
    },
    { ...SUITE_BOUNDS, deadline },
  );
}

const noInfo = { region: null, waivers: [], coveredBy: null };

const axeRuns = new Map<string, Promise<AxeOutcome>>();

function axeOnce(
  browser: Browser,
  board: Board,
  baseURL: string,
  regions: readonly Region[],
  deadline: number | undefined,
): Promise<AxeOutcome> {
  const key = `${board.id}|${regions.map((r) => r.region).join(",")}`;
  let pending = axeRuns.get(key);
  if (!pending) {
    pending = runAxe(browser, board, baseURL, regions, deadline);
    axeRuns.set(key, pending);
  }
  return pending;
}

/** Runs axe over the regions and prints what it measured of contrast; returns the failures. */
async function axe(
  browser: Browser,
  board: Board,
  baseURL: string,
  regions: readonly Region[],
  deadline: number | undefined,
): Promise<string[]> {
  const outcome = await axeOnce(browser, board, baseURL, regions, deadline);
  if (outcome.summary !== "") console.log(outcome.summary);
  return outcome.failures;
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
          const deadline = testDeadline();
          test.fail(planned.expectFail !== null, `#${planned.expectFail ?? 0}`);
          const reports = await reportsOf(browser, board, baseURL ?? "", deadline);
          const report = reports.find((r) => r.region === region);
          if (!report) throw new Error(`${board.id} · ${region.region}: not compared`);
          // Printed as well as annotated: the list reporter shows a test's output, not its
          // annotations, and spec 08 section 5.1 reports the counts whether or not they fail.
          test.info().annotations.push({ type: "unmatched", description: report.unmatched });
          console.log(report.unmatched);
          const failures = [...report.failures];
          if (planned.withAxe)
            failures.push(...(await axe(browser, board, baseURL ?? "", [region], deadline)));
          expect(failures, [report.unmatched, ...failures].join("\n")).toEqual([]);
        });
      } else if (planned.kind === "axe") {
        test(planned.title, async ({ browser, baseURL }) => {
          const deadline = testDeadline();
          test.fail(planned.expectFail !== null, `#${planned.expectFail ?? 0}`);
          const failures = await axe(browser, board, baseURL ?? "", planned.regions, deadline);
          expect(failures, failures.join("\n")).toEqual([]);
        });
      } else {
        test(planned.title, async ({ browser, baseURL }) => {
          const deadline = testDeadline();
          const reports = await reportsOf(browser, board, baseURL ?? "", deadline);
          // The contrast waivers' uses come from the board's axe runs, the same runs its axe tests
          // made (they are made once and shared).
          const absorbed = new Map<number, number>();
          for (const other of planBoard(regionsOf(board))) {
            const regions =
              other.kind === "axe"
                ? other.regions
                : other.kind === "region" && other.withAxe
                  ? [other.region]
                  : [];
            if (regions.length === 0) continue;
            const outcome = await axeOnce(browser, board, baseURL ?? "", regions, deadline);
            for (const [index, n] of outcome.absorbed)
              absorbed.set(index, (absorbed.get(index) ?? 0) + n);
          }
          const { failures } = checkWaivers(board, reports, undefined, absorbed);
          expect(failures, failures.join("\n")).toEqual([]);
        });
      }
    }
  });
}
