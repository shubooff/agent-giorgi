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

const SPACE_2 = 8;
// A chip's mark: a 6px box inside its hairline border, then 6px to the words (spec 07 section 3.4).
const MARK = 8 + 6;
// Sub-pixel layout: a box edge may land a fraction of a pixel past another.
const EPSILON = 0.5;

type Chip = { check: string; left: number; right: number; textLeft: number; textRight: number };
type Row = { left: number; right: number; clientWidth: number; scrollWidth: number; chips: Chip[] };

for (const width of [1440, 820]) {
  for (const state of ["idle", "running", "answer", "trace", "mcp"]) {
    test(`the gate's checks fit their row in ${state} at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 820 ? 1180 : 900 });
      await page.goto(`/?state=${state}`);
      await page.evaluate(() => document.fonts.ready);
      const list = page.locator('[data-region="gate"] ol');
      await expect(list.locator("li")).toHaveCount(4);
      const row: Row = await list.evaluate((ol) => {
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

      expect(row.scrollWidth, "the row scrolls past its box").toBeLessThanOrEqual(row.clientWidth);
      for (const chip of row.chips) {
        expect(chip.left, `${chip.check} starts before the row`).toBeGreaterThanOrEqual(
          row.left - EPSILON,
        );
        expect(chip.right, `${chip.check} ends after the row`).toBeLessThanOrEqual(
          row.right + EPSILON,
        );
        expect(
          chip.textLeft - chip.left,
          `${chip.check}'s mark is squeezed`,
        ).toBeGreaterThanOrEqual(MARK - EPSILON);
        expect(chip.textRight, `${chip.check}'s words run past its chip`).toBeLessThanOrEqual(
          chip.right + EPSILON,
        );
      }
      for (const [index, chip] of row.chips.slice(1).entries()) {
        const before = row.chips[index];
        if (before === undefined) throw new Error("no chip before");
        expect(chip.left - before.right, `the gap before ${chip.check}`).toBeGreaterThanOrEqual(
          SPACE_2 - EPSILON,
        );
      }
    });
  }
}
