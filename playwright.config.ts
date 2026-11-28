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
  // deployment. `pnpm build` runs before this, here and in CI's browser job.
  webServer: {
    // The `next` binary rather than `pnpm start`, because the webServer inherits PATH: on a
    // machine where another pnpm major shadows Corepack's shim, `pnpm start` refuses to run.
    command: `node_modules/.bin/next start --port ${port}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // NEXT_PUBLIC_E2E is inlined when the app is built, so this only reaches the server process.
    // R-1 needs it in the build itself for /?fixture=… (spec 03 section 7); CI's build step takes
    // no environment today, so that move belongs to the task that adds the fixture hook.
    //
    // CONTACT_TO is a test value, for the reason vitest.config.ts sets the same one (spec 00
    // section 6): `src/env.ts` parses the whole environment on the first read of any key, so a
    // route reading `LIVE_AGENT` — which `/api/agent` does before anything else — needs the always
    // required variables present or it answers 500 instead of its own 503. `LIVE_AGENT` itself is
    // deliberately absent, so the server runs with the `off` default that tests/e2e/live-off.spec.ts
    // asserts, and no key is set, so `/api/contact` takes its labelled mock path.
    env: { NEXT_PUBLIC_E2E: "1", CONTACT_TO: "e2e@example.test" },
  },
});
