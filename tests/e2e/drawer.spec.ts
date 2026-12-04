import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "./helpers/boot-seen";
import config from "../../agent.config";
import { tokens } from "@/lib/motion/tokens";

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

// U-7 (spec 03 section 5.1): the tablist, opening and closing, the height, focus, the dim, reduced
// motion and the phone. Everything is read from the running page; nothing waits on a timer except
// the drawer's own transition, which `transitionend` ends.

const DESKTOP = { width: 1440, height: 900 };
const drawerSel = '[data-region="drawer"]';

// Effective opacity: the element's own times every ancestor's (spec 08 section 5.1).
async function effectiveOpacity(page: Page, selector: string): Promise<number> {
  return page.evaluate((sel) => {
    let opacity = 1;
    for (let node = document.querySelector(sel); node; node = node.parentElement) {
      opacity *= parseFloat(getComputedStyle(node).opacity);
    }
    return opacity;
  }, selector);
}

async function settled(page: Page): Promise<void> {
  await page.evaluate(() =>
    Promise.all(
      document
        .querySelector('[data-region="drawer"]')
        ?.getAnimations({ subtree: false })
        .map((animation) => animation.finished) ?? [],
    ),
  );
}

const COLUMNS = ".board > :is(.ctx, .mid, .tools)";

/** Waits until no transition runs inside the three columns, the drawer's `--behind` included. */
async function columnsSettled(page: Page): Promise<void> {
  await page.evaluate(async (sel) => {
    const cols = [...document.querySelectorAll(sel)];
    for (;;) {
      const running = document
        .getAnimations()
        .filter(
          (a) =>
            a instanceof CSSTransition &&
            cols.some((c) => c.contains((a.effect as KeyframeEffect | null)?.target ?? null)),
        );
      if (running.length === 0) return;
      await Promise.all(running.map((a) => a.finished.catch(() => undefined)));
    }
  }, COLUMNS);
}

/** Every colour the columns paint: each element's text colour and text fill, and each element's
 * and drawn pseudo-element's background and border colours, in document order. */
function painted(page: Page): Promise<string[]> {
  return page.evaluate((sel) => {
    const out: string[] = [];
    let index = 0;
    for (const column of document.querySelectorAll(sel)) {
      for (const element of [column, ...column.querySelectorAll("*")]) {
        index += 1;
        for (const pseudo of [null, "::before", "::after"]) {
          const style = getComputedStyle(element, pseudo);
          if (pseudo !== null && style.content === "none") continue;
          const at = `${index} ${element.tagName.toLowerCase()}.${element.getAttribute("class") ?? ""}${pseudo ?? ""}`;
          for (const property of [
            "color",
            "-webkit-text-fill-color",
            "background-color",
            "border-top-color",
            "border-right-color",
            "border-bottom-color",
            "border-left-color",
          ])
            out.push(`${at} ${property} ${style.getPropertyValue(property)}`);
        }
      }
    }
    return out;
  }, COLUMNS);
}

