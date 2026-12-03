import { test as base } from "@playwright/test";
import { BOOT_KEY } from "@/lib/boot";

// Spec 02 section 12: a first visit to `/` plays the boot, and the overlay covers the board for
// about three seconds. The suites that test the board, not the boot, open `/` as a visitor who has
// already seen it in this tab: the key is set before any of the page's scripts run, so the head
// script never sets `data-boot`. `tests/e2e/boot.spec.ts` uses Playwright's own `test`.
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript((key: string) => {
      try {
        sessionStorage.setItem(key, "1");
      } catch {
        // A page whose storage is refused plays the boot; none of these suites opens one.
      }
    }, BOOT_KEY);
    await use(context);
  },
});

export { expect, type Locator, type Page } from "@playwright/test";
