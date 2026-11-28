import { expect, test, type Locator, type Page } from "@playwright/test";
import { tokens } from "../../src/lib/motion/tokens";
import { expectedWorld } from "./helpers/world";

// G-5's "done when": every node reacts to the store by status, from the store and nothing else.
// The states are reached through the fixture hook — `/?fixture=<name>&pause=<index|last>` — which
// is the one way a browser test can put the page in a run state without waiting out a run
// (spec 03 section 7.2).
//
// The second half is ruling P12's: no text line in the world is crushed, clipped or too small to
// read. The design audit found the prototype rendering 13 of 14 nodes' URI and telemetry lines at
// 2 to 10 px, because an `<h3>`'s default margin ate the box, and nothing measured it.

const VIEWPORT = { width: 1440, height: 900 };

// Every assertion about a node goes through a locator, never a one-shot `getAttribute`: the run
// is still playing when the page loads, and a read that does not retry races it.
function node(page: Page, id: string): Locator {
  return page.locator(`[data-node-id="${id}"]`);
}

test.describe("the world during a run", () => {
  test.use({ viewport: VIEWPORT });

  test("adr-run ends VERIFIED, with every node the fixture touched at its end state", async ({
    page,
  }) => {
    await page.goto("/?fixture=adr-run&pause=last");
    await expect(page.locator('[data-kind="agent"]')).toHaveAttribute("data-phase", "VERIFIED");
    await expect(page.locator("#shell")).toHaveAttribute("data-run", "finished");

    // The two nodes the fixture calls, and the evaluator's verdict.
    await expect(node(page, "memory_enterprise_ecommerce")).toHaveAttribute("data-status", "done");
    await expect(node(page, "tool_adr_retriever")).toHaveAttribute("data-status", "done");
    await expect(node(page, "eval_engineering_standards")).toHaveAttribute(
      "data-status",
      "verified",
    );
    // And the ones it does not: untouched is still idle.
    await expect(node(page, "tool_github_inspector")).toHaveAttribute("data-status", "idle");
    await expect(node(page, "tool_contact_dispatch")).toHaveAttribute("data-status", "idle");

    // Four checks passed, each showing its mark. A check is one line (ruling P15): its own detail
    // is the evaluator's words and lives on the verdict node's line beside it.
    for (const name of ["schema", "grounding", "tool_use", "completion"]) {
      const check = node(page, `check_${name}`);
      await expect(check, name).toHaveAttribute("data-status", "pass");
      await expect(check.locator("[data-part='mark']"), name).toHaveText("✓");
    }
    await expect(
      node(page, "eval_engineering_standards").locator("[data-telemetry]"),
    ).toContainText("GROUNDING ✓");

    // The item chips the results named, and only those.
    const world = await expectedWorld();
    const returned = new Set(["adr-002", "adr-001", "case-headless-storefront", "adr-003"]);
    for (const chip of world.nodes.filter((entry) => entry.kind === "chip")) {
      await expect(
        node(page, chip.id),
        `${chip.itemId ?? ""} in ${chip.cluster ?? ""}`,
      ).toHaveAttribute("data-lit", returned.has(chip.itemId ?? "") ? "lit" : "idle");
    }

    // The output node took the blocks the run produced, and its line is that count.
    await expect(node(page, "output")).toHaveAttribute("data-status", "done");
    await expect(node(page, "output").locator("[data-telemetry]")).toContainText("BLOCKS");
  });

  test("a memory node's line is the result's own itemCount and durationMs", async ({ page }) => {
    await page.goto("/?fixture=adr-run&pause=last");
    await expect(node(page, "memory_enterprise_ecommerce").locator("[data-telemetry]")).toHaveText(
      "12 items · 71ms",
    );
  });

  test("a tool's IN and OUT lines are the call's own input and summary", async ({ page }) => {
    await page.goto("/?fixture=adr-run&pause=last");
    const strip = page.locator('.ag-tool:has([data-node-id="tool_adr_retriever"]) .ag-io');
    await expect(strip.locator('[data-io="in"]')).toContainText("limit: 2");
    await expect(strip.locator('[data-io="out"]')).toContainText("2 decision records");
  });

  test("the agent's footer is the run's own totals", async ({ page }) => {
    await page.goto("/?fixture=adr-run&pause=last");
    // 2182ms and 3 steps are `run-finish`'s own fields in the fixture.
    const footer = page.locator('[data-kind="agent"] [data-telemetry]');
    await expect(footer).toContainText("2182ms");
    await expect(footer).toContainText("3 STEPS");
  });

  test("eval-fail-run ends FAILED with the grounding check failed", async ({ page }) => {
    await page.goto("/?fixture=eval-fail-run&pause=last");
    await expect(page.locator('[data-kind="agent"]')).toHaveAttribute("data-phase", "FAILED");
    await expect(node(page, "eval_engineering_standards")).toHaveAttribute("data-status", "failed");
    await expect(node(page, "check_grounding")).toHaveAttribute("data-status", "fail");
    await expect(node(page, "check_grounding").locator("[data-part='mark']")).toContainText("✗");
    // The other three passed, so a failure is one check and not the whole block going red.
    await expect(node(page, "check_schema")).toHaveAttribute("data-status", "pass");
    // Ruling P16: the failure is coral **and** the triangle **and** the words. Both the failing
    // check and the verdict carry the icon, and the verdict line says which check failed.
    await expect(node(page, "check_grounding").locator("svg.ag-icon")).toHaveCount(1);
    const verdict = node(page, "eval_engineering_standards");
    await expect(verdict.locator("svg.ag-icon")).toHaveCount(1);
    await expect(verdict.locator("[data-telemetry]")).toContainText("GROUNDING ✗");
  });

  test("contact-run ends awaiting a human, with the contact node asking", async ({ page }) => {
    await page.goto("/?fixture=contact-run&pause=last");
    await expect(page.locator('[data-kind="agent"]')).toHaveAttribute(
      "data-phase",
      "AWAITING_APPROVAL",
    );
    await expect(page.locator("#shell")).toHaveAttribute("data-run", "awaiting-approval");
    await expect(node(page, "tool_contact_dispatch")).toHaveAttribute(
      "data-status",
      "awaiting-approval",
    );
    // Coral again, and the hand rather than the triangle: this one needs a human, it has not
    // failed (spec 07 section 3.7).
    await expect(node(page, "tool_contact_dispatch").locator("svg.ag-icon")).toHaveCount(1);
  });

  test("tool-error-run puts the failing tool in error with the message it carried", async ({
    page,
  }) => {
    await page.goto("/?fixture=tool-error-run&pause=last");
    await expect(node(page, "tool_github_inspector")).toHaveAttribute("data-status", "error");
    await expect(node(page, "tool_github_inspector").locator("[data-telemetry]")).toContainText(
      "403",
    );
    // Ruling P16 again: coral, the triangle and the message the error carried.
    await expect(node(page, "tool_github_inspector").locator("svg.ag-icon")).toHaveCount(1);
    // The run went on after it: the second tool still landed.
    await expect(node(page, "tool_nextjs_stack")).toHaveAttribute("data-status", "done");
  });

  test("paused halfway, the run is mid-flight rather than finished", async ({ page }) => {
    // Event 1 of adr-run is the memory `tool-call`; nothing has come back yet.
    await page.goto("/?fixture=adr-run&pause=1");
    await expect(page.locator('[data-kind="agent"]')).toHaveAttribute("data-phase", "ROUTING");
    await expect(page.locator("#shell")).toHaveAttribute("data-run", "running");
    await expect(node(page, "memory_enterprise_ecommerce")).toHaveAttribute(
      "data-status",
      "active",
    );
    await expect(node(page, "eval_engineering_standards")).toHaveAttribute("data-status", "idle");
  });

  test("the mode badge names the fixture rather than a recording date", async ({ page }) => {
    await page.goto("/?fixture=adr-run&pause=last");
    await expect(page.locator("[data-part='mode-badge']")).toHaveText(/fixture adr-run/i);
  });

  test("a query chip plays a committed recording to a finished run", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#shell")).toHaveAttribute("data-run", "idle");

    await page.locator("[data-chip-id='adr-tradeoffs']").click();
    await expect(page.locator("#shell")).toHaveAttribute("data-run", "finished", {
      timeout: 30_000,
    });
    await expect(page.locator('[data-kind="agent"]')).toHaveAttribute("data-phase", "VERIFIED");
    // A hand-written recording never claims a date (D-016's rule for content, applied to runs).
    await expect(page.locator("[data-part='mode-badge']")).toHaveText(/sample run/i);
  });
});

