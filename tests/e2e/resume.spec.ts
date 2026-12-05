import { readdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import { buildRegistry, type Registry } from "@/lib/content/build";
import { parseContentEntries } from "@/lib/content/load";
import config from "../../agent.config";
import { e2eOrigin } from "./helpers/origin";

// Spec 05 sections 3 and 4 (W-3's "done when"): with JavaScript disabled, /resume is complete in
// the HTML — the identity, every section with its config heading, every content item under its own
// id in the registry's order, the sample tag on every sample, and the JSON-LD — and `/` links to it
// from the top bar. The expected values come from the config and the content files, never typed
// here. The registry is built from the files as scripts/check-content.mjs builds it, because
// Playwright's loader has no `import.meta.glob`.

const root = path.resolve(import.meta.dirname, "../..");

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return files(full);
    return entry.name.endsWith(".ts") ? [full] : [];
  });
}

async function contentRegistry(): Promise<Registry> {
  const modules: Record<string, unknown> = {};
  for (const file of files(path.join(root, "content"))) {
    modules[`/${path.relative(root, file).split(path.sep).join("/")}`] = await import(
      pathToFileURL(file).href
    );
  }
  return buildRegistry(config, parseContentEntries(modules));
}

const words = config.ui.resume;

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const) {
  test.describe(`/resume without JavaScript at ${viewport.width}`, () => {
    test.use({ javaScriptEnabled: false, viewport });

    test("is complete: identity, every section and every item under its id, in order", async ({
      page,
    }) => {
      const registry = await contentRegistry();
      const response = await page.goto("/resume");
      expect(response?.status()).toBe(200);

      await expect(page).toHaveTitle(`${config.identity.name} · ${words.title}`);
      await expect(page.locator("h1")).toHaveText(config.identity.name);
      await expect(page.locator(".cv__role")).toContainText(config.identity.role);
      await expect(page.locator(".cv__summary")).toContainText(config.identity.summary);
      await expect(page.locator('a[href="/"]').first()).toHaveText(words.back);
      await expect(page.locator('nav a[rel="me"]')).toHaveCount(config.links.length);

      const headings = [words.links, words.about, words.roles, words.projects, words.skills];
      if (registry.lab.length > 0) headings.push(words.lab);
      await expect(page.locator("h2")).toHaveText(headings);

      await expect(page.locator(`section#${registry.about.id}`)).toContainText(
        registry.about.story,
      );
      for (const principle of registry.about.principles) {
        await expect(page.locator(`li#${principle.id}`)).toHaveText(principle.text);
      }

      const ids = async (selector: string): Promise<string[]> =>
        page.locator(selector).evaluateAll((nodes) => nodes.map((node) => node.id));
      expect(await ids('section[aria-labelledby="cv-roles"] li[id]')).toEqual(
        registry.roles.map((role) => role.id),
      );
      expect(await ids('section[aria-labelledby="cv-projects"] article[id]')).toEqual(
        registry.projects.map((project) => project.id),
      );
      expect(await ids('section[aria-labelledby="cv-skills"] tr[id]')).toEqual(
        registry.skills.map((skill) => skill.id),
      );
      expect(await ids('section[aria-labelledby="cv-lab"] li[id]')).toEqual(
        registry.lab.map((item) => item.id),
      );
      for (const skill of registry.skills) {
        for (const item of skill.items) {
          await expect(page.locator(`section[aria-labelledby="cv-skills"]`)).toContainText(
            item.name,
          );
        }
      }
      // Every role's proof links to a project on the same page.
      for (const role of registry.roles) {
        for (const id of role.proof) {
          await expect(page.locator(`li#${role.id} a[href="#${id}"]`)).toHaveCount(1);
          await expect(page.locator(`#${id}`)).toHaveCount(1);
        }
      }
    });

    test("tags every sample: the summary, about and each sample item (D-016)", async ({ page }) => {
      const registry = await contentRegistry();
      await page.goto("/resume");
      const tag = ".cv__sample";
      await expect(page.locator(`.cv__summary ${tag}`)).toHaveCount(config.identity.sample ? 1 : 0);
      await expect(page.locator(`section#${registry.about.id} > p ${tag}`)).toHaveCount(
        registry.about.sample ? 1 : 0,
      );
      const items = [...registry.roles, ...registry.projects, ...registry.lab];
      for (const item of items) {
        await expect(page.locator(`#${item.id} h3 ${tag}`), item.id).toHaveCount(
          item.sample ? 1 : 0,
        );
      }
      for (const skill of registry.skills) {
        await expect(page.locator(`tr#${skill.id} th ${tag}`), skill.id).toHaveCount(
          skill.sample ? 1 : 0,
        );
      }
      for (const node of await page.locator(tag).all()) await expect(node).toHaveText(words.sample);
    });

    test("carries the ProfilePage JSON-LD and the Open Graph image", async ({ page }) => {
      const registry = await contentRegistry();
      await page.goto("/resume");
      const text = await page.locator('script[type="application/ld+json"]').textContent();
      const data: unknown = JSON.parse(text ?? "null");
      expect(data).toEqual({
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        mainEntity: {
          "@type": "Person",
          name: config.identity.name,
          jobTitle: config.identity.role,
          description: `${registry.hasSamples ? "SAMPLE CONTENT — " : ""}${config.identity.summary}`,
          url: `${e2eOrigin(process.env.NEXT_PUBLIC_SITE_ORIGIN)}/`,
          sameAs: config.links.filter((link) => link.kind !== "email").map((link) => link.href),
        },
      });
      const image = page.locator('meta[property="og:image"]');
      await expect(image).toHaveAttribute("content", /\/opengraph-image(\?|$)/);
      await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
        "content",
        "summary_large_image",
      );
    });
  });
}

test.describe("the top bar without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("links to /resume, and the link works", async ({ page }) => {
    await page.goto("/");
    const link = page.locator('[data-region="top-bar"] [data-part="resume"]');
    await expect(link).toHaveAttribute("href", "/resume");
    await expect(link).toHaveText(config.ui.top.resume);
    await link.click();
    await expect(page).toHaveURL(/\/resume$/);
    await expect(page.locator("h1")).toHaveText(config.identity.name);
  });
});
