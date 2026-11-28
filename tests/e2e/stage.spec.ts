import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { tokens } from "../../src/lib/motion/tokens";

// R-2 (#24): the artifact stage of spec 03 section 3 and spec 07 section 3.10.
//
// The run states are reached through `/e2e/states?stage=<name>`, which plays a scripted run into
// the real stores and the real stage (spec 03 section 7.2). `/?fixture=…&pause=…` is the other way
// in and cannot play anything yet — `FIXTURE_MODULES` is empty, an open question on R-1 — so the
// assertions below name the harness; they move to the fixture route unchanged when it works.

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

const ADR = "/e2e/states?stage=adr";
const CONTACT = "/e2e/states?stage=contact";

const stage = (page: Page) => page.locator(".ag-stage");
const heading = (page: Page) => page.locator("#stage-heading");

async function settledTransform(page: Page): Promise<string> {
  // Read the computed transform until it stops changing, which is what spec 07 section 4.5 asks
  // for: never wait for the animation list to empty, because that is also true when `motion` never
  // put an animation there.
  return await page.evaluate(async (capMs) => {
    const element = document.querySelector<HTMLElement>(".ag-stage");
    if (element === null) throw new Error("no stage");
    const started = performance.now();
    let previous = "";
    for (;;) {
      const current = getComputedStyle(element).transform;
      if (current === previous) return current;
      previous = current;
      if (performance.now() - started > capMs) {
        throw new Error(`the stage did not settle within the cap, last ${current}`);
      }
      await new Promise((resolve) => {
        setTimeout(resolve, 50);
      });
    }
  }, tokens.duration["stage-settle-cap"]);
}