// ---- Ruling P12: every line of text on every node, measured -----------------------------------

const NODE_SELECTOR = "[data-node-id], .ag-node, .ag-itemchip, .ag-check";

// The smallest type the design system puts in a node. Nothing in a node may be set smaller than
// this, whatever the world's zoom then does to it.
const MIN_SOURCE_PX = 10;

// Ruling P12's floor: no text on the graph renders under about 9px. The smallest line a reader
// has to read inside a node is the 11px telemetry line, and the world's default frame is 0.81726
// at this viewport, which puts it at 8.99px. That arithmetic is the constraint the world's size
// is tuned against (spec 11 section 2.2), so the floor is written as the number it yields rather
// than as a round 9 the geometry would miss by a hundredth of a pixel.
const MIN_RENDERED_PX = 8.9;

type Line = {
  node: string;
  part: string;
  text: string;
  fontPx: number;
  clipped: boolean;
  renderedPx: number;
  // Inside an `aria-hidden` subtree: decoration that repeats something the node already says.
  decorative: boolean;
  // The design system's `type.mono-badge`: a short uppercase token rather than a line of reading.
  badge: boolean;
  // Wider than its own box, and **not** by the design: a line that ellipsises says so in its
  // computed style, and a cut with a mark is truncation rather than a defect (ruling P15).
  overWide: boolean;
};

