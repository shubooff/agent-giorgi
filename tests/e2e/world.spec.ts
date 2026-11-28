import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { GraphLayout } from "../../src/lib/graph/layout";
import { expectedWorld } from "./helpers/world";

// G-4's "done when": the world is complete in the first HTML, before any JavaScript, and it fits
// its canvas at every desktop width. The expected counts are computed from the same layout function
// the page renders from, so a world that grows does not need this file edited — only a world that
// renders something other than what it laid out fails here.

let world: GraphLayout;

test.beforeAll(async () => {
  world = await expectedWorld();
});

function countByKind(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const node of world.nodes) counts[node.kind] = (counts[node.kind] ?? 0) + 1;
  return counts;
}

test.describe("the world, with JavaScript disabled", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });

  test("renders every node of every kind, from the server", async ({ page }) => {
    await page.goto("/");

    // A node element is the one with `data-node-id`; the edges and the packets carry `data-kind`
    // too, so the count is taken on the pair.
    for (const [kind, expected] of Object.entries(countByKind())) {
      await expect(
        page.locator(`[data-node-id][data-kind="${kind}"]`),
        `${kind} nodes`,
      ).toHaveCount(expected);
    }
    await expect(page.locator("[data-node-id]")).toHaveCount(world.nodes.length);
  });

  test("renders every edge path, every zone bracket and every packet track", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("path.ag-edge")).toHaveCount(world.edges.length);
    await expect(page.locator("path.ag-zone")).toHaveCount(world.zones.length);
    await expect(page.locator(".ag-zone-label")).toHaveCount(world.zones.length);
    await expect(page.locator(".ag-packet")).toHaveCount(
      world.edges.filter((edge) => edge.live).length,
    );
  });

  test("every edge path in the page is the layout's own string", async ({ page }) => {
    await page.goto("/");
    const drawn = await page.evaluate(() =>
      [...document.querySelectorAll<SVGPathElement>("path.ag-edge")].map((path) => ({
        id: path.getAttribute("data-edge-id") ?? "",
        d: path.getAttribute("d") ?? "",
      })),
    );
    expect(drawn.toSorted((a, b) => a.id.localeCompare(b.id))).toEqual(
      world.edges
        .map((edge) => ({ id: edge.id, d: edge.d }))
        .toSorted((a, b) => a.id.localeCompare(b.id)),
    );
  });

  test("every node is named by its URI and starts idle", async ({ page }) => {
    await page.goto("/");
    for (const node of world.nodes) {
      const element = page.locator(`[data-node-id="${node.id}"]`);
      await expect(element).toHaveAttribute("role", "group");
      await expect(element).toHaveAttribute("aria-label", node.uri);
    }
    // Every node but the chips carries a status, and the chips carry `data-lit` instead.
    const chips = world.nodes.filter((node) => node.kind === "chip").length;
    await expect(page.locator('[data-node-id][data-status="idle"]')).toHaveCount(
      world.nodes.length - chips,
    );
    await expect(page.locator('[data-node-id][data-lit="idle"]')).toHaveCount(chips);
    await expect(page.locator('[data-node-id="agent"]')).toHaveAttribute("data-phase", "IDLE");
  });

  test("the scale comes from the stylesheet's width step, with no JavaScript", async ({ page }) => {
    await page.goto("/");
    const transform = await page
      .locator(".world")
      .evaluate((element) => getComputedStyle(element).transform);
    // A matrix, not `none`: the width-step default is what makes the first paint right (spec 02
    // section 5), and the observer only refines it.
    expect(transform).toMatch(/^matrix\(/);
    const scale = Number(/^matrix\(([^,]+),/.exec(transform)?.[1] ?? "0");
    expect(scale).toBeGreaterThan(0);
    expect(scale).toBeLessThanOrEqual(1);
  });

  test("every node is inside the canvas and nothing overflows sideways", async ({ page }) => {
    await page.goto("/");
    const fit = await page.evaluate(measureFit);
    expect(fit).not.toBeNull();
    expect(fit?.outside, "nodes and labels outside the canvas").toEqual([]);
    expect(fit?.documentScroll).toBeLessThanOrEqual((fit?.documentWidth ?? 0) + 1);
  });
});

