import { expect, type Page, test } from "@playwright/test";
import { BOOT_FRAME, BOOT_KEY, assemblyMs, ASSEMBLY_ELEMENTS } from "@/lib/boot";
import { tokens } from "@/lib/motion/tokens";
import config from "../../agent.config";

// Spec 02 section 12 (U-11's "done when", spec 14): the boot plays once per tab, is skipped by any
// key or click, never runs under reduced motion or in a fixture state other than `boot`, leaves a
// page without JavaScript complete, and is replayed by the mark but not while a run is in
// progress. This file uses Playwright's own `test`, so every page here starts as a first visit.

const DESKTOP = { width: 1440, height: 900 } as const;
const overlay = (page: Page) => page.locator('[data-region="boot"]');
const lines = (page: Page) => overlay(page).locator("li");
const boot = (page: Page) =>
  page.evaluate(() => document.documentElement.getAttribute("data-boot"));
const seen = (page: Page) => page.evaluate((key) => sessionStorage.getItem(key), BOOT_KEY);

// #217: the overlay is visible from the first paint, drawn by the head script's attribute and CSS
// before any island has hydrated. A key or click in that stretch reaches a listener only if React
// hydrates inside its dispatch, and otherwise none (#229). Once the island has taken over, moving
// `data-boot` from the script's "" to `play`, its listeners are there, so a test that skips the boot
// waits for that first, and then checks the skip happened at once, not at the sequence's own end.
const takenOver = (page: Page) => expect.poll(() => boot(page)).toBe("play");

// The ten lines of spec 02 section 12: identity, content, tools and its two rows of names, input
// gate, mcp, model, limits, release.
const ROWS = 10;

test.use({ viewport: DESKTOP });

test("a first visit plays the boot to its end, sets the key, assembles the board and opens the welcome", async ({
  page,
}) => {
  await page.goto("/");
  await expect(overlay(page)).toBeVisible();
  expect(await boot(page)).toBe("play");
  await expect(overlay(page).locator(".boot__id")).toHaveText(config.identity.uri);
  // Every line ends up there, a count or a name, and the release reads the build's tag.
  await expect(lines(page)).toHaveCount(ROWS);
  await expect(lines(page).first()).toContainText(config.identity.uri);
  await expect(lines(page).last()).toContainText("release");
  for (const word of ["ok", "ready", "armed", "signed", "tagged", "listening"]) {
    await expect(overlay(page)).not.toContainText(new RegExp(`\\b${word}\\b`));
  }
  // It leaves on its own, then the board assembles and the drawer opens on the welcome pane.
  await expect(overlay(page)).toBeHidden({ timeout: 6000 });
  expect(await seen(page)).toBe("1");
  await expect.poll(() => boot(page), { timeout: 4000 }).toBeNull();
  await expect(page.locator('[data-region="drawer"]')).toHaveAttribute("data-drawer", "open");
  await expect(page.locator('[data-region="context"] > *').first()).toHaveCSS("opacity", "1");
});

test("the lines arrive one boot-line apart, after boot-lead, with the bar moving by scaleX", async ({
  page,
}) => {
  // A collector installed before the page's scripts: the time each line is added.
  await page.addInitScript(() => {
    const times: number[] = [];
    const started: number[] = [];
    Object.assign(window, { __boot: { times, started } });
    new MutationObserver((records) => {
      for (const record of records) {
        if (
          record.type === "attributes" &&
          document.documentElement.getAttribute("data-boot") === "play"
        ) {
          started.push(performance.now());
        }
        for (const node of record.addedNodes) {
          if (node instanceof HTMLLIElement && node.closest(".boot") !== null) {
            times.push(performance.now());
          }
        }
      }
    }).observe(document, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-boot"],
    });
  });
  await page.goto("/");
  await expect(lines(page)).toHaveCount(ROWS);
  const { times, started } = await page.evaluate(
    () => (window as unknown as { __boot: { times: number[]; started: number[] } }).__boot,
  );
  expect(times).toHaveLength(ROWS);
  expect(started).toHaveLength(1);
  // Timers are not frames: each wait is its token within a frame or two.
  const lead = (times[0] ?? 0) - (started[0] ?? 0);
  expect(lead).toBeGreaterThan(tokens.duration["boot-lead"] - 40);
  expect(lead).toBeLessThan(tokens.duration["boot-lead"] + 80);
  const gaps = times.slice(1).map((time, index) => time - (times[index] ?? 0));
  for (const gap of gaps) {
    expect(gap).toBeGreaterThan(tokens.duration["boot-line"] - 40);
    expect(gap).toBeLessThan(tokens.duration["boot-line"] + 60);
  }
  const bar = overlay(page).locator(".boot__bar i");
  await expect(bar).toHaveCSS("transition-duration", `${tokens.duration["boot-bar"] / 1000}s`);
  await expect(bar).toHaveAttribute("style", /scaleX\(1\)/);
});

