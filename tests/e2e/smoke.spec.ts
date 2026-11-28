import { expect, test } from "@playwright/test";

test("/ is served, is styled, and loads the Geist fonts", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);

  // The strip's URI, from registry.config.identity.uri, is the first thing on the page (G-7).
  const marker = page.locator("[data-region='top-strip'] [data-part='uri']");
  await expect(marker).toHaveText("agent://giorgi-shubitidze");

  // The canvas colour of src/app/tokens.css, so an unstyled page fails here.
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(9, 10, 12)");

  const fonts = await marker.evaluate((node) => {
    const root = node.ownerDocument.documentElement;
    const style = getComputedStyle(root);
    return {
      sans: style.getPropertyValue("--font-geist-sans").trim(),
      mono: style.getPropertyValue("--font-geist-mono").trim(),
      used: getComputedStyle(node).fontFamily,
    };
  });
  expect(fonts.sans).toContain("GeistSans");
  expect(fonts.mono).toContain("GeistMono");
  // The URI asks for the mono stack, so the layout's two font variables both reach the page.
  expect(fonts.used).toContain("GeistMono");
});