test.describe("the drawer's tablist", () => {
  test.use({ viewport: DESKTOP });

  test("is a tablist whose arrows, Home and End move the selection and the tab stop", async ({
    page,
  }) => {
    await page.goto("/");
    const tablist = page.getByRole("tablist");
    await expect(tablist).toHaveCount(1);
    const tabs = tablist.getByRole("tab");
    await expect(tabs).toHaveCount(4);
    for (const tab of await tabs.all()) {
      const panel = await tab.getAttribute("aria-controls");
      await expect(page.locator(`#${panel}`)).toHaveAttribute("role", "tabpanel");
      await expect(page.locator(`#${panel}`)).toHaveAttribute(
        "aria-labelledby",
        (await tab.getAttribute("id")) ?? "",
      );
    }
    await tabs.first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(tabs.nth(1)).toBeFocused();
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
    await expect(tabs.nth(1)).toHaveAttribute("tabindex", "0");
    await expect(tabs.first()).toHaveAttribute("tabindex", "-1");
    await expect(page.locator("#panel-trace")).toBeVisible();
    await expect(page.locator("#panel-answer")).toBeHidden();
    await page.keyboard.press("End");
    await expect(tabs.nth(3)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowRight");
    await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowLeft");
    await expect(tabs.nth(3)).toBeFocused();
    await page.keyboard.press("Home");
    await expect(tabs.first()).toBeFocused();
    // Selecting a tab opens the drawer on it.
    await expect(page.locator(drawerSel)).toHaveAttribute("data-drawer", "open");
  });

  test("passes axe, closed and open", async ({ page }) => {
    await page.goto("/");
    const closed = await new AxeBuilder({ page }).include(drawerSel).analyze();
    expect(closed.violations).toEqual([]);
    await page.getByRole("button", { name: config.ui.drawer.toggle }).click();
    await settled(page);
    const open = await new AxeBuilder({ page }).include(drawerSel).analyze();
    expect(open.violations).toEqual([]);
  });
});

for (const viewport of [DESKTOP, { width: 820, height: 1180 }]) {
  test.describe(`opening and closing at ${viewport.width}`, () => {
    test.use({ viewport });

    test("the toggle opens it by transform alone, to a height between 260 px and the cap, and closes it", async ({
      page,
    }) => {
      await page.goto("/");
      const drawer = page.locator(drawerSel);
      const toggle = page.getByRole("button", { name: config.ui.drawer.toggle });
      expect(await drawer.evaluate((el) => getComputedStyle(el).transitionProperty)).toBe(
        "transform",
      );
      await toggle.click();
      await expect(drawer).toHaveAttribute("data-drawer", "open");
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      // Focus moves to the selected tab.
      await expect(page.getByRole("tab", { selected: true })).toBeFocused();
      await settled(page);
      const open = await drawer.evaluate((el) => ({
        height: el.getBoundingClientRect().height,
        transform: getComputedStyle(el).transform,
        board: el.parentElement?.clientHeight ?? 0,
        fixed: getComputedStyle(el).position === "fixed",
      }));
      expect(open.transform).toBe("none");
      expect(open.height).toBeGreaterThanOrEqual(260);
      const over = open.fixed ? viewport.height - 56 : open.board;
      expect(open.height).toBeLessThanOrEqual(Math.max(320, Math.round(over * 0.64)));
      // The open drawer's bottom is the viewport's: it rises from the bottom edge.
      const box = await drawer.boundingBox();
      expect(Math.round((box?.y ?? 0) + (box?.height ?? 0))).toBe(viewport.height);

      await toggle.click();
      await expect(drawer).toHaveAttribute("data-drawer", "closed");
      await settled(page);
      // Closed, only the bar shows and focus is back on the opener, the toggle.
      const closed = await drawer.boundingBox();
      expect(Math.round(closed?.y ?? 0)).toBe(viewport.height - 52);
      await expect(toggle).toBeFocused();
      await expect(page.locator("#panel-answer")).not.toBeInViewport();
    });

    test("Esc closes it, but not from the ask box; a click on the board outside it closes it", async ({
      page,
    }) => {
      await page.goto("/");
      const drawer = page.locator(drawerSel);
      await page.getByRole("tab", { name: "Colophon" }).click();
      await expect(drawer).toHaveAttribute("data-drawer", "open");
      const ask = page.getByRole("textbox", { name: config.ui.ask.label });
      await ask.focus();
      await page.keyboard.press("Escape");
      await expect(drawer).toHaveAttribute("data-drawer", "open");
      await page.getByRole("tab", { name: "Colophon" }).focus();
      await page.keyboard.press("Escape");
      await expect(drawer).toHaveAttribute("data-drawer", "closed");
      // Focus returns to the element that opened it: here the tab it was opened from.
      await expect(page.getByRole("tab", { name: "Colophon" })).toBeFocused();

      await page.getByRole("tab", { name: "Answer" }).click();
      await expect(drawer).toHaveAttribute("data-drawer", "open");
      // A click on a control of the board does not close it; one on the board's empty space does.
      await ask.click();
      await expect(drawer).toHaveAttribute("data-drawer", "open");
      await page.locator('[data-region="gate"]').click({ position: { x: 4, y: 4 } });
      await expect(drawer).toHaveAttribute("data-drawer", "closed");
    });

    // Review of batch b-8, finding 1: `Element.checkVisibility` is Safari 17.4 and later, and Next
    // 16's default targets include Safari 16.4. With the method gone, Esc and the outside click must
    // still close the drawer, and nothing may throw.
    test("Esc and an outside click close it where Element.checkVisibility does not exist", async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.addInitScript(() => {
        Reflect.deleteProperty(Element.prototype, "checkVisibility");
      });
      await page.goto("/");
      expect(await page.evaluate(() => "checkVisibility" in Element.prototype)).toBe(false);
      const drawer = page.locator(drawerSel);
      await page.getByRole("tab", { name: "Colophon" }).click();
      await expect(drawer).toHaveAttribute("data-drawer", "open");
      await page.keyboard.press("Escape");
      await expect(drawer).toHaveAttribute("data-drawer", "closed");

      await page.getByRole("tab", { name: "Answer" }).click();
      await expect(drawer).toHaveAttribute("data-drawer", "open");
      await page.locator('[data-region="gate"]').click({ position: { x: 4, y: 4 } });
      await expect(drawer).toHaveAttribute("data-drawer", "closed");
      expect(errors).toEqual([]);
    });

    // D-062 (#180): behind the open drawer the columns recede by their frames, never by an opacity,
    // so every word in them keeps 4.5:1 (tests/e2e/contrast.spec.ts measures the words and the
    // frames). What moves is `--behind`, from 0 to 1 over `dim` on the three columns alone; while
    // it moves, nothing inside them runs a transition of its own, so each colour follows it.
    test.describe("the board behind it", () => {
      test.use({ reducedMotion: "no-preference" });

      test("recedes over the dim token, and nothing in it is made transparent", async ({
        page,
      }) => {
        await page.goto("/");
        const columns = ".board > :is(.ctx, .mid, .tools)";
        // At rest before the toggle: no transition is left over from the page's first paint.
        await page.waitForFunction(
          (sel) =>
            !document
              .getAnimations()
              .some(
                (a) =>
                  a instanceof CSSTransition &&
                  [...document.querySelectorAll(sel)].some((c) =>
                    c.contains((a.effect as KeyframeEffect | null)?.target ?? null),
                  ),
              ),
          columns,
        );
        await page.getByRole("button", { name: config.ui.drawer.toggle }).click();
        const moving = await page.evaluate((sel) => {
          const cols = [...document.querySelectorAll(sel)];
          return document
            .getAnimations()
            .filter(
              (a): a is CSSTransition =>
                a instanceof CSSTransition && a.transitionProperty === "--behind",
            )
            .map((a) => ({
              column: cols.indexOf((a.effect as KeyframeEffect | null)?.target as Element),
              duration: a.effect?.getTiming().duration,
              easing: a.effect?.getTiming().easing,
            }));
        }, columns);
        expect(moving.map((m) => m.column).sort()).toEqual([0, 1, 2]);
        for (const m of moving) {
          expect(m.duration).toBe(tokens.duration.dim);
          expect(m.easing).toBe(tokens.easing.standard);
        }

        // Halfway there, the colours inside follow `--behind` itself: no transition of their own runs.
        await page.waitForFunction((sel) => {
          const behind = Number(
            getComputedStyle(document.querySelector(sel)!).getPropertyValue("--behind"),
          );
          return behind > 0.1 && behind < 0.9;
        }, columns);
        const chasing = await page.evaluate((sel) => {
          const cols = [...document.querySelectorAll(sel)];
          return document
            .getAnimations()
            .filter(
              (a): a is CSSTransition =>
                a instanceof CSSTransition &&
                a.transitionProperty !== "--behind" &&
                cols.some((c) => c.contains((a.effect as KeyframeEffect | null)?.target ?? null)),
            )
            .map(
              (a) =>
                `${(a.effect as KeyframeEffect | null)?.target?.className ?? ""} ${a.transitionProperty}`,
            );
        }, columns);
        expect(chasing).toEqual([]);

        await page.evaluate((sel) => {
          const cols = [...document.querySelectorAll(sel)];
          return Promise.all(
            document
              .getAnimations()
              .filter(
                (a) =>
                  a instanceof CSSTransition &&
                  cols.includes((a.effect as KeyframeEffect | null)?.target as Element),
              )
              .map((a) => a.finished),
          );
        }, columns);
        const behind = await page.evaluate(
          (sel) =>
            [...document.querySelectorAll(sel)].map((c) =>
              getComputedStyle(c).getPropertyValue("--behind"),
            ),
          columns,
        );
        expect(behind).toEqual(["1", "1", "1"]);
        for (const region of ["context", "ask", "gate", "agent", "timeline", "tools"]) {
          expect(await effectiveOpacity(page, `[data-region="${region}"]`)).toBe(1);
        }
        expect(await effectiveOpacity(page, drawerSel)).toBe(1);
      });

      // Review of batch b-14, finding 1: an engine without `@property` (Firefox before 128, an old
      // webview) takes `--behind` as an ordinary custom property, which never transitions. The
      // columns declare it 0, so closed they draw exactly as with it, and open they reach the same
      // colours.
      test("draws the same without @property, closed and open", async ({ page }) => {
        await page.goto("/");
        const drawer = page.locator(drawerSel);
        const toggle = page.getByRole("button", { name: config.ui.drawer.toggle });
        await columnsSettled(page);
        const front = await painted(page);
        await toggle.click();
        await expect(drawer).toHaveAttribute("data-drawer", "open");
        await columnsSettled(page);
        const behind = await painted(page);
        await toggle.click();
        await expect(drawer).toHaveAttribute("data-drawer", "closed");
        await columnsSettled(page);

        const removed = await page.evaluate(() => {
          let count = 0;
          for (const sheet of document.styleSheets) {
            for (let i = sheet.cssRules.length - 1; i >= 0; i -= 1) {
              const rule = sheet.cssRules[i];
              if (rule instanceof CSSPropertyRule && rule.name === "--behind") {
                sheet.deleteRule(i);
                count += 1;
              }
            }
          }
          return count;
        });
        expect(removed).toBe(1);
        // The pointer is left where the toggle was, which over a closed drawer is a tool card's hover.
        await page.mouse.move(0, 0);
        await columnsSettled(page);
        expect(await painted(page)).toEqual(front);
        await toggle.click();
        await expect(drawer).toHaveAttribute("data-drawer", "open");
        await columnsSettled(page);
        expect(await painted(page)).toEqual(behind);
      });
    });

    test("is not a focus trap: Tab leaves it", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("button", { name: config.ui.drawer.toggle }).click();
      await expect(page.getByRole("tab", { selected: true })).toBeFocused();
      let left = false;
      for (let press = 0; press < 40 && !left; press += 1) {
        await page.keyboard.press("Tab");
        left = await page.evaluate(
          () => !document.activeElement?.closest('[data-region="drawer"]'),
        );
      }
      expect(left).toBe(true);
    });
  });
}

