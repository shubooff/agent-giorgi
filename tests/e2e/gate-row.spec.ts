import type { Page } from "@playwright/test";
import { expect, test } from "./helpers/boot-seen";

// #213, D-072: the gate's checks fit their row in every state a board draws, at 1440 and at 820,
// whatever the platform rounds a glyph to. The suite runs Chromium as it comes, so on the Linux
// runner the labels are hinted (11px Geist Mono is 7px a character there, 6.6px on macOS): at 820
// the row is 340px while a pass is shown and the chips need 341.6px (macOS) or 356px (Linux) at the
// board's 16px gaps. Before the fix the page squeezed the chips to fit, and each mark shrank under
// its 8px: by up to 0.6px on macOS and 5.5px on Linux. Now a chip is never narrower than its mark and its words, the gaps narrow
// instead, never under `space-2`, and no chip reaches past the list's edges, where
// `overflow: hidden` would clip it.
// A refusal's longer verdict leaves the row no room at 820 on either platform; that is the owner's
// decision, #242, and not measured here.
//
// The review of batch b-22 (finding 2) found the row clipping off the board widths too: at 480,
// 768 and 1024, among others, while a pass is shown. A sweep from 360 to 1440 in 4px steps, in
// every state below and each refusal, on macOS and in the Linux image, found it clipping only where
// the chips do not fit even at 8px gaps: the row is narrower than the design allows (spec 07
// section 3.4, #242), not a mistake in the gaps. The second set of tests pins exactly that.

const SPACE_2 = 8;
// A chip's mark: a 6px box inside its hairline border, then 6px to the words (spec 07 section 3.4).
const MARK = 8 + 6;
// Sub-pixel layout: a box edge may land a fraction of a pixel past another.
const EPSILON = 0.5;

type Chip = { check: string; left: number; right: number; textLeft: number; textRight: number };
type Row = { left: number; right: number; clientWidth: number; scrollWidth: number; chips: Chip[] };

async function measure(page: Page): Promise<Row> {
  return page.locator('[data-region="gate"] ol').evaluate((ol) => {
    const box = ol.getBoundingClientRect();
    return {
      left: box.left,
      right: box.right,
      clientWidth: ol.clientWidth,
      scrollWidth: ol.scrollWidth,
      chips: [...ol.querySelectorAll("li")].map((li) => {
        const chip = li.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(li);
        const text = range.getBoundingClientRect();
        return {
          check: li.dataset.check ?? "",
          left: chip.left,
          right: chip.right,
          textLeft: text.left,
          textRight: text.right,
        };
      }),
    };
  });
}

// Every chip as wide as its mark and its words, and never closer to the next than `space-2`.
function expectRigidChips(row: Row): void {
  for (const chip of row.chips) {
    expect(chip.textLeft - chip.left, `${chip.check}'s mark is squeezed`).toBeGreaterThanOrEqual(
      MARK - EPSILON,
    );
    expect(chip.textRight, `${chip.check}'s words run past its chip`).toBeLessThanOrEqual(
      chip.right + EPSILON,
    );
  }
  for (const gap of gaps(row)) {
    expect(gap.width, `the gap before ${gap.check}`).toBeGreaterThanOrEqual(SPACE_2 - EPSILON);
  }
}

function gaps(row: Row): { check: string; width: number }[] {
  return row.chips.slice(1).map((chip, index) => {
    const before = row.chips[index];
    if (before === undefined) throw new Error("no chip before");
    return { check: chip.check, width: chip.left - before.right };
  });
}

function expectInsideRow(row: Row): void {
  expect(row.scrollWidth, "the row scrolls past its box").toBeLessThanOrEqual(row.clientWidth);
  for (const chip of row.chips) {
    expect(chip.left, `${chip.check} starts before the row`).toBeGreaterThanOrEqual(
      row.left - EPSILON,
    );
    expect(chip.right, `${chip.check} ends after the row`).toBeLessThanOrEqual(row.right + EPSILON);
  }
}

for (const width of [1440, 820]) {
  for (const state of ["idle", "running", "answer", "trace", "mcp"]) {
    test(`the gate's checks fit their row in ${state} at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 820 ? 1180 : 900 });
      await page.goto(`/?state=${state}`);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('[data-region="gate"] ol li')).toHaveCount(4);
      const row = await measure(page);
      expectInsideRow(row);
      expectRigidChips(row);
    });
  }
}

// Off the board widths the row fits wherever the chips fit at 8px gaps, and where they do not, the
// gaps are all at that floor: the row used all the room it has and clips at both ends, which is
// the owner's to change (#242). The widths are the review's three, the edges of the sweep's
// ranges on macOS and Linux, and widths between them where every state fits.
const OFF_BOARD = [
  440, 480, 516, 528, 560, 600, 680, 768, 796, 808, 840, 900, 960, 1024, 1048, 1064, 1100, 1144,
  1168, 1280, 1300,
];

for (const state of [
  "idle",
  "running",
  "answer",
  "trace",
  "mcp",
  ...["length", "injection", "on-topic", "personal-data"].map(
    (check) => `answer&fixture=gate-${check}-run`,
  ),
]) {
  test(`the gate's checks clip only where 8px gaps leave no room, in ${state}`, async ({
    page,
  }) => {
    await page.goto(`/?state=${state}`);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('[data-region="gate"] ol li')).toHaveCount(4);
    for (const width of OFF_BOARD) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      const row = await measure(page);
      await test.step(`at ${width}`, () => {
        expectRigidChips(row);
        const chips = row.chips.reduce((sum, chip) => sum + (chip.right - chip.left), 0);
        const room = row.right - row.left - chips - (row.chips.length - 1) * SPACE_2;
        if (room >= -EPSILON) expectInsideRow(row);
        else {
          for (const gap of gaps(row)) {
            expect(
              gap.width,
              `at ${width} the gap before ${gap.check} is above the floor`,
            ).toBeLessThanOrEqual(SPACE_2 + EPSILON);
          }
        }
      });
    }
  });
}
