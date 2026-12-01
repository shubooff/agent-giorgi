import { defineConfig, devices } from "@playwright/test";

const port = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  // tests/design/ is the design suite's own home (spec 08 section 8); it is not part of test:e2e.
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Spec 09 section 1: the browser suites run against a local production build, never a
  // deployment. `pnpm test:e2e` builds before this.
  webServer: {
    // The `next` binary rather than `pnpm start`, because the webServer inherits PATH: on a
    // machine where another pnpm major shadows Corepack's shim, `pnpm start` refuses to run.
    command: `node_modules/.bin/next start --port ${port}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // NEXT_PUBLIC_E2E is inlined when the app is built, so this only reaches the server process;
    // `pnpm test:e2e` sets it on its own build for /?state= and /e2e/states (spec 00 section 2).
    env: { NEXT_PUBLIC_E2E: "1" },
  },
});
