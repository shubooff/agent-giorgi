import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import agentConfig from "../../agent.config";
import { tokens } from "../../src/lib/motion/tokens";

// G-8's "done when": every chip is reachable by keyboard and starts its run (spec 02 section 12).
// The second half of that — that a `run-start` reaches the store — needs R-1's player and G-3's
// store, neither of which exists yet; what is checked here is that each chip is a real button in
// tab order and that activating it reaches the dock's seam without throwing.

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

const CHIP_IDS = agentConfig.featuredQueries.map((query) => query.id);

async function overflowing(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const limit = document.documentElement.clientWidth;
    const out: string[] = [];
    for (const element of document.body.querySelectorAll<HTMLElement>("*")) {
      // The world is clipped by `.shell__graph` and is wider than the viewport by design since
      // G-4; the document's own `scrollWidth` beside this one is what must not grow.
      if (element.closest(".shell__graph") !== null) continue;
      const box = element.getBoundingClientRect();
      if (box.width > 0 && box.right > limit + 1) {
        out.push(`${element.tagName.toLowerCase()}.${element.className} right=${box.right}`);
      }
    }
    return out;
  });
}

test.describe("the command dock", () => {
  test.use({ viewport: DESKTOP });

  test("renders the dock, its input and every chip with JavaScript disabled", async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: DESKTOP });
    const page = await context.newPage();
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);

    const dock = page.locator("[data-region='dock']");
    await expect(dock).toBeVisible();

    const field = dock.locator("#prompt");
    await expect(field).toBeVisible();
    await expect(field).toHaveAttribute("aria-disabled", "true");
    await expect(field).toHaveAttribute("tabindex", "0");
    await expect(dock.locator("#prompt-note")).toHaveText(
      "Live prompts are off. Pick a recorded run.",
    );

    const chips = dock.locator("[data-chip-id]");
    await expect(chips).toHaveCount(CHIP_IDS.length);
    for (const [index, id] of CHIP_IDS.entries()) {
      await expect(chips.nth(index)).toHaveAttribute("data-chip-id", id);
      await expect(chips.nth(index)).toHaveJSProperty("tagName", "BUTTON");
    }
    await expect(chips).toHaveText(agentConfig.featuredQueries.map((query) => query.chip));

    await context.close();
  });

  test("is one dock-w wide and its input is at least 44px tall", async ({ page }) => {
    await page.goto("/");
    const dock = page.locator("[data-region='dock']");
    const box = await dock.evaluate((element) => (element as HTMLElement).offsetWidth);
    expect(box).toBe(tokens.size["dock-w"]);

    // Spec 07 section 5: the prompt input is one of the 44px touch targets.
    const height = await page
      .locator("#prompt")
      .evaluate((element) => (element as HTMLElement).offsetHeight);
    expect(height).toBeGreaterThanOrEqual(44);
  });

  test("⌘K focuses the input from anywhere on the page", async ({ page }) => {
    await page.goto("/");
    const field = page.locator("#prompt");
    await expect(field).not.toBeFocused();

    // From the document body.
    await page.locator("body").click();
    await page.keyboard.press("ControlOrMeta+k");
    await expect(field).toBeFocused();

    // Esc inside the field blurs it, and the shortcut brings it back from a chip.
    await page.keyboard.press("Escape");
    await expect(field).not.toBeFocused();
    await page.locator(`[data-chip-id='${CHIP_IDS[0]}']`).focus();
    await page.keyboard.press("ControlOrMeta+k");
    await expect(field).toBeFocused();
  });

  test("tab order reaches the input and then every chip, in config order", async ({ page }) => {
    await page.goto("/");
    // Start from the strip's first link, so the walk crosses the whole document order.
    await page.locator("[data-region='top-strip'] a").first().focus();

    const seen: string[] = [];
    // A bounded walk. Since G-4 the world's nodes are between the strip and the dock in document
    // order and every one of them is focusable, so the walk is as long as the world is wide: the
    // bound is generous, and what it still catches is a focus that sticks rather than moves.
    // `Cmd+K` is the short way to the dock and has its own test above.
    for (let step = 0; step < 80 && seen.length <= CHIP_IDS.length; step += 1) {
      await page.keyboard.press("Tab");
      const stop = await page.evaluate(() => ({
        chip: document.activeElement?.getAttribute("data-chip-id") ?? "",
        id: document.activeElement?.id ?? "",
      }));
      if (stop.id === "prompt") seen.push("prompt");
      if (stop.chip !== "") seen.push(stop.chip);
    }
    // The prompt comes first, then every chip in config order (spec 07 section 5's tab order).
    expect(seen).toEqual(["prompt", ...CHIP_IDS]);
  });

  test("a chip stays enabled and takes a keyboard activation without throwing", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/");
    const chip = page.locator(`[data-chip-id='${CHIP_IDS[0]}']`);
    await chip.focus();
    await page.keyboard.press("Enter");
    // Ruling P4: a chip is never disabled, so a second activation restarts rather than no-ops.
    await expect(chip).toBeEnabled();
    await page.keyboard.press("Enter");
    await expect(chip).toBeEnabled();
    expect(errors).toEqual([]);
  });

  test("has no horizontal overflow at 1440px and finds no serious axe violation", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("[data-region='dock']")).toBeVisible();
    expect(await overflowing(page)).toEqual([]);

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const bad = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );
    expect(
      bad.flatMap((violation) =>
        violation.nodes.map(
          (node) => `${violation.id} ${node.target.join(" ")} — ${node.failureSummary ?? ""}`,
        ),
      ),
    ).toEqual([]);
  });
});

test.describe("the command dock on a phone viewport", () => {
  test.use({ viewport: MOBILE });

  test("fits 390px with every chip reachable and nothing overflowing", async ({ page }) => {
    await page.goto("/");
    const dock = page.locator("[data-region='dock']");
    await expect(dock).toBeVisible();
    await expect(dock.locator("[data-chip-id]")).toHaveCount(CHIP_IDS.length);

    const document_ = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(document_.scrollWidth).toBeLessThanOrEqual(document_.clientWidth + 1);
    expect(await overflowing(page)).toEqual([]);

    // The box check above cannot see text painting outside a shrunk flex item, which is exactly
    // what the nowrap explanation did at this width before it was given its own line. Nothing in
    // the dock may have more text than its own box holds.
    const clipped = await page.evaluate(() => {
      const dock_ = document.querySelector("[data-region='dock']");
      const out: string[] = [];
      for (const element of dock_?.querySelectorAll<HTMLElement>("*") ?? []) {
        if (element.scrollWidth > element.clientWidth + 1) {
          out.push(`${element.className}: ${element.scrollWidth} > ${element.clientWidth}`);
        }
      }
      return out;
    });
    expect(clipped).toEqual([]);
  });
});
