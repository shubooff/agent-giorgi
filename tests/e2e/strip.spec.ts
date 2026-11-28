import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { tokens } from "../../src/lib/motion/tokens";

// G-7's "done when": the strip matches its board and the runtime label is never a hard-coded
// string (spec 02 sections 8 and 12). The board comparison itself is spec 08's suite, not this
// one; what is here is the structure, the keyboard, the frame's two widths and axe.

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

/** Every element whose own box reaches past the viewport's right edge. */
async function overflowing(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const limit = document.documentElement.clientWidth;
    const out: string[] = [];
    for (const element of document.body.querySelectorAll<HTMLElement>("*")) {
      // The world is a canvas looked into, not a page laid out. Since G-4 it is wider than the
      // viewport at the default zoom and `.shell__graph` clips it, so its boxes reach past the
      // right edge by design and none of that is seen or scrolled to. What still has to hold is
      // the document, which the `scrollWidth` check beside this one asserts.
      if (element.closest(".shell__graph") !== null) continue;
      const box = element.getBoundingClientRect();
      if (box.width > 0 && box.right > limit + 1) {
        out.push(`${element.tagName.toLowerCase()}.${element.className} right=${box.right}`);
      }
    }
    return out;
  });
}

test.describe("the top strip and the page frame", () => {
  test.use({ viewport: DESKTOP });

  test("renders the strip and the dock with JavaScript disabled", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: DESKTOP });
    const page = await context.newPage();
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);

    const strip = page.locator("[data-region='top-strip']");
    await expect(strip).toBeVisible();
    await expect(strip.locator("[data-part='uri']")).toHaveText("agent://giorgi-shubitidze");
    await expect(strip.locator("[data-part='status-dot']")).toBeAttached();
    await expect(strip.locator("[data-part='mode-badge']")).toBeVisible();

    // The tablist is server-rendered, so the selected mode is readable with no hydration.
    const tabs = strip.getByRole("tab");
    await expect(tabs).toHaveCount(3);
    await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");

    // The app root carries the idle values of spec 02 section 2 before any client code runs.
    const root = page.locator("main#shell");
    await expect(root).toHaveAttribute("data-mode", "human");
    await expect(root).toHaveAttribute("data-source", "replay");
    await expect(root).toHaveAttribute("data-run", "idle");
    await expect(page.locator("[data-region='stage']")).toHaveAttribute("data-stage", "closed");

    // The dock's own slot is in the frame; its contents and their no-JS check are G-8's, in
    // tests/e2e/dock.spec.ts.
    await expect(page.locator("footer.dock-wrap")).toBeAttached();

    await context.close();
  });

  test("is one strip-h tall and draws the canvas grid", async ({ page }) => {
    await page.goto("/");
    const strip = page.locator("[data-region='top-strip']");
    const height = await strip.evaluate((element) => (element as HTMLElement).offsetHeight);
    expect(height).toBe(tokens.size["strip-h"]);

    // The dot grid is a background on the canvas, so an unresolved token name fails here. Compared
    // against the token's own resolved value, not a colour typed here: the design source owns
    // --color-bg-canvas, and a change to it is not a reason for this test to fail (R7).
    const canvas = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.backgroundColor = "var(--color-bg-canvas)";
      document.body.append(probe);
      const expected = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return expected;
    });
    expect(canvas).not.toBe("rgba(0, 0, 0, 0)");
    await expect(page.locator("main#shell")).toHaveCSS("background-color", canvas);
  });

  test("prints the runtime label from the environment and no region when it is unset", async ({
    page,
  }) => {
    await page.goto("/");
    // `pnpm test:e2e` builds without NEXT_PUBLIC_RUNTIME_LABEL, so the strip says what it knows
    // and invents no region (rule 3). That the printed region follows the variable between two
    // builds is checked by hand; see docs/log/2026-11-28-g-7-top-strip.md.
    await expect(page.locator("[data-region='top-strip'] .ag-badge")).toHaveText("Online");
  });

  test("arrow keys move between the mode tabs and data-mode follows", async ({ page }) => {
    await page.goto("/");
    const root = page.locator("main#shell");
    const tabs = page.locator("[data-region='top-strip'] [role='tab']");

    // Only the selected tab is in tab order (spec 07 section 5).
    await expect(tabs.nth(0)).toHaveAttribute("tabindex", "0");
    await expect(tabs.nth(1)).toHaveAttribute("tabindex", "-1");
    await expect(tabs.nth(2)).toHaveAttribute("tabindex", "-1");

    await tabs.nth(0).focus();
    await page.keyboard.press("ArrowRight");
    await expect(tabs.nth(1)).toBeFocused();
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
    await expect(root).toHaveAttribute("data-mode", "trace");

    await page.keyboard.press("ArrowRight");
    await expect(root).toHaveAttribute("data-mode", "mcp");

    // Right wraps to the first tab, left wraps back to the last.
    await page.keyboard.press("ArrowRight");
    await expect(tabs.nth(0)).toBeFocused();
    await expect(root).toHaveAttribute("data-mode", "human");
    await page.keyboard.press("ArrowLeft");
    await expect(root).toHaveAttribute("data-mode", "mcp");

    await page.keyboard.press("Home");
    await expect(root).toHaveAttribute("data-mode", "human");
    await page.keyboard.press("End");
    await expect(root).toHaveAttribute("data-mode", "mcp");
  });

  test("has no horizontal overflow at 1440px", async ({ page }) => {
    await page.goto("/");
    const document_ = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(document_.scrollWidth).toBeLessThanOrEqual(document_.clientWidth + 1);
    expect(await overflowing(page)).toEqual([]);
  });

  test("finds no serious or critical axe violation on the idle page", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-region='top-strip']")).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const bad = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );
    // The selector and the summary come along, so a failure names the element rather than a count.
    expect(
      bad.flatMap((violation) =>
        violation.nodes.map(
          (node) => `${violation.id} ${node.target.join(" ")} — ${node.failureSummary ?? ""}`,
        ),
      ),
    ).toEqual([]);
  });
});

test.describe("the shell on a phone viewport", () => {
  test.use({ viewport: MOBILE });

  test("puts the strip at its mobile height and overflows nothing at 390px", async ({ page }) => {
    await page.goto("/");
    const strip = page.locator("[data-region='top-strip']");
    const height = await strip.evaluate((element) => (element as HTMLElement).offsetHeight);
    expect(height).toBe(tokens.size["strip-h-mobile"]);

    // The identity and the mode tabs stay; the links and the ⌘K hint collapse (#61).
    await expect(strip.locator("[data-part='uri']")).toBeVisible();
    await expect(strip.getByRole("tab")).toHaveCount(3);
    await expect(strip.locator(".ag-strip__right")).toBeHidden();

    const document_ = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(document_.scrollWidth).toBeLessThanOrEqual(document_.clientWidth + 1);
    expect(await overflowing(page)).toEqual([]);
  });
});