test("once per tab: a reload with the key set shows the board at once", async ({ page }) => {
  await page.goto("/");
  await takenOver(page);
  await page.keyboard.press("Shift");
  expect(await seen(page)).toBe("1");
  await page.reload();
  await expect(overlay(page)).toBeHidden();
  expect(await boot(page)).toBeNull();
  // No assembly and no welcome after a reload: the idle page.
  await expect(page.locator('[data-region="drawer"]')).not.toHaveAttribute("data-drawer", "open");
});

test("any key skips it, and the key still does its own work", async ({ page }) => {
  await page.goto("/");
  await expect(overlay(page)).toBeVisible();
  await takenOver(page);
  await page.keyboard.press("Tab");
  // At once, not at the sequence's own end, which sets the same attributes.
  expect(await boot(page)).toBe("assemble");
  await expect(overlay(page)).toHaveAttribute("data-done", "");
  await expect(overlay(page)).toBeHidden();
  expect(await seen(page)).toBe("1");
  // Tab moved focus to the first control, the brand, behind the overlay it skipped: the boot never
  // consumes a key (spec 02 section 12, D-048).
  await expect(page.locator('[data-region="top-bar"] .brand')).toBeFocused();
});

test("/ skips it and still focuses the ask box with the slash in it (D-048)", async ({ page }) => {
  await page.goto("/");
  await expect(overlay(page)).toBeVisible();
  await takenOver(page);
  await page.keyboard.press("/");
  expect(await boot(page)).toBe("assemble");
  await expect(overlay(page)).toBeHidden();
  const input = page.locator('[data-region="ask"] input');
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("/");
});

// #217, what made the test above flaky: the overlay shows from the first paint, and a key pressed
// before the island has hydrated makes React hydrate synchronously inside that key's dispatch. The
// island mounts and the boot starts after the key was pressed, and the skip used to take it for the
// key that asked for a replay, so it focused the ask box and left the lines playing to their end.
// Here the key is made before the island takes over and delivered as it does, which is what that
// hydration does with a real one.
test("a key pressed before the island takes over still skips it", async ({ page }) => {
  await page.addInitScript(() => {
    const key = new KeyboardEvent("keydown", { key: "/", bubbles: true });
    const observer = new MutationObserver(() => {
      if (document.documentElement.getAttribute("data-boot") !== "play") return;
      observer.disconnect();
      document.body.dispatchEvent(key);
      Object.assign(window, { __afterKey: document.documentElement.getAttribute("data-boot") });
    });
    // The document, not <html>: an init script runs before <html> exists.
    observer.observe(document, { subtree: true, attributes: true, attributeFilter: ["data-boot"] });
  });
  await page.goto("/");
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __afterKey?: string }).__afterKey))
    .toBe("assemble");
  await expect(page.locator('[data-region="ask"] input')).toBeFocused();
  await expect(overlay(page)).toBeHidden();
});

test("a click skips it, and the overlay takes no focus", async ({ page }) => {
  await page.goto("/");
  await expect(overlay(page)).toBeVisible();
  await expect(overlay(page)).toHaveAttribute("aria-hidden", "true");
  expect(await overlay(page).locator("a, button, input, [tabindex]").count()).toBe(0);
  await takenOver(page);
  await overlay(page).click();
  expect(await boot(page)).toBe("assemble");
  await expect(overlay(page)).toBeHidden();
  expect(await seen(page)).toBe("1");
});

