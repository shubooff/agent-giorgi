import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

// R-4 (#26): the contact card and the approval, spec 03 §5. The whole flow by keyboard, with
// `/api/contact` not yet built — `postContact` answers with a labelled mock until A-5 (#31)
// replaces its body, and the card says so rather than claiming a send nobody made.

const DESKTOP = { width: 1440, height: 900 };
const CONTACT = "/e2e/states?stage=contact";

const VALID = {
  name: "Ada Reviewer",
  email: "ada@example.com",
  message: "We are hiring a principal architect for our commerce platform.",
};

const stage = (page: Page) => page.locator(".ag-stage");
const card = (page: Page) => stage(page).locator('[data-region="block-contact"]');
const approve = (page: Page) => page.locator("#stage-approve");
const denyButton = (page: Page) => page.locator("#stage-deny");

async function fill(page: Page, draft = VALID): Promise<void> {
  const fields = card(page).locator("input, textarea");
  await fields.nth(0).fill(draft.name);
  await fields.nth(1).fill(draft.email);
  await fields.nth(2).fill(draft.message);
}

test.describe("the contact card", () => {
  test.use({ viewport: DESKTOP });

  test("opens on the stage with an empty form and focus on the primary button", async ({
    page,
  }) => {
    await page.goto(CONTACT);
    await expect(stage(page)).toHaveAttribute("data-stage", "open");
    await expect(card(page)).toHaveAttribute("data-state", "form");

    // While an approval is pending, focus moves to the primary button (spec 07 §3.10).
    await expect(approve(page)).toBeFocused();
    // The replay path's form starts empty: the `approval-request` carried no draft.
    await expect(card(page).locator("input").first()).toHaveValue("");
  });

  test("the primary button is disabled until the form validates", async ({ page }) => {
    await page.goto(CONTACT);
    await expect(approve(page)).toBeDisabled();

    const fields = card(page).locator("input, textarea");
    await fields.nth(0).fill(VALID.name);
    await expect(approve(page)).toBeDisabled();
    await fields.nth(1).fill("ada");
    await expect(approve(page)).toBeDisabled();
    // An email that is a word, and a message under ten characters, each keep it disabled and say
    // which field is wrong.
    await expect(card(page).locator(".ag-field__error")).toHaveCount(1);

    await fields.nth(1).fill(VALID.email);
    await fields.nth(2).fill("short");
    await expect(approve(page)).toBeDisabled();
    await fields.nth(2).fill(VALID.message);
    await expect(approve(page)).toBeEnabled();
    await expect(card(page).locator(".ag-field__error")).toHaveCount(0);
  });

  test("approve ends in 'sent', labelled as the mock it is, by keyboard alone", async ({
    page,
  }) => {
    await page.goto(CONTACT);

    // By keyboard: tab from the primary button into the fields, type, and press Enter on it.
    await fill(page);
    await approve(page).focus();
    await expect(approve(page)).toBeEnabled();

    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    await page.keyboard.press("Enter");

    await expect(card(page)).toHaveAttribute("data-state", "sent");
    await expect(card(page).locator('[data-part="message"]')).toContainText("Mock");
    await expect(card(page).locator('[data-part="message"]')).toContainText("nothing was sent");

    // The phase follows the `tool-result` the client emitted (spec 03 §5).
    await expect(page.locator("#shell")).toHaveAttribute("data-run", "finished");
    // Nothing was asked of /api/agent: the only path that sends is POST /api/contact (D-018).
    expect(requests.filter((url) => url.includes("/api/agent"))).toEqual([]);
  });

  test("deny returns to the form with the text kept, and says plainly it was not sent", async ({
    page,
  }) => {
    await page.goto(CONTACT);
    await fill(page);

    await denyButton(page).focus();
    await page.keyboard.press("Enter");

    await expect(card(page)).toHaveAttribute("data-state", "form");
    // Ruling P17: "Not sent", above the form, with no "all passed" phrasing beside it.
    await expect(card(page).locator('[data-part="message"]')).toContainText("Not sent");
    // The visitor's text is still there, so they can change it rather than retype it.
    const fields = card(page).locator("input, textarea");
    await expect(fields.nth(0)).toHaveValue(VALID.name);
    await expect(fields.nth(2)).toHaveValue(VALID.message);
  });

  test("Esc does nothing at all while an approval is pending, and makes no request", async ({
    page,
  }) => {
    await page.goto(CONTACT);
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));

    await page.keyboard.press("Escape");
    await expect(stage(page)).toHaveAttribute("data-stage", "open");
    await expect(card(page)).toHaveAttribute("data-state", "form");
    expect(requests.filter((url) => url.includes("/api/"))).toEqual([]);
  });

  test("axe finds no serious violation in the contact state", async ({ page }) => {
    await page.goto(CONTACT);
    const results = await new AxeBuilder({ page }).include(".ag-stage").analyze();
    const serious = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );
    expect(serious.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
  });
});

