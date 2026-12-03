import { expect, test } from "@playwright/test";

// Spec 03 section 5.1 (review of batch b-6, finding 1): on desktop and tablet the closed drawer is
// its tab bar alone, so nothing in its panels takes focus. Tabbing through the page from the top
// never reaches a control inside the closed drawer's panels, and the board never scrolls: a focused
// element below the bar would make the browser scroll it into view. On a phone the drawer is
// always open and its panels' controls stay in the tab order.

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
]) {
  test(`Tab never enters the closed drawer's panels at ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page.locator('[data-region="drawer"]')).toHaveAttribute("data-drawer", "closed");
    const drawer = await page.locator('[data-region="drawer"]').boundingBox();

    // More presses than the page has focusable controls, so the walk passes the drawer's bar.
    const count = await page.evaluate(
      () => document.querySelectorAll("a[href], button, input, [tabindex]").length,
    );
    for (let press = 0; press < count + 2; press += 1) {
      await page.keyboard.press("Tab");
      const where = await page.evaluate(() => {
        const active = document.activeElement;
        const board = document.querySelector<HTMLElement>('[data-region="board"]');
        return {
          inPanels: Boolean(active?.closest(".drawer__b")),
          label: active?.textContent?.trim().slice(0, 40) ?? "",
          boardTop: board?.scrollTop ?? -1,
          pageTop: window.scrollY,
        };
      });
      expect(where.inPanels, `press ${press + 1} focused "${where.label}"`).toBe(false);
      expect(where.boardTop, `board scrolled at press ${press + 1}`).toBe(0);
      expect(where.pageTop, `page scrolled at press ${press + 1}`).toBe(0);
    }
    expect(await page.locator('[data-region="drawer"]').boundingBox()).toEqual(drawer);
  });
}

test("at 390 the drawer is open and its start chips are in the tab order", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const chip = page.locator('[data-region="drawer"] #panel-answer [data-chip-id]').first();
  await expect(chip).toBeVisible();
  await chip.focus();
  await expect(chip).toBeFocused();
});