test("the board's regions assemble on the tokens: one assemble-stagger apart, each over assemble", async ({
  page,
}) => {
  await page.goto("/");
  await expect(overlay(page)).toBeVisible();
  // Held at the start state behind the overlay.
  await expect(page.locator('[data-region="context"] > *').first()).toHaveCSS("opacity", "0");
  await takenOver(page);
  await overlay(page).click();
  expect(await boot(page)).toBe("assemble");
  const timing = await page.evaluate(() => {
    const elements = [
      ...document.querySelectorAll(
        '[data-region="context"] > *, .mid > *, [data-region="tools"] > *',
      ),
    ];
    return elements.map((element) => {
      const style = getComputedStyle(element);
      return {
        delay: style.transitionDelay.split(",").map((value) => value.trim()),
        duration: style.transitionDuration.split(",").map((value) => value.trim()),
      };
    });
  });
  expect(timing).toHaveLength(ASSEMBLY_ELEMENTS);
  timing.forEach((element, index) => {
    const stagger = (index * tokens.duration["assemble-stagger"]) / 1000;
    expect(element.duration.slice(0, 2)).toEqual(
      Array(2).fill(`${tokens.duration.assemble / 1000}s`),
    );
    expect(element.delay.slice(0, 2).map(parseFloat)).toEqual([stagger, stagger]);
  });
  await expect.poll(() => boot(page), { timeout: assemblyMs(ASSEMBLY_ELEMENTS) + 2000 }).toBeNull();
});

test.describe("under reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("it never plays, and the mark shows every line at once with no animation", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(overlay(page)).toBeHidden();
    expect(await boot(page)).toBeNull();
    await page.locator('[data-region="top-bar"] .brand').click();
    await expect(overlay(page)).toBeVisible();
    await expect(overlay(page)).toHaveAttribute("data-phase", "still");
    await expect(lines(page)).toHaveCount(ROWS);
    // The board is not held behind it.
    expect(await boot(page)).toBeNull();
    const running = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((animation) => {
          const target = (animation.effect as KeyframeEffect | null)?.target;
          return target instanceof Element && target.closest(".boot") !== null;
        })
        .map((animation) => animation.effect?.getComputedTiming().duration),
    );
    expect(running).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(overlay(page)).toBeHidden();
  });

  // Spec 02 section 12 and D-048 item 9 (review of batch b-9, finding 3): the still list leaves the
  // board alone, so a drawer the visitor had open is still open once it is dismissed.
  test("a replay leaves an open drawer open, by the mark and by /replay", async ({ page }) => {
    await page.goto("/?state=answer");
    const drawer = page.locator('[data-region="drawer"]');
    await expect(drawer).toHaveAttribute("data-drawer", "open");
    await page.locator('[data-region="top-bar"] .brand').click();
    await expect(overlay(page)).toHaveAttribute("data-phase", "still");
    await expect(drawer).toHaveAttribute("data-drawer", "open");
    // Shift skips it and does nothing else (Escape would also close the drawer, spec 03 §3.4).
    await page.keyboard.press("Shift");
    await expect(overlay(page)).toBeHidden();
    await expect(drawer).toHaveAttribute("data-drawer", "open");

    const input = page.locator('[data-region="ask"] input');
    await input.fill("/replay");
    await input.press("Enter");
    await expect(overlay(page)).toHaveAttribute("data-phase", "still");
    await page.keyboard.press("Shift");
    await expect(overlay(page)).toBeHidden();
    await expect(drawer).toHaveAttribute("data-drawer", "open");
  });
});

test("a fixture state other than boot never plays it; the boot state holds the frame", async ({
  page,
}) => {
  await page.goto("/?state=idle");
  await expect(overlay(page)).toBeHidden();
  expect(await boot(page)).toBeNull();

  await page.goto("/?state=boot");
  await expect(overlay(page)).toBeVisible();
  await expect(overlay(page)).toHaveAttribute("data-phase", "hold");
  await expect(lines(page)).toHaveCount(BOOT_FRAME.lines);
  await expect(overlay(page).locator(".boot__bar i")).toHaveAttribute("style", /scaleX\(0\.75\)/);
  // Held: nothing moves on, and the key is never set by a held frame.
  await page.waitForTimeout(tokens.duration["boot-lead"] + 10 * tokens.duration["boot-line"]);
  await expect(lines(page)).toHaveCount(BOOT_FRAME.lines);
  expect(await seen(page)).toBeNull();
});

test("the mark replays the boot, ignoring the key", async ({ page }) => {
  await page.goto("/");
  await takenOver(page);
  await overlay(page).click();
  await expect(overlay(page)).toBeHidden();
  await expect.poll(() => boot(page), { timeout: 4000 }).toBeNull();
  await page.locator('[data-region="top-bar"] .brand').click();
  await expect(overlay(page)).toBeVisible();
  expect(await boot(page)).toBe("play");
  // The click that asked for it did not skip it, and the replay closed the drawer.
  await expect(lines(page).first()).toBeVisible();
  await expect(page.locator('[data-region="drawer"]')).not.toHaveAttribute("data-drawer", "open");
  await expect(overlay(page)).toBeHidden({ timeout: 6000 });
});