async function textLines(page: Page, selector: string): Promise<Line[]> {
  return page.evaluate((nodeSelector) => {
    const out: Line[] = [];
    for (const element of document.querySelectorAll<HTMLElement>(nodeSelector)) {
      // The world is scaled, so a line's rendered size is its font size times that scale.
      const layer = element.closest<HTMLElement>(".world");
      const matrix =
        layer === null ? null : new DOMMatrixReadOnly(getComputedStyle(layer).transform);
      const scale = matrix === null || matrix.a === 0 ? 1 : matrix.a;
      const id =
        element.getAttribute("data-node-id") ?? element.className.split(" ").at(-1) ?? "node";

      for (const line of element.querySelectorAll<HTMLElement>("h1,h2,h3,h4,p,span")) {
        const text = (line.textContent ?? "").trim();
        if (text === "" || line.childElementCount > 0) continue;
        const style = getComputedStyle(line);
        const fontPx = Number.parseFloat(style.fontSize);
        out.push({
          node: id,
          part:
            line.getAttribute("data-part") ??
            (line.className === "" ? line.tagName.toLowerCase() : line.className),
          text,
          fontPx,
          // A line is crushed when its own box is shorter than one line of it: that is the
          // failure a default margin causes, and no screenshot comparison would catch it.
          clipped: line.getBoundingClientRect().height + 0.5 < fontPx * scale,
          renderedPx: fontPx * scale,
          decorative: line.closest("[aria-hidden='true']") !== null,
          badge: line.classList.contains("ag-badge") || line.classList.contains("ag-pill"),
          overWide: line.scrollWidth > line.clientWidth + 1 && style.textOverflow !== "ellipsis",
        });
      }
    }
    return out;
  }, selector);
}

const PAGES = [
  ["the idle world", "/", "[data-node-id]"],
  ["a finished run", "/?fixture=adr-run&pause=last", "[data-node-id]"],
  ["the component sheet", "/e2e/states", NODE_SELECTOR],
] as const;

