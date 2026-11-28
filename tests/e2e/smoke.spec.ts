import { expect, test } from "@playwright/test";

test("/ is served, is styled, and loads the Geist fonts", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);

  // The strip's URI, from registry.config.identity.uri, is the first thing on the page (G-7).
  const marker = page.locator("[data-region='top-strip'] [data-part='uri']");
  await expect(marker).toHaveText("agent://giorgi-shubitidze");

  // The body resolves to the canvas token, compared against the token's own resolved value rather
  // than a colour typed here: a design-source change to --color-bg-canvas must not break a test
  // that is about the page being styled at all. An unstyled page has a transparent body and no
  // token on the root, so `expected` is "rgba(0, 0, 0, 0)" and the body is not it.
  const canvas = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.backgroundColor = "var(--color-bg-canvas)";
    document.body.append(probe);
    const expected = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { expected, body: getComputedStyle(document.body).backgroundColor };
  });
  expect(canvas.expected).not.toBe("rgba(0, 0, 0, 0)");
  expect(canvas.body).toBe(canvas.expected);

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
