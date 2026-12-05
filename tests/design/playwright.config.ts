import { defineConfig, devices } from "@playwright/test";

// The design suite's own configuration (spec 08 sections 5 and 8), apart from test:e2e's. It runs
// against a local production build made with NEXT_PUBLIC_E2E=1, which `pnpm test:design` checks
// before it starts, and the pinned canvas served from design/source/canvas. The ports avoid
// test:e2e's 3100 and the dev server's 3000; `pnpm test:design --port` and `--boards-port` move them.
const port = Number(process.env.DESIGN_PORT ?? 3210);
const boardsPort = Number(process.env.DESIGN_BOARDS_PORT ?? 4173);

export default defineConfig({
  testDir: ".",
  testMatch: "design.spec.ts",
  // One worker: each board's two sides are extracted once and its tests read the result.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? "github" : "list",
  timeout: 60_000,
  // The whole run's bound (#195, spec 08 section 5.7): twice section 5.6's five-minute budget for
  // every board. The runner keeps it, apart from the worker, so it holds whatever a test does.
  globalTimeout: 10 * 60_000,
  use: {
    baseURL: `http://127.0.0.1:${port}`,
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // Unhinted text on Linux, as on macOS, where the boards were drawn and every board run
        // before CI was made. Chromium on Linux hints glyphs by default, which rounds each advance
        // to a whole pixel: 11px Geist Mono is 7px a character there and 6.6px on macOS. The flag
        // changes nothing on macOS, applies to both sides of every comparison, and loosens no
        // tolerance. The boards' gate overflows its check row at 820 by 1.6px unhinted and 16px
        // hinted; the page fits the row either way (#213, D-072), so with hinting on the two would
        // differ by design. tests/e2e/gate-row.spec.ts measures the page's row without the flag.
        launchOptions: { args: ["--font-render-hinting=none"] },
      },
    },
  ],
  webServer: [
    {
      // The `next` binary, as test:e2e's configuration explains.
      command: `node_modules/.bin/next start --port ${port}`,
      cwd: "../..",
      url: `http://127.0.0.1:${port}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { NEXT_PUBLIC_E2E: "1" },
    },
    {
      command: `node tests/design/serve-boards.mjs ${boardsPort}`,
      cwd: "../..",
      url: `http://127.0.0.1:${boardsPort}/canvas.json`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
  ],
});