test("/replay replays it from the ask box", async ({ page }) => {
  await page.goto("/");
  await takenOver(page);
  await overlay(page).click();
  await expect.poll(() => boot(page), { timeout: 4000 }).toBeNull();
  const input = page.locator('[data-region="ask"] input');
  await input.fill("/replay");
  await input.press("Enter");
  await expect(overlay(page)).toBeVisible();
  expect(await boot(page)).toBe("play");
  // The Enter that asked for it did not skip it.
  await expect(lines(page).first()).toBeVisible();
  await expect(overlay(page)).toBeHidden({ timeout: 6000 });
});

test("the mark does not replay it while a run is in progress", async ({ page }) => {
  // The state route's running preset holds a run mid-step, which is what in progress means.
  await page.goto("/?state=running");
  await expect(page.locator('main[data-region="board"]')).toHaveAttribute("data-run", "running");
  await page.locator('[data-region="top-bar"] .brand').click();
  await page.waitForTimeout(tokens.duration["boot-lead"] + tokens.duration["boot-line"]);
  await expect(overlay(page)).toBeHidden();
  expect(await boot(page)).toBeNull();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the board is there and the overlay is not", async ({ page }) => {
    await page.goto("/");
    await expect(overlay(page)).toBeHidden();
    expect(await page.locator("html").getAttribute("data-boot")).toBeNull();
    await expect(page.locator('[data-region="context"] > *').first()).toHaveCSS("opacity", "1");
    await expect(page.locator('[data-region="tools"]')).toBeVisible();
  });
});

// D-054: each value takes the signal colour of the board part its line names, `release` stays
// text-primary, the labels and the tool names stay muted, and the mark is the agent's amber, while
// the boot plays and in the held frame alike. Colours are compared as the browser resolves them,
// against the tokens resolved the same way.
async function resolved(page: Page, token: string): Promise<string> {
  return page.evaluate((name) => {
    const probe = document.createElement("span");
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  }, token);
}

const SIGNALS = [
  ["agent", "--color-signal-agent"],
  ["context", "--color-signal-context"],
  ["tool", "--color-signal-tool"],
  ["eval", "--color-signal-eval"],
] as const;

async function valueColours(page: Page): Promise<readonly (readonly [string | null, string])[]> {
  return lines(page).evaluateAll((items) =>
    items.flatMap((item) => {
      const value = item.querySelector(".r");
      if (value === null || (value.textContent ?? "") === "") return [];
      return [[value.getAttribute("data-k"), getComputedStyle(value).color] as const];
    }),
  );
}

test("the boot's values carry the colours of the parts they name, and the mark is amber", async ({
  page,
}) => {
  await page.goto("/");
  await expect(lines(page)).toHaveCount(ROWS);
  const tokenOf = new Map<string | null, string>([
    [null, await resolved(page, "--color-text-primary")],
  ]);
  for (const [signal, token] of SIGNALS) tokenOf.set(signal, await resolved(page, token));
  const colours = await valueColours(page);
  // identity, content, tools, input gate, mcp, model, limits, release: eight values.
  expect(colours.map(([signal]) => signal)).toEqual([
    "agent",
    "context",
    "tool",
    "eval",
    "tool",
    "agent",
    "agent",
    null,
  ]);
  for (const [signal, colour] of colours) expect(colour, String(signal)).toBe(tokenOf.get(signal));
  await expect(overlay(page).locator(".boot__id .mark")).toHaveCSS(
    "color",
    tokenOf.get("agent") ?? "",
  );

  // The held frame draws the same colours.
  await page.goto("/?state=boot");
  await expect(overlay(page)).toHaveAttribute("data-phase", "hold");
  const held = await valueColours(page);
  expect(held.map(([signal]) => signal)).toEqual(["agent", "context", "tool", "eval"]);
  for (const [signal, colour] of held) expect(colour, String(signal)).toBe(tokenOf.get(signal));
  await expect(overlay(page).locator(".boot__id .mark")).toHaveCSS(
    "color",
    tokenOf.get("agent") ?? "",
  );
});
