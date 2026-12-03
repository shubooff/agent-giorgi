import { expect, test } from "@playwright/test";

// Spec 03 section 9.2 (D-032): each of the eight named states opens from its URL, at the three
// board widths, and reaches its preset on the attributes that exist after U-4: the board's
// `data-run`, the top bar's run state (`data-s` and its words) and the REPLAY badge. The drawer's
// `data-drawer` and selected tab are U-7's islands, and the gate, loop and card `data-s` are U-5's;
// each adds its assertions here. `pnpm test:e2e` builds with NEXT_PUBLIC_E2E=1, so the route exists.

type Preset = {
  readonly run: string;
  readonly label: readonly [s: string, text: string];
  readonly badge: string;
};

const AT_REST: Preset = { run: "idle", label: ["idle", "ready"], badge: "REPLAY" };

const PRESETS: Readonly<Record<string, Preset>> = {
  boot: AT_REST,
  idle: AT_REST,
  welcome: AT_REST,
  running: { run: "running", label: ["busy", "working"], badge: "REPLAY · fixture fit-run" },
  answer: { run: "finished", label: ["done", "answered"], badge: "REPLAY · fixture fit-run" },
  trace: { run: "finished", label: ["done", "answered"], badge: "REPLAY · fixture fit-run" },
  mcp: { run: "finished", label: ["done", "returned"], badge: "REPLAY · fixture mcp-run" },
  colophon: AT_REST,
};

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
];

for (const viewport of VIEWPORTS) {
  for (const [state, preset] of Object.entries(PRESETS)) {
    test(`${state}@${viewport.width} reaches its preset`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(`/?state=${state}`);
      const board = page.locator('main[data-region="board"]');
      const label = page.locator('[data-part="run-state"]');
      const badge = page.locator('[data-part="replay-badge"]');
      await expect(board).toHaveAttribute("data-run", preset.run);
      await expect(label).toHaveAttribute("data-s", preset.label[0]);
      await expect(label).toHaveText(preset.label[1]);
      await expect(badge).toHaveText(preset.badge);
      // Rule 4: the badge is visible at every width.
      await expect(badge).toBeVisible();
    });
  }
}

test("pause and fixture override the preset: a rule-24 fixture reaches the page", async ({
  page,
}) => {
  await page.goto("/?state=answer&fixture=gate-on-topic-run");
  await expect(page.locator('main[data-region="board"]')).toHaveAttribute("data-run", "finished");
  await expect(page.locator('[data-part="run-state"]')).toHaveText("refused");
  await expect(page.locator('[data-part="replay-badge"]')).toHaveText(
    "REPLAY · fixture gate-on-topic-run",
  );

  await page.goto("/?state=answer&pause=3");
  await expect(page.locator('main[data-region="board"]')).toHaveAttribute("data-run", "running");
});

for (const search of [
  "?state=nope",
  "?state=answer&fixture=no-such-run",
  "?state=answer&pause=99",
  "?state=answer&pause=soon",
]) {
  test(`${search} renders idle with the loader's run-error, never another state`, async ({
    page,
  }) => {
    await page.goto(`/${search}`);
    // The reducer takes the loader's run-error while idle (spec 02 section 6), so the board says
    // error and no fixture's run is on it. The drawer's status line, which shows the message, is
    // U-7's island.
    await expect(page.locator('main[data-region="board"]')).toHaveAttribute("data-run", "error");
    await expect(page.locator('[data-part="run-state"]')).toHaveAttribute("data-s", "error");
    await expect(page.locator('[data-part="replay-badge"]')).toHaveText("REPLAY");
  });
}

test("the fixture route serves a fixture by name in this build, and nothing else", async ({
  request,
}) => {
  const fit = await request.get("/e2e/fixtures/fit-run");
  expect(fit.status()).toBe(200);
  expect((await fit.json()).queryId).toBe("fit");
  expect((await request.get("/e2e/fixtures/no-such-run")).status()).toBe(404);
  expect((await request.get("/e2e/fixtures/Fit-run")).status()).toBe(400);
});

test("a page opened without ?state plays nothing", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('main[data-region="board"]')).toHaveAttribute("data-run", "idle");
  await expect(page.locator('[data-part="replay-badge"]')).toHaveText("REPLAY");
});

test("the longest fixture badge fits a 360 px phone without sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/?state=answer&fixture=gate-personal-data-run");
  const badge = page.locator('[data-part="replay-badge"]');
  await expect(badge).toHaveText("REPLAY · fixture gate-personal-data-run");
  await expect(badge).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
