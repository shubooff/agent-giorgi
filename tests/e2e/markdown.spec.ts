import { expect, test } from "@playwright/test";
import config from "../../agent.config";

// Spec 05 sections 2 and 7 (W-2), against the built app: `/` answers a request whose `Accept`
// names `text/markdown` with the Markdown view and anything else with the prerendered page, and
// `/llms.txt` is plain text. The expected first lines are read from the config, never typed here.

const MARKDOWN = "text/markdown";
const BROWSER = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8";
const FIRST_LINE = `# ${config.identity.name}`;

function varyNames(value: string | undefined): string[] {
  return (value ?? "").split(",").map((name) => name.trim().toLowerCase());
}

test.describe("Markdown content negotiation on /", () => {
  // `Text/Markdown`: a media type is case-insensitive (RFC 9110 section 8.3.1).
  for (const accept of [
    MARKDOWN,
    `${MARKDOWN};q=0.1`,
    `text/html, ${MARKDOWN};q=0.5`,
    "Text/Markdown",
  ]) {
    test(`Accept: ${accept} gets the Markdown view, cacheable and varying on Accept`, async ({
      request,
    }) => {
      const response = await request.get("/", { headers: { Accept: accept } });
      expect(response.status()).toBe(200);
      const headers = response.headers();
      expect(headers["content-type"]).toBe("text/markdown; charset=utf-8");
      expect(varyNames(headers["vary"])).toContain("accept");
      expect(headers["cache-control"]).toBe("public, s-maxage=3600, stale-while-revalidate=86400");
      const body = await response.text();
      expect(body.split("\n")[0]).toBe(FIRST_LINE);
      expect(body).not.toContain("<html");
    });
  }

  for (const accept of [BROWSER, "*/*"]) {
    test(`Accept: ${accept} gets the prerendered page`, async ({ request }) => {
      const response = await request.get("/", { headers: { Accept: accept } });
      expect(response.status()).toBe(200);
      const headers = response.headers();
      expect(headers["content-type"]).toBe("text/html; charset=utf-8");
      // Served from the prerender, so negotiation costs the static page nothing (D-009).
      expect(headers["x-nextjs-prerender"]).toBeDefined();
      expect(await response.text()).toMatch(/^<!DOCTYPE html>/i);
      // Not asserted: `Vary: Accept` on this half. `next.config.ts` sets it through `headers()`,
      // but under `next start` Next.js 16.4.6's page handler replaces `Vary` with its own
      // (`setHeader` in `app-page-runtime.js`); see spec 05 section 2.2.
    });
  }

  test("a browser gets the board", async ({ page }) => {
    const response = await page.goto("/");
    expect(response?.headers()["content-type"]).toBe("text/html; charset=utf-8");
    await expect(page.locator('[data-region="board"]')).toHaveCount(1);
  });
});

test("/llms.txt is plain text from the registry, and not negotiated", async ({ request }) => {
  for (const accept of [MARKDOWN, BROWSER]) {
    const response = await request.get("/llms.txt", { headers: { Accept: accept } });
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("text/plain; charset=utf-8");
    const body = await response.text();
    expect(body.split("\n")[0]).toBe(FIRST_LINE);
    expect(body).toContain(`> ${config.identity.summary}`);
    expect(body).toContain("## Machine access");
  }
});
