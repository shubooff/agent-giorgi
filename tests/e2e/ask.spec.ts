import { expect, test } from "./helpers/boot-seen";

// Spec 03 section 3 and D-031 (review of batch b-6, finding 3): with live questions off, submitting
// the ask box runs nothing and goes nowhere. Before AskBox takes the form over, and always without
// JavaScript, Enter in the box neither leaves the page (the old form posted to /resume, a 404 until
// W-3) nor drops the text. The no-JavaScript link to /resume stays (spec 02 section 4.3).

for (const javaScriptEnabled of [true, false]) {
  test.describe(`with JavaScript ${javaScriptEnabled ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled, viewport: { width: 1440, height: 900 } });

    test("Enter in the ask box stays on the page and keeps the text", async ({ page }) => {
      await page.goto("/");
      // A submission that goes anywhere is a navigation request for the main frame. The router's
      // own history.replaceState on hydration is a same-document navigation and makes no request.
      const navigations: string[] = [];
      page.on("request", (request) => {
        if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
          navigations.push(request.url());
        }
      });
      const input = page.locator('[data-region="ask"] input');
      await input.fill("Is he a fit?");
      await input.press("Enter");
      await page.locator('[data-region="ask"] button[type="submit"]').click();
      // A navigation would have started by now; give it a moment to show itself.
      await page.waitForTimeout(500);
      expect(navigations).toEqual([]);
      expect(new URL(page.url()).pathname).toBe("/");
      await expect(input).toHaveValue("Is he a fit?");
    });
  });
}