test.describe("the artifact stage, on the desktop", () => {
  test.use({ viewport: DESKTOP });

  test("opens when the output becomes active, with the run's own header and footer", async ({
    page,
  }) => {
    await page.goto(ADR);

    await expect(stage(page)).toHaveAttribute("data-stage", "open");
    // The app root carries it too, for the camera (D-026). The stage does nothing to the graph.
    await expect(page.locator("#shell")).toHaveAttribute("data-stage", "open");

    // The header: the question, the run's query id as its source tag, and the verdict line.
    await expect(heading(page)).toHaveText(
      "How does Giorgi decide between the obvious option and the one that survives scale?",
    );
    await expect(stage(page).locator(".ag-stage__head .ag-tag")).toHaveText("adr-tradeoffs");
    const verdict = stage(page).locator('[data-part="verdict-line"]');
    await expect(verdict).toHaveAttribute("data-verdict", "verified");
    await expect(verdict).toContainText("SCHEMA ✓");
    await expect(verdict).toContainText("COMPLETION ✓");

    // The narrative is the run's `text-delta`, accumulated outside the graph store.
    await expect(stage(page).locator(".ag-stage__prose")).toContainText("Giorgi records each");

    // The footer is `run-finish`'s own totals. `outputTokens` is null in this run, so the pair has
    // an empty right side rather than a zero (rule 3).
    // Scoped to the foot: a block's own telemetry line carries `data-part="telemetry"` too.
    await expect(stage(page).locator(".ag-stage__foot")).toHaveText(
      "2182ms · 2411/ TOK · 3 STEPS · stop",
    );
  });

  test("is a complementary landmark that does not trap focus", async ({ page }) => {
    await page.goto(ADR);
    await expect(stage(page)).toHaveAttribute("data-stage", "open");

    // Not a modal: no dialog role and no aria-modal, at any time (R14).
    await expect(stage(page)).not.toHaveAttribute("role", "dialog");
    expect(await stage(page).getAttribute("aria-modal")).toBeNull();
    await expect(page.getByRole("complementary", { name: "Artifact stage" })).toBeVisible();

    // Tab from the last control in the stage reaches the page again.
    await stage(page)
      .locator(
        'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),[tabindex="0"]',
      )
      .last()
      .focus();
    await page.keyboard.press("Tab");
    const inside = await page.evaluate(
      () => document.querySelector(".ag-stage")?.contains(document.activeElement) ?? false,
    );
    expect(inside).toBe(false);
  });

  test("settles at its open transform inside the cap, and the spring is in the collector", async ({
    page,
  }) => {
    await page.goto(ADR);
    await expect(stage(page)).toHaveAttribute("data-stage", "open");

    expect(await settledTransform(page)).toBe("matrix(1, 0, 0, 1, 0, 0)");
    const width = await stage(page).evaluate((element) => (element as HTMLElement).offsetWidth);
    expect(width).toBe(tokens.size["stage-w"]);
  });

  test("nothing inside the drawer overflows it sideways", async ({ page }) => {
    await page.goto(ADR);
    await expect(stage(page)).toHaveAttribute("data-stage", "open");

    const metrics = await stage(page).evaluate((element) => ({
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
  });

  test("moves focus to its heading on open, and Esc closes it and returns focus", async ({
    page,
  }) => {
    await page.goto(ADR);
    await expect(heading(page)).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(stage(page)).toHaveAttribute("data-stage", "closed");
    await expect(page.locator("#shell")).toHaveAttribute("data-stage", "closed");
    // Focus returns to what opened it: in the harness that is the one trigger button, as it is the
    // chip or the prompt input in the application.
    await expect(page.locator("#harness-trigger")).toBeFocused();
    expect(await settledTransform(page)).not.toBe("matrix(1, 0, 0, 1, 0, 0)");
  });

  test("a parked stage does not make the shell scrollable sideways", async ({ page }) => {
    await page.goto("/e2e/states");
    await expect(stage(page)).toHaveAttribute("data-stage", "closed");

    const metrics = await page.evaluate(() => {
      const shell = document.getElementById("shell");
      if (shell === null) throw new Error("no shell");
      shell.scrollLeft = 9999;
      return {
        overflow: getComputedStyle(shell).overflowX,
        scrollLeft: shell.scrollLeft,
        documentScrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      };
    });
    expect(metrics.overflow).toBe("clip");
    expect(metrics.scrollLeft).toBe(0);
    expect(metrics.documentScrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
  });

  test("no text in the stage is under 9px, clipped, or left on text-faint", async ({ page }) => {
    await page.goto(ADR);
    await expect(stage(page)).toHaveAttribute("data-stage", "open");

    const problems = await page.evaluate(() => {
      const root = document.querySelector(".ag-stage");
      if (root === null) throw new Error("no stage");
      const faint = getComputedStyle(document.documentElement)
        .getPropertyValue("--color-text-faint")
        .trim();
      const found: string[] = [];
      for (const element of root.querySelectorAll<HTMLElement>("*")) {
        const own = [...element.childNodes].some(
          (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
        );
        if (!own) continue;
        const style = getComputedStyle(element);
        const words = (element.textContent ?? "").trim().slice(0, 24);
        // Ruling P12: nothing a reader needs renders under about 9px, and nothing is cut off.
        if (Number.parseFloat(style.fontSize) < 9) {
          found.push(`${words}: ${style.fontSize}`);
        }
        if (element.scrollWidth > element.clientWidth + 1 && style.overflowX === "hidden") {
          found.push(`${words}: clipped horizontally`);
        }
        // Ruling P11: text-faint is for disabled and placeholder text only.
        if (faint !== "" && style.color === faint && !element.matches(":disabled")) {
          found.push(`${words}: text-faint`);
        }
      }
      return found;
    });
    expect(problems).toEqual([]);
  });

  test("the stage sits above the dock (ruling P13)", async ({ page }) => {
    await page.goto("/");
    const layers = await page.evaluate(() => ({
      stage: getComputedStyle(document.querySelector(".stage") as Element).zIndex,
      dock: getComputedStyle(document.querySelector(".dock-wrap") as Element).zIndex,
    }));
    expect(Number(layers.stage)).toBeGreaterThan(Number(layers.dock));
  });

  test("axe finds no serious violation with the stage open", async ({ page }) => {
    await page.goto(ADR);
    await expect(stage(page)).toHaveAttribute("data-stage", "open");

    const results = await new AxeBuilder({ page }).include(".ag-stage").analyze();
    const serious = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );
    expect(serious.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
  });
});

test.describe("the artifact stage, under reduced motion", () => {
  test.use({ viewport: DESKTOP, reducedMotion: "reduce" });

  test("opens at once, with no animation of its own", async ({ page }) => {
    await page.goto(ADR);
    await expect(stage(page)).toHaveAttribute("data-stage", "open");

    const animated = await page.evaluate(() =>
      document.getAnimations().some((animation) => {
        const target = (animation as { effect?: { target?: Element | null } }).effect?.target;
        return target instanceof Element && target.classList.contains("ag-stage");
      }),
    );
    expect(animated).toBe(false);
    expect(await settledTransform(page)).toBe("matrix(1, 0, 0, 1, 0, 0)");
  });
});

test.describe("the stage between 768 and 1099 (ruling P14)", () => {
  test.use({ viewport: { width: 900, height: 800 } });

  test("the dock gives the stage its width back rather than overlapping it", async ({ page }) => {
    await page.goto("/");
    const closed = await page.evaluate(
      () => (document.querySelector(".ag-dock") as HTMLElement).getBoundingClientRect().right,
    );

    // The real page has no run to play, so the rule is checked by setting the attribute the stage
    // writes. The selector is what matters: `body:has(.shell[data-stage="open"])`.
    const opened = await page.evaluate(() => {
      document.getElementById("shell")?.setAttribute("data-stage", "open");
      return (document.querySelector(".ag-dock") as HTMLElement).getBoundingClientRect().right;
    });
    expect(opened).toBeLessThan(closed);
    expect(closed - opened).toBeGreaterThanOrEqual(tokens.size["stage-w"] / 2);
  });
});

test.describe("the artifact stage, on a phone", () => {
  test.use({ viewport: PHONE });

  test("is a bottom sheet that is a modal dialog and traps focus", async ({ page }) => {
    await page.goto(ADR);
    await expect(stage(page)).toHaveAttribute("data-stage", "open");

    await expect(stage(page)).toHaveAttribute("role", "dialog");
    await expect(stage(page)).toHaveAttribute("aria-modal", "true");

    const box = await stage(page).evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const shell = document.getElementById("shell");
      return {
        width: rect.width,
        height: rect.height,
        shellWidth: shell?.getBoundingClientRect().width ?? 0,
        viewport: window.innerHeight,
      };
    });
    // Full bleed across the shell, rather than the 520px drawer.
    expect(Math.round(box.width)).toBe(Math.round(box.shellWidth));
    // 72% of the viewport (spec 07 section 3.10), within a pixel of rounding.
    expect(Math.abs(box.height - box.viewport * 0.72)).toBeLessThan(2);

    // Tab from the last control inside the sheet cycles back into it rather than leaving.
    const controls = stage(page).locator(
      "a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled])",
    );
    await controls.last().focus();
    await page.keyboard.press("Tab");
    const inside = await page.evaluate(
      () => document.querySelector(".ag-stage")?.contains(document.activeElement) ?? false,
    );
    expect(inside).toBe(true);
  });

  test("has a defined layout at 360 as well as 390 (ruling P14)", async ({ page }) => {
    for (const width of [360, 390, 767]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(ADR);
      await expect(stage(page)).toHaveAttribute("data-stage", "open");
      const metrics = await stage(page).evaluate((element) => ({
        scrollWidth: element.scrollWidth,
        clientWidth: element.clientWidth,
        width: element.getBoundingClientRect().width,
        shell: document.getElementById("shell")?.getBoundingClientRect().width ?? 0,
      }));
      expect(metrics.scrollWidth, `at ${width}`).toBeLessThanOrEqual(metrics.clientWidth);
      expect(Math.round(metrics.width), `at ${width}`).toBe(Math.round(metrics.shell));
    }
  });

  test("nothing inside the sheet overflows it sideways", async ({ page }) => {
    await page.goto(ADR);
    await expect(stage(page)).toHaveAttribute("data-stage", "open");

    // Scoped to the stage: the rest of `/e2e/states` is a component sheet of fixed-width cells and
    // is not laid out for a phone, which `tests/e2e/states.spec.ts` checks at 1440 instead.
    const metrics = await stage(page).evaluate((element) => ({
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
  });
});

test.describe("the contact run's stage", () => {
  test.use({ viewport: DESKTOP });

  test("Esc is inert while an approval is pending", async ({ page }) => {
    await page.goto(CONTACT);
    await expect(stage(page)).toHaveAttribute("data-stage", "open");

    await page.keyboard.press("Escape");
    await expect(stage(page)).toHaveAttribute("data-stage", "open");
    await expect(page.locator("#shell")).toHaveAttribute("data-stage", "open");
  });

  test("the close button does nothing while an approval is pending", async ({ page }) => {
    await page.goto(CONTACT);
    await expect(stage(page)).toHaveAttribute("data-stage", "open");

    await stage(page).getByRole("button", { name: "Close artifact stage" }).click();
    await expect(stage(page)).toHaveAttribute("data-stage", "open");
  });
});