test.describe("every line of text on every node", () => {
  test.use({ viewport: VIEWPORT });

  for (const [where, url, selector] of PAGES) {
    test(`${where}: no line is crushed, and none is set below its type token`, async ({ page }) => {
      await page.goto(url);
      await expect(page.locator(selector).first()).toBeVisible();
      const lines = await textLines(page, selector);
      expect(lines.length).toBeGreaterThan(10);

      expect(
        lines.filter((line) => line.clipped).map((line) => `${line.node}/${line.part}`),
      ).toEqual([]);
      // Ruling P15: a line wider than its box is a defect unless an ellipsis is the design, in
      // which case the cut carries its own mark.
      expect(
        lines.filter((line) => line.overWide).map((line) => `${line.node}/${line.part}`),
      ).toEqual([]);

      // And the node as a whole: its content must fit the box its size token gives it. A line can
      // be the right size and still be cut off by the node below it, which is what a two-line
      // clamp in a 56px check node did.
      const overfull = await page.evaluate((nodeSelector) => {
        const out: string[] = [];
        for (const element of document.querySelectorAll<HTMLElement>(nodeSelector)) {
          if (element.scrollHeight > element.clientHeight + 1) {
            out.push(
              `${element.getAttribute("data-node-id") ?? element.className}: ` +
                `${String(element.scrollHeight)} into ${String(element.clientHeight)}`,
            );
          }
        }
        return out;
      }, selector);
      expect(overfull).toEqual([]);
      expect(
        lines
          .filter((line) => line.fontPx < MIN_SOURCE_PX)
          .map((line) => `${line.node}/${line.part} at ${String(line.fontPx)}px`),
      ).toEqual([]);
    });
  }

  // Ruling P12, on screen rather than in the source. The world's size, the node heights and the
  // camera's padding were all tuned against this one number: a larger world means a smaller zoom
  // means unreadable telemetry, and the answer is a smaller world rather than a camera that zooms.
  //
  // Two things are out of it, both named rather than quietly dropped:
  //
  // - `aria-hidden` decoration. The agent's rail is a 10px uppercase badge repeating the phase the
  //   pill already names, and it is not in the accessibility tree.
  // - The design system's `type.mono-badge` style, which is 10px and renders at 8.2px here: the
  //   agent's role badge and its phase pill. It is a short uppercase token, not a line of reading,
  //   and the same style sets every badge in the strip and the dock, so raising it is F-7's
  //   (#7) and not a change to make from inside the graph. **Reported.**
  test("ruling P12: every reading line in the world renders at 9px or more", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-node-id]").first()).toBeVisible();
    const lines = await textLines(page, "[data-node-id]");
    const reading = lines.filter((line) => !line.decorative && !line.badge);
    expect(reading.length).toBeGreaterThan(20);
    expect(
      reading
        .filter((line) => line.renderedPx < MIN_RENDERED_PX)
        .map((line) => `${line.node}/${line.part} at ${line.renderedPx.toFixed(1)}px`),
    ).toEqual([]);
  });

  test("the badge style is the only thing under that floor, and it is 10px", async ({ page }) => {
    // The exclusion above is held to exactly what it says: if anything else drops under the floor
    // it fails the test above, and if a badge shrinks further it fails here.
    await page.goto("/");
    await expect(page.locator("[data-node-id]").first()).toBeVisible();
    const badges = (await textLines(page, "[data-node-id]")).filter((line) => line.badge);
    expect(badges.length).toBeGreaterThan(0);
    for (const badge of badges) {
      expect(badge.fontPx, `${badge.node}/${badge.part}`).toBeGreaterThanOrEqual(10);
    }
  });

  test("every node kind on the component sheet is its token size", async ({ page }) => {
    await page.goto("/e2e/states");
    const kinds = [
      [".ag-node--agent", "node-agent-w", "node-agent-h"],
      [".ag-node--memory", "node-memory-w", "node-memory-h"],
      [".ag-node--tool", "node-tool-w", "node-tool-h"],
      [".ag-node--eval", "node-eval-w", "node-eval-h"],
      [".ag-itemchip", "node-chip-w", "node-chip-h"],
      [".ag-check", "node-check-w", "node-check-h"],
      [".ag-node--output", "node-output-w", "node-output-h"],
      [".ag-node--registry", "node-registry-w", "node-registry-h"],
      [".ag-node--protocol", "node-protocol-w", "node-protocol-h"],
    ] as const;

    for (const [selector, width, height] of kinds) {
      const box = await page
        .locator(selector)
        .first()
        .evaluate((element) => ({
          width: (element as HTMLElement).offsetWidth,
          height: (element as HTMLElement).offsetHeight,
        }));
      expect(box, selector).toEqual({ width: tokens.size[width], height: tokens.size[height] });
    }
  });
});
