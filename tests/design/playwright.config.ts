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
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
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
