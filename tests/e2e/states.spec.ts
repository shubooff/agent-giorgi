import { expect, test } from "@playwright/test";
import { tokens } from "../../src/lib/motion/tokens";

// /e2e/states is the component sheet of spec 03 section 7.2. It exists only in a build made with
// NEXT_PUBLIC_E2E=1, which `pnpm test:e2e` does.
//
// Two claims, both about the tokens reaching the real app rather than about how a component looks:
// the four node kinds lay out at the sizes of spec 07 section 2.2, and nothing on the page sticks
// out horizontally. An unstyled page — a font or a token name that does not resolve — fails the
// first of them, because the sizes come from the custom properties.

const VIEWPORT = { width: 1440, height: 900 };

const KINDS = [
  { kind: "agent", selector: ".ag-node--agent", width: "node-agent-w", height: "node-agent-h" },
  { kind: "memory", selector: ".ag-node--memory", width: "node-memory-w", height: "node-memory-h" },
  { kind: "tool", selector: ".ag-node--tool", width: "node-tool-w", height: "node-tool-h" },
  { kind: "evaluator", selector: ".ag-node--eval", width: "node-eval-w", height: "node-eval-h" },
] as const;

test.describe("/e2e/states", () => {
  test.use({ viewport: VIEWPORT });

  test("renders a node of each kind at its token size", async ({ page }) => {
    const response = await page.goto("/e2e/states");
    expect(response?.status()).toBe(200);
    await expect(page.getByTestId("states")).toBeVisible();

    for (const { kind, selector, width, height } of KINDS) {
      // The first of each kind is the idle one, so no `scale(--scale-active)` is in play; the
      // layout size is read with offsetWidth, which ignores a transform in any case.
      const node = page.locator(selector).first();
      const box = await node.evaluate((element) => ({
        width: (element as HTMLElement).offsetWidth,
        height: (element as HTMLElement).offsetHeight,
      }));
      expect(box, `${kind} node`).toEqual({
        width: tokens.size[width],
        height: tokens.size[height],
      });
    }
  });

  test("has no horizontal overflow", async ({ page }) => {
    await page.goto("/e2e/states");
    await expect(page.getByTestId("states")).toBeVisible();

    // The page itself does not scroll sideways.
    const page_ = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(page_.scrollWidth).toBeLessThanOrEqual(page_.clientWidth + 1);

    // And no element reaches past the viewport's right edge. Content that is clipped on purpose
    // (the node title's ellipsis) has a scrollWidth wider than its box and is not a finding, so
    // the check is on each element's own box rather than on its scrollable width.
    const past = await page.evaluate(() => {
      const limit = document.documentElement.clientWidth;
      const out: string[] = [];
      for (const element of document.body.querySelectorAll<HTMLElement>("*")) {
        const box = element.getBoundingClientRect();
        if (box.width > 0 && box.right > limit + 1) {
          out.push(`${element.tagName.toLowerCase()}.${element.className} right=${box.right}`);
        }
      }
      return out;
    });
    expect(past).toEqual([]);
  });
});