// Review of batch b-8, finding 5: a run-driven open records no opener (spec 03 section 5.1), so
// closing it from inside returns focus to the selected tab, never to an element that opened the
// drawer before the run. The fixture is held back until the visitor has opened and closed it.
test.describe("focus after a run-driven open", () => {
  test.use({ viewport: DESKTOP });

  test("Esc returns focus to the selected tab, not to an earlier opener", async ({ page }) => {
    let release = (): void => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/e2e/fixtures/**", async (route) => {
      await held;
      await route.continue();
    });
    await page.goto("/?state=answer");
    const drawer = page.locator(drawerSel);
    const toggle = page.getByRole("button", { name: config.ui.drawer.toggle });
    await toggle.click();
    await expect(drawer).toHaveAttribute("data-drawer", "open");
    await toggle.click();
    await expect(drawer).toHaveAttribute("data-drawer", "closed");
    await expect(toggle).toBeFocused();

    release();
    await expect(page.locator('main[data-region="board"]')).toHaveAttribute("data-run", "finished");
    await expect(drawer).toHaveAttribute("data-drawer", "open");
    const chip = page.locator(`${drawerSel} #panel-answer .follow [data-chip-id]`).first();
    await chip.focus();
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveAttribute("data-drawer", "closed");
    await expect(page.getByRole("tab", { name: "Answer" })).toBeFocused();
  });
});

test.describe("under reduced motion", () => {
  test.use({ viewport: DESKTOP, reducedMotion: "reduce" });

  test("the drawer opens and closes at once and no card animates", async ({ page }) => {
    await page.goto("/?state=answer");
    const drawer = page.locator(drawerSel);
    await expect(drawer).toHaveAttribute("data-drawer", "open");
    const animations = await page.evaluate(
      () =>
        document.querySelector('[data-region="drawer"]')?.getAnimations({ subtree: true }).length,
    );
    expect(animations).toBe(0);
    expect(await drawer.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
    await page.getByRole("button", { name: config.ui.drawer.toggle }).click();
    // No transition: the closed transform holds as soon as the attribute does.
    await expect(drawer).toHaveAttribute("data-drawer", "closed");
    expect(await drawer.evaluate((el) => getComputedStyle(el).transform)).not.toBe("none");
    expect(await drawer.evaluate((el) => el.getAnimations().length)).toBe(0);
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("it is in the page flow, always expanded, with no toggle, and its tabs still switch", async ({
    page,
  }) => {
    await page.goto("/");
    const drawer = page.locator(drawerSel);
    expect(await drawer.evaluate((el) => getComputedStyle(el).position)).toBe("static");
    await expect(page.getByRole("button", { name: config.ui.drawer.toggle })).toBeHidden();
    await expect(page.locator("#panel-answer")).toBeVisible();
    await page.getByRole("tab", { name: "MCP" }).click();
    await expect(page.locator("#panel-mcp")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#panel-mcp")).toBeVisible();
    // Nothing dims.
    expect(await effectiveOpacity(page, '[data-region="context"]')).toBe(1);
  });
});