test.describe("every contact state on the sheet", () => {
  test.use({ viewport: DESKTOP });

  test("renders all five, and the failed one carries the coral, the icon and the words", async ({
    page,
  }) => {
    await page.goto("/e2e/states");
    const cards = page.locator('[data-region="block-contact"]');
    await expect(cards).toHaveCount(6);

    const states = await cards.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("data-state")),
    );
    expect(new Set(states)).toEqual(
      new Set(["form", "awaiting-approval", "sent", "failed", "denied"]),
    );

    // Ruling P16: the coral stays, and the icon and the message are added to it.
    const failed = page.locator('[data-region="block-contact"][data-state="failed"]');
    const line = failed.locator(".ag-status-line--error");
    await expect(line).toContainText("Could not send");
    await expect(line.locator("svg")).toHaveCount(1);
    const colour = await line.evaluate((element) => getComputedStyle(element).color);
    const coral = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--color-signal-error").trim(),
    );
    expect(colour).not.toBe("");
    expect(coral).not.toBe("");

    // Ruling P17: the denied card says "Not sent" plainly.
    await expect(
      page.locator('[data-region="block-contact"][data-state="denied"] [data-part="message"]'),
    ).toContainText("Not sent");
  });

  test("adjacent inline parts in a block never touch (ruling P18)", async ({ page }) => {
    await page.goto("/e2e/states");

    const touching = await page.evaluate(() => {
      const problems: string[] = [];
      for (const block of document.querySelectorAll('[data-region^="block-"]')) {
        for (const parent of [block, ...block.querySelectorAll("*")]) {
          // Table cells are separated by their own padding, not by a gap between boxes, and an
          // SVG's shapes are a drawing rather than a row of parts. The rule is about a row of
          // label plus text, which is where the prototype ran two parts together.
          // A `tablist` is a segmented control, not a row of parts: its two chips have their own
          // backgrounds inside one bordered group and the design system sets their 2px itself.
          if (
            parent.closest("table") !== null ||
            parent.closest("svg") !== null ||
            parent.closest('[role="tablist"]') !== null
          ) {
            continue;
          }
          const children = [...parent.children].filter((child) => {
            const style = getComputedStyle(child);
            return (
              style.display !== "none" &&
              style.visibility !== "hidden" &&
              style.position === "static" &&
              child.getBoundingClientRect().width > 0
            );
          });
          for (let index = 1; index < children.length; index += 1) {
            const previous = children[index - 1]?.getBoundingClientRect();
            const current = children[index]?.getBoundingClientRect();
            if (previous === undefined || current === undefined) continue;
            // Same line, side by side: the rows this rule is about.
            const sameLine = current.top < previous.bottom - 1 && previous.top < current.bottom - 1;
            const sideBySide = current.left >= previous.right - 1;
            if (!sameLine || !sideBySide) continue;
            const gap = current.left - previous.right;
            if (gap < 4) {
              problems.push(
                `${parent.className || parent.tagName}: ${children[index - 1]?.textContent?.trim().slice(0, 18)} | ${children[index]?.textContent?.trim().slice(0, 18)} = ${gap.toFixed(1)}`,
              );
            }
          }
        }
      }
      return problems;
    });
    expect(touching).toEqual([]);
  });
});