// The fit is measured on the **content** — every node box and every zone label — and not on the
// `.world` layer, because the layer is the whole 2600 × 1600 coordinate space and the content sits
// inside it with room to spare on some sides. A camera frames content, not the space it lives in.
function measureFit(): {
  outside: string[];
  slack: { left: number; right: number; top: number; bottom: number };
  documentScroll: number;
  documentWidth: number;
} | null {
  const canvas = document.querySelector(".shell__graph");
  if (canvas === null) return null;
  const outer = canvas.getBoundingClientRect();
  const parts = [...document.querySelectorAll<HTMLElement>("[data-node-id], .ag-zone-label")];
  if (parts.length === 0) return null;

  const outside: string[] = [];
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  for (const part of parts) {
    const box = part.getBoundingClientRect();
    left = Math.min(left, box.left);
    right = Math.max(right, box.right);
    top = Math.min(top, box.top);
    bottom = Math.max(bottom, box.bottom);
    if (
      box.left < outer.left - 1 ||
      box.right > outer.right + 1 ||
      box.top < outer.top - 1 ||
      box.bottom > outer.bottom + 1
    ) {
      outside.push(
        `${part.getAttribute("data-node-id") ?? part.className} at ${String(Math.round(box.left))},${String(Math.round(box.top))}`,
      );
    }
  }
  return {
    outside,
    slack: {
      left: left - outer.left,
      right: outer.right - right,
      top: top - outer.top,
      bottom: outer.bottom - bottom,
    },
    documentScroll: document.documentElement.scrollWidth,
    documentWidth: document.documentElement.clientWidth,
  };
}

test.describe("the world with JavaScript on", () => {
  for (const width of [1440, 1280]) {
    test(`fits its canvas and overflows nothing at ${String(width)}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await expect(page.locator(".world")).toBeVisible();

      const fit = await page.evaluate(measureFit);
      expect(fit).not.toBeNull();
      // The observer refines the width-step default to the real canvas, so after hydration every
      // node is inside it on every side, with the dock's band to spare at the bottom.
      expect(fit?.outside, "nodes and labels outside the canvas").toEqual([]);
      expect(fit?.slack.bottom ?? 0).toBeGreaterThan(0);
      expect(fit?.documentScroll).toBeLessThanOrEqual((fit?.documentWidth ?? 0) + 1);
    });
  }

  test("the shell and the canvas clip rather than scroll", async ({ page }) => {
    await page.goto("/");
    for (const selector of [".shell", ".shell__graph"]) {
      const overflow = await page
        .locator(selector)
        .evaluate((element) => getComputedStyle(element).overflow);
      expect(overflow, selector).toBe("clip");
    }
  });

  test("below 768px the world is not shown and the timeline slot is", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.locator("[data-region='graph']")).toBeHidden();
    await expect(page.locator("[data-region='mobile-timeline']")).toBeAttached();
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
  });

  // Ruling P14: every width from 360 to 1920 has a defined layout, and between 768 and 1099 —
  // where the world is shown but the canvas is at its shortest — nothing may be laid under the
  // dock. The frame reserves `size.dock-band-h` for exactly that, and this is what proves it:
  // the band is arithmetic in `fit.ts`, and arithmetic can be right while the page is not.
  for (const [width, height] of [
    [768, 900],
    [900, 620],
    [1024, 768],
    [1099, 600],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    test(`nothing is laid under the dock at ${String(width)} × ${String(height)}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      await expect(page.locator(".world")).toBeVisible();

      const under = await page.evaluate(() => {
        const dock = document.querySelector(".ag-dock")?.getBoundingClientRect();
        if (dock === undefined) return ["no dock"];
        const hits: string[] = [];
        for (const part of document.querySelectorAll<HTMLElement>(
          "[data-node-id], .ag-zone-label",
        )) {
          const box = part.getBoundingClientRect();
          if (box.width === 0) continue;
          if (
            box.right > dock.left &&
            box.left < dock.right &&
            box.bottom > dock.top &&
            box.top < dock.bottom
          ) {
            hits.push(part.getAttribute("data-node-id") ?? part.className);
          }
        }
        return hits;
      });
      expect(under).toEqual([]);

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
    });
  }

  test("finds no serious or critical axe violation with the world on the page", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(page.locator(".world")).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );
    expect(
      serious.map((violation) => `${violation.id}: ${violation.help}`),
      JSON.stringify(serious, null, 2),
    ).toEqual([]);
  });
});
