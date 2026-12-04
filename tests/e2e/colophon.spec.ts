import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "./helpers/boot-seen";
import { currentRelease } from "@/lib/release";
import config from "../../agent.config";

// U-12 (spec 03 section 5.5, D-052): the Colophon tab against a local production build. The rows
// are checked against the config and against the packages installed in this checkout, read here
// from `node_modules` rather than from the generated module the page reads, so the test does not
// grade the page by its own source. The version row is the build's release (D-048).

const panel = "#panel-colophon";
const words = config.ui.colophon;
const release = currentRelease(config.repository);

function installedMajor(name: string): number | null {
  try {
    const manifest: unknown = JSON.parse(readFileSync(`node_modules/${name}/package.json`, "utf8"));
    if (typeof manifest !== "object" || manifest === null || !("version" in manifest)) return null;
    const match = /^(\d+)\./.exec(String(manifest.version));
    return match === null ? null : Number(match[1]);
  } catch {
    return null;
  }
}

// The rows the page should print after `version` and `source`: a row naming a package not
// installed is left out (rule 3).
const stack = words.stack.flatMap((row) => {
  if (row.package === null) return [row.label, row.text];
  const major = installedMajor(row.package);
  return major === null ? [] : [row.label, row.text.replaceAll("{major}", String(major))];
});

async function openTab(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByRole("tab", { name: "Colophon" }).click();
  await expect(page.locator('[data-region="drawer"]')).toHaveAttribute("data-drawer", "open");
  await expect(page.locator(panel)).toBeVisible();
}

for (const javaScriptEnabled of [true, false]) {
  test.describe(`with JavaScript ${javaScriptEnabled ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled, viewport: { width: 1440, height: 900 } });

    test("the rows, the house rules and the signature come from the config and the build", async ({
      page,
    }) => {
      if (javaScriptEnabled) await openTab(page);
      else await page.goto("/");
      await expect(page.locator(`${panel} .ans-k`).first()).toHaveText(words.kicker);
      await expect(page.locator(`${panel} h2.ans-t`)).toHaveText(words.title);

      const cells = await page.locator(`${panel} .col-rows > *`).allTextContents();
      const version =
        release.tag === null ? config.ui.top.untagged : `${release.tag} · ${words.versionNote}`;
      expect(cells).toEqual([
        words.versionLabel,
        version,
        words.sourceLabel,
        config.repository.replace(/^https:\/\//, ""),
        ...stack,
      ]);
      // D-027: there is no graph.
      expect(cells.join(" ").toLowerCase()).not.toContain("graph");
      const versionLink = page.locator(`${panel} .col-rows a[href*="/releases/"]`);
      await expect(versionLink).toHaveCount(release.href === null ? 0 : 1);

      const heading = page.locator(`${panel} h3#rules`);
      await expect(heading).toHaveText(words.rulesTitle);
      const items = page.locator(`${panel} ol.rules > li`);
      await expect(items).toHaveText(words.rules.map((rule) => rule.text));
      for (const [index, rule] of words.rules.entries()) {
        const number = String(rule.rule).padStart(2, "0");
        await expect(items.nth(index)).toHaveAttribute("data-rule", number);
        const shown = await items
          .nth(index)
          .evaluate((item) => getComputedStyle(item, "::before").content);
        expect(shown).toBe(`"${number}"`);
      }
      await expect(page.locator(`${panel} .sig`)).toHaveText(
        `${config.identity.name} · ${release.tag ?? config.ui.top.untagged} · ${words.signature}`,
      );
    });
  });
}

test("axe finds nothing in the Colophon tab", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTab(page);
  const axe = await new AxeBuilder({ page }).include(panel).analyze();
  expect(axe.violations).toEqual([]);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 820, height: 1180 } });

  test("the tab opens on its rows and the heading takes focus from /rules", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => {
      const input = document.querySelector('[data-region="ask"] input');
      return input !== null && Object.keys(input).some((key) => key.startsWith("__reactProps"));
    });
    const input = page.locator('[data-region="ask"] input');
    await input.fill("/rules");
    await input.press("Enter");
    await expect(page.locator(`${panel} h3#rules`)).toBeFocused();
    await expect(page.locator(`${panel} h3#rules`)).toBeInViewport();
  });
});
