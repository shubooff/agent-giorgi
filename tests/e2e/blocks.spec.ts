import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

// R-3 (#25): the content blocks of spec 03 §4 and spec 07 §3.11, plus the two version 2 blocks and
// the run waterfall of spec 11 §7.
//
// The sheet at `/e2e/states` renders every one of them from the sample corpus, through the real
// tools and the real builders, so what is asserted here is what the application produces. The
// stage at `/e2e/states?stage=adr` is where they are seen in place.

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

const stage = (page: Page) => page.locator(".ag-stage");

test.describe("the blocks on the component sheet", () => {
  test.use({ viewport: DESKTOP });

  test("renders one of every block, each with its sample content", async ({ page }) => {
    await page.goto("/e2e/states");
    await expect(page.getByTestId("states")).toBeVisible();

    for (const region of [
      "block-topology",
      "block-adr",
      "block-stack",
      "block-repo",
      "block-sequence",
      "block-code",
    ]) {
      await expect(page.locator(`[data-region="${region}"]`).first(), region).toBeVisible();
    }
  });

  test("every block built from sample content carries the SAMPLE tag, once", async ({ page }) => {
    await page.goto("/e2e/states");

    for (const region of [
      "block-topology",
      "block-adr",
      "block-stack",
      "block-sequence",
      "block-code",
    ]) {
      const tags = page.locator(`[data-region="${region}"] > .ag-tag`);
      await expect(tags, region).toHaveCount(1);
      await expect(tags, region).toHaveText("Sample");
    }
    // A repository is not a content item, so its card is never a sample (spec 01 §4).
    await expect(page.locator('[data-region="block-repo"] > .ag-tag')).toHaveCount(0);
  });

  test("the stack matrix has a row group per category and a labelled depth cell", async ({
    page,
  }) => {
    await page.goto("/e2e/states");
    const table = page.locator('[data-region="block-stack"] table');

    const groups = await table.locator("tbody").count();
    expect(groups).toBeGreaterThan(1);

    // Every group leads with its category and holds at least one row.
    for (const group of await table.locator("tbody").all()) {
      await expect(group.locator("th.ag-stack__group")).toHaveCount(1);
      expect(await group.locator("tr:has(td)").count()).toBeGreaterThan(0);
    }

    // `depth` is a word in a cell, never a bar whose length would imply a measurement (rule 3).
    const depth = table.locator("tr:has(td)").first().locator("td").nth(1);
    await expect(depth).not.toBeEmpty();
    expect(await depth.locator("div,span[style]").count()).toBe(0);
  });

  test("the sequence diagram draws one lane per participant and one arrow per step", async ({
    page,
  }) => {
    await page.goto("/e2e/states");
    const svg = page.locator('[data-region="block-sequence"] svg');
    await expect(svg).toHaveAttribute("role", "img");

    const lanes = await svg.locator("line.ag-seq__lane").count();
    const arrows = await svg.locator("line.ag-seq__arrow").count();
    const heads = await svg.locator("path.ag-seq__head").count();
    expect(lanes).toBeGreaterThanOrEqual(2);
    expect(arrows).toBeGreaterThanOrEqual(1);
    expect(heads).toBe(arrows);
  });

  test("the code comparison shows both labelled sides and the language", async ({ page }) => {
    await page.goto("/e2e/states");
    const card = page.locator('[data-region="block-code"]');

    await expect(card.locator(".ag-codecol")).toHaveCount(2);
    await expect(card.locator(".ag-codecol pre")).toHaveCount(2);
    await expect(card.locator(".ag-codecol .ag-mono-badge").first()).not.toBeEmpty();
  });

  test("axe finds no serious violation on any block", async ({ page }) => {
    await page.goto("/e2e/states");
    const results = await new AxeBuilder({ page })
      .include('[data-region="cell-adr-card"]')
      .include('[data-region="cell-stack-matrix"]')
      .include('[data-region="cell-topology-card"]')
      .include('[data-region="cell-repo-card"]')
      .include('[data-region="cell-sequence-diagram"]')
      .include('[data-region="cell-code-compare"]')
      .analyze();
    const serious = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );
    expect(serious.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
  });
});

test.describe("the blocks in the stage", () => {
  test.use({ viewport: DESKTOP });

  test("the ADR card's tabs switch without changing the card's size", async ({ page }) => {
    await page.goto("/e2e/states?stage=adr");
    await expect(stage(page)).toHaveAttribute("data-stage", "open");

    const card = stage(page).locator('[data-region="block-adr"]');
    const before = await card.boundingBox();

    const tabs = card.getByRole("tab");
    await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
    await tabs.nth(1).click();
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
    await expect(tabs.first()).toHaveAttribute("aria-selected", "false");

    const after = await card.boundingBox();
    expect(after?.height).toBe(before?.height);
    expect(after?.width).toBe(before?.width);

    // The panel that is showing is the one the selected tab controls.
    const selectedPanelId = await tabs.nth(1).getAttribute("aria-controls");
    await expect(page.locator(`#${selectedPanelId}`)).toBeVisible();
  });

  test("the waterfall draws one bar per call, from the run's own offsets", async ({ page }) => {
    await page.goto("/e2e/states?stage=adr");
    const waterfall = stage(page).locator('[data-region="block-waterfall"]');
    await expect(waterfall).toBeVisible();

    const bars = waterfall.locator(".ag-wf__bar");
    await expect(bars).toHaveCount(2);

    // Every bar sits inside its track, and the axis ends at `run-finish`'s own totalMs.
    for (const bar of await bars.all()) {
      const geometry = await bar.evaluate((element) => {
        const track = element.parentElement;
        if (track === null) throw new Error("no track");
        const a = element.getBoundingClientRect();
        const b = track.getBoundingClientRect();
        return { left: a.left - b.left, right: b.right - a.right, width: a.width };
      });
      expect(geometry.left).toBeGreaterThanOrEqual(-0.5);
      expect(geometry.right).toBeGreaterThanOrEqual(-0.5);
      expect(geometry.width).toBeGreaterThan(0);
    }
    await expect(waterfall.locator(".ag-wf__axis span").last()).toHaveText("2182ms");
  });

  test("nothing in the stage overflows it sideways with every block in it", async ({ page }) => {
    await page.goto("/e2e/states?stage=adr");
    await expect(stage(page)).toHaveAttribute("data-stage", "open");

    const metrics = await stage(page).evaluate((element) => ({
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
  });
});

test.describe("the blocks on a phone", () => {
  test.use({ viewport: PHONE });

  test("nothing overflows the sheet at 390", async ({ page }) => {
    await page.goto("/e2e/states?stage=adr");
    await expect(stage(page)).toHaveAttribute("data-stage", "open");

    const metrics = await stage(page).evaluate((element) => ({
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
  });
});
