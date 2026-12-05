import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "./helpers/boot-seen";
import { type AgentEvent, type Trace, TraceSchema } from "@/lib/schema";

// U-6's "done when" (spec 02 §8, spec 07 §3.6): the drawn bars equal the fixture's recorded atMs
// and durationMs, under reduced motion too, and the timeline is live while a run plays and final
// after it. Every expectation here is computed from the fixture file, never from lanes(): the bars'
// offsets in their accessible names, their inline percentages and their boxes against the track.
// The state route pauses a run after an index, so a pause shows the timeline mid-run.

function trace(name: string): Trace {
  return TraceSchema.parse(JSON.parse(readFileSync(`tests/fixtures/${name}.json`, "utf8")));
}

const FIT = trace("fit-run");
const MCP = trace("mcp-run");
const TOOL_ERROR = trace("tool-error-run");

// The events row ticks every event of the run, the answer channel's `text-delta` and `block`
// included: they never enter the run state (rule 2), and the island takes them from the answer
// accumulator (D-044, #157).
function ticked(events: readonly AgentEvent[]): readonly AgentEvent[] {
  return events;
}

function seconds(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}

type Bar = {
  readonly name: string;
  readonly startMs: number;
  readonly endMs: number;
  // The measured duration written in the name: the result's durationMs, or "open".
  readonly measured: string;
};

// One bar per tool call in the first `count` events, numbered in call order, ended by its result.
function toolBars(events: readonly AgentEvent[], count: number): readonly Bar[] {
  const played = events.slice(0, count);
  const nowMs = ticked(played).at(-1)?.atMs ?? 0;
  return played.flatMap((event, index) => {
    if (event.type !== "tool-call") return [];
    const number = played.slice(0, index + 1).filter((e) => e.type === "tool-call").length;
    const end = played.find(
      (e) => (e.type === "tool-result" || e.type === "tool-error") && e.callId === event.callId,
    );
    const name = `#${number} ${event.tool}`;
    if (end?.type === "tool-result") {
      // The recorded durationMs is the bar: its end is the result's atMs.
      expect(end.atMs - event.atMs).toBe(end.durationMs);
      return [{ name, startMs: event.atMs, endMs: end.atMs, measured: seconds(end.durationMs) }];
    }
    if (end?.type === "tool-error") {
      return [
        {
          name,
          startMs: event.atMs,
          endMs: end.atMs,
          measured: `${seconds(end.atMs - event.atMs)} · error`,
        },
      ];
    }
    return [{ name, startMs: event.atMs, endMs: nowMs, measured: "open" }];
  });
}

function percent(value: string | null | undefined): number {
  const match = /^(-?[\d.]+)%$/.exec(value ?? "");
  if (match === null) throw new Error(`not a percentage: ${String(value)}`);
  return Number(match[1]);
}

function segment(page: Page, name: string): Locator {
  return page.locator(`[data-region="timeline"] .seg[aria-label^="${name} · "]`);
}

// The bar's name, its inline left and width against the axis, and its box against its track.
async function expectBar(page: Page, bar: Bar, axisMs: number): Promise<void> {
  const element = segment(page, bar.name);
  await expect(element).toHaveCount(1);
  await expect(element).toHaveAttribute(
    "aria-label",
    `${bar.name} · ${bar.measured} (t ${bar.startMs}–${bar.endMs} ms)`,
  );
  const style = await element.evaluate((node) => {
    const el = node as HTMLElement;
    return { left: el.style.left, width: el.style.width };
  });
  const left = (bar.startMs / axisMs) * 100;
  const width = ((bar.endMs - bar.startMs) / axisMs) * 100;
  expect(percent(style.left)).toBeCloseTo(left, 3);
  expect(percent(style.width)).toBeCloseTo(width, 3);

  const box = await element.boundingBox();
  const track = await element.locator("xpath=..").boundingBox();
  expect(box).not.toBeNull();
  expect(track).not.toBeNull();
  if (box === null || track === null) return;
  expect(box.x - track.x).toBeCloseTo((left / 100) * track.width, 0);
  // A bar is as wide as its measured duration, with v19's 3 px floor (D-044).
  expect(box.width).toBeCloseTo(Math.max(3, (width / 100) * track.width), 0);
}

async function ticks(page: Page): Promise<readonly string[]> {
  return page
    .locator('[data-region="timeline"] [data-lane="events"] .tick')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("title") ?? ""));
}

const timeline = (page: Page): Locator => page.locator('[data-region="timeline"]');
const meta = (page: Page): Locator =>
  page.locator('[data-region="timeline"] [data-part="run-meta"]');
const lanesFigure = (page: Page): Locator => page.locator('[data-region="timeline"] .run__lanes');

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test.describe(`the run timeline (${reducedMotion} motion)`, () => {
    test.use({ viewport: { width: 1440, height: 900 } });
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
    });

    test("at rest: the idle meta, the empty sentence and the axis at zero", async ({ page }) => {
      await page.goto("/");
      await expect(meta(page)).toHaveText("no run yet");
      await expect(timeline(page).locator(".run__empty")).toBeVisible();
      await expect(timeline(page).locator(".seg")).toHaveCount(0);
      await expect(lanesFigure(page)).not.toHaveAttribute("data-open");
      await expect(timeline(page).locator(".run__axis div span")).toHaveText(["0 ms", "", ""]);
    });

    test("while a run plays: live, the open bars drawn to the last event", async ({ page }) => {
      await page.goto("/?state=running");
      // fit-run paused after index 7, its third tool-call at 2420 ms.
      await expect(meta(page)).toHaveText("running · 2.4 s");
      await expect(lanesFigure(page)).toHaveAttribute("data-open", "");
      const axisMs = 2420 * 1.12;
      await expect(timeline(page).locator(".run__axis div span")).toHaveText([
        "0 ms",
        seconds(axisMs / 2),
        seconds(axisMs),
      ]);
      const bars = toolBars(FIT.events, 8);
      expect(bars.map((bar) => bar.measured)).toEqual(["open", "open", "open"]);
      for (const bar of bars) {
        await expectBar(page, bar, axisMs);
        await expect(segment(page, bar.name)).toHaveAttribute("data-open", "");
      }
      const titles = await ticks(page);
      expect(titles).toEqual(
        ticked(FIT.events.slice(0, 8)).map((event) => `${event.atMs} ms · ${event.type}`),
      );
      await expect(timeline(page).locator(".tick").last()).toHaveAttribute("data-open", "");
      await expect(timeline(page).locator(".tick[data-open]")).toHaveCount(1);
    });

    test("after the run: final, every bar from its call's atMs for its durationMs", async ({
      page,
    }) => {
      await page.goto("/?state=answer");
      const finish = FIT.events.at(-1);
      expect(finish?.type).toBe("run-finish");
      const totalMs = finish?.type === "run-finish" ? finish.totalMs : 0;
      await expect(meta(page)).toHaveText(`4 calls · ${seconds(totalMs)}`);
      await expect(lanesFigure(page)).not.toHaveAttribute("data-open");
      await expect(timeline(page).locator("[data-open]")).toHaveCount(0);
      await expect(timeline(page).locator(".run__axis div span")).toHaveText([
        "0 ms",
        seconds(totalMs / 2),
        seconds(totalMs),
      ]);
      for (const bar of toolBars(FIT.events, FIT.events.length)) {
        await expectBar(page, bar, totalMs);
      }
      // The gate and context bars, from the recorded events.
      const at = (type: AgentEvent["type"]): number =>
        FIT.events.find((event) => event.type === type)?.atMs ?? -1;
      await expectBar(
        page,
        {
          name: "pass",
          startMs: at("run-start"),
          endMs: at("gate-result"),
          measured: seconds(at("gate-result") - at("run-start")),
        },
        totalMs,
      );
      await expectBar(
        page,
        {
          name: "context",
          startMs: at("gate-result"),
          endMs: at("context-ready"),
          measured: seconds(at("context-ready") - at("gate-result")),
        },
        totalMs,
      );
      expect(await ticks(page)).toEqual(
        ticked(FIT.events).map((event) => `${event.atMs} ms · ${event.type}`),
      );
    });

    test("mid-run pauses: each drawn bar is the recorded one at that moment", async ({ page }) => {
      for (const pause of [5, 9, 14, 15, 24]) {
        await page.goto(`/?state=running&pause=${pause}`);
        const played = FIT.events.slice(0, pause + 1);
        const nowMs = ticked(played).at(-1)?.atMs ?? 0;
        const done = played.at(-1)?.type === "run-finish";
        const axisMs = done ? Math.max(1000, nowMs) : Math.max(1500, nowMs * 1.12);
        await expect(meta(page)).toHaveText(
          done ? `4 calls · ${seconds(nowMs)}` : `running · ${seconds(nowMs)}`,
        );
        for (const bar of toolBars(FIT.events, pause + 1)) await expectBar(page, bar, axisMs);
        await expect(timeline(page).locator(".tick[data-open]")).toHaveCount(done ? 0 : 1);
      }
    });

    test("an MCP run: one bar, no gate or context row", async ({ page }) => {
      await page.goto("/?state=mcp");
      await expect(meta(page)).toHaveText("1 call · 46 ms");
      await expect(timeline(page).locator("[data-lane]")).toHaveCount(2);
      await expect(timeline(page).locator('[data-lane="tools-1"]')).toHaveCount(1);
      for (const bar of toolBars(MCP.events, MCP.events.length)) await expectBar(page, bar, 1000);
    });

    test("a tool error ends its bar at the error and marks it", async ({ page }) => {
      await page.goto("/?state=answer&fixture=tool-error-run");
      await expect(lanesFigure(page)).not.toHaveAttribute("data-open");
      const finish = TOOL_ERROR.events.at(-1);
      const totalMs = finish?.type === "run-finish" ? finish.totalMs : 0;
      const bars = toolBars(TOOL_ERROR.events, TOOL_ERROR.events.length);
      const errored = bars.filter((bar) => bar.measured.endsWith("error"));
      expect(errored).toHaveLength(1);
      for (const bar of bars) await expectBar(page, bar, Math.max(1000, totalMs));
      await expect(timeline(page).locator(".seg[data-error]")).toHaveCount(1);
      await expect(timeline(page).locator(".seg[data-error]")).toHaveAttribute(
        "aria-label",
        new RegExp(`^${errored[0]?.name ?? "none"} · `),
      );
    });
  });
}

test("reduced motion: the timeline runs no animation and no transition, and draws the same", async ({
  browser,
}) => {
  const draw = async (reducedMotion: "reduce" | "no-preference") => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion,
    });
    const page = await context.newPage();
    await page.goto("/?state=running&pause=15");
    await expect(meta(page)).toHaveText(/^running · /);
    const drawn = await timeline(page)
      .locator(".seg, .tick, .run__now")
      .evaluateAll((nodes) =>
        nodes.map((node) => {
          const el = node as HTMLElement;
          const box = el.getBoundingClientRect();
          return [el.getAttribute("aria-label") ?? el.title, el.style.cssText, box.x, box.width];
        }),
      );
    const motion = await timeline(page).evaluate((root) => ({
      animations: root.getAnimations({ subtree: true }).length,
      transitions: [...root.querySelectorAll(".seg")].map(
        (node) => getComputedStyle(node).transitionDuration,
      ),
    }));
    await context.close();
    return { drawn, motion };
  };
  const reduced = await draw("reduce");
  const full = await draw("no-preference");
  expect(reduced.drawn).toEqual(full.drawn);
  expect(reduced.motion.animations).toBe(0);
  expect(new Set(reduced.motion.transitions)).toEqual(new Set(["0s"]));
});

test("/e2e/states draws the timeline live, done, with a tool error, after a run-error and over MCP", async ({
  page,
}) => {
  await page.goto("/e2e/states");
  const sheet = (name: string): Locator =>
    page.locator(`[data-state="${name}"] [data-region="timeline"]`);
  await expect(sheet("live").locator('[data-part="run-meta"]')).toHaveText("running · 2.4 s");
  await expect(sheet("live").locator(".run__lanes")).toHaveAttribute("data-open", "");
  await expect(sheet("done").locator('[data-part="run-meta"]')).toHaveText("4 calls · 6.1 s");
  await expect(sheet("done").locator("[data-open]")).toHaveCount(0);
  await expect(sheet("tool error").locator(".seg[data-error]")).toHaveCount(1);
  await expect(sheet("error").locator(".seg")).toHaveCount(0);
  await expect(sheet("mcp").locator('[data-part="run-meta"]')).toHaveText("1 call · 46 ms");
});

// #157 (D-044 item 1): the answer channel's events are ticked on the events row, one tick each, at
// their recorded atMs, alongside the run's own; a new run's ticks never include an earlier run's.
test("the events row ticks the answer channel's text-delta and block events", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?state=answer");
  const answer = FIT.events.filter(
    (event) => event.type === "text-delta" || event.type === "block",
  );
  expect(answer.length).toBeGreaterThan(0);
  await expect(meta(page)).toHaveText(/ calls · /);
  const titles = await ticks(page);
  expect(titles).toHaveLength(FIT.events.length);
  for (const event of answer) expect(titles).toContain(`${event.atMs} ms · ${event.type}`);
  await expect(timeline(page).locator('[data-lane="events"] .tick[title$="· block"]')).toHaveCount(
    FIT.events.filter((event) => event.type === "block").length,
  );

  // Mid-run the row holds the answer events played so far and no others.
  await page.goto("/?state=running&pause=14");
  await expect(meta(page)).toHaveText(/^running · /);
  expect(await ticks(page)).toEqual(
    FIT.events.slice(0, 15).map((event) => `${event.atMs} ms · ${event.type}`),
  );
});

// #177 (D-061, spec 07 section 5): the lanes scroll inside their card when the run has more rows
// than fit, which the running, answer and trace boards do at 820 and 390 (down; never sideways, as
// `overflow-x` is hidden). There they are a tab stop after the ask box and before the tool cards,
// with the page's focus ring, and the arrow keys scroll them; where they fit, as at 1440, they take
// no focus. Chromium makes a scroller with nothing focusable inside reachable by Tab on its own, so
// the checks that fail without the fix are the `tabindex` the page sets (what other browsers and
// axe go by) and axe's `scrollable-region-focusable` over the region.

const ask = '[data-region="ask"]';
const firstTool = '[data-region="tools"] [data-tool]';

// Tabs from the ask box until focus leaves it.
async function tabPastAsk(page: Page): Promise<void> {
  await page.locator(`${ask} input`).focus();
  for (let i = 0; i < 30; i += 1) {
    await page.keyboard.press("Tab");
    const inAsk = await page.evaluate(
      (selector) => document.activeElement?.closest(selector) !== null,
      ask,
    );
    if (!inAsk) return;
  }
  throw new Error("Tab never left the ask box");
}

// Chromium animates a keyboard scroll, and a key pressed before that animation has ended is folded
// into it rather than scrolling on its own: an `ArrowUp` pressed in the frames after `End` reached
// the bottom, but before its scroll ended, left the lanes at the bottom (#231). A bare scrolling
// element with no page code loses the key the same way, so the page is not at fault, and a person's
// next key comes after the scroll they watched. The test waits as they do: when a key has moved the
// lanes, it waits for that scroll's `scrollend` before the next key, never for a time.
//
// It counts `scrollend` events and reads nothing else from the events. Linux Chromium, as on the CI
// runner, broke a wait built on a flag that `scroll` set and `scrollend` cleared, both ways: script
// can read the new `scrollTop` before that frame's `scroll` event fires, so the flag still read
// "ended" while the scroll ran; and `scrollend` can come before the scroll's last `scroll` event, so
// the flag was set again with no `scrollend` to clear it (#231's follow-up, after #241).
type ScrollEnds = { lanesScrollEnds: number };

async function countScrollEnds(lanes: Locator): Promise<void> {
  await lanes.evaluate((el) => {
    const count = window as unknown as ScrollEnds;
    count.lanesScrollEnds = 0;
    el.addEventListener("scrollend", () => {
      count.lanesScrollEnds += 1;
    });
  });
}

// Presses `key` on the focused lanes and waits for `reached`, the key's assertion on where the lanes
// are. If the key moved them, it then waits for one more `scrollend` than before the key; a key that
// could not move them (`End` with the lanes already at the bottom) starts no scroll of theirs and is
// not waited for.
async function pressAndSettle(
  page: Page,
  lanes: Locator,
  key: string,
  reached: () => Promise<void>,
): Promise<void> {
  const before = await lanes.evaluate((el) => ({
    top: el.scrollTop,
    ends: (window as unknown as ScrollEnds).lanesScrollEnds,
  }));
  await page.keyboard.press(key);
  await reached();
  if ((await lanes.evaluate((el) => el.scrollTop)) === before.top) return;
  await expect
    .poll(
      () => page.evaluate(() => (window as unknown as ScrollEnds).lanesScrollEnds),
      `the scroll ${key} started has ended`,
    )
    .toBeGreaterThan(before.ends);
}

function hexToRgb(hex: string): string {
  const value = hex.trim().replace("#", "");
  const [r, g, b] = [0, 2, 4].map((at) => Number.parseInt(value.slice(at, at + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}

for (const viewport of [
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
]) {
  for (const state of ["running", "answer", "trace"] as const) {
    test(`at ${viewport.width}, ${state}: Tab reaches the scrolling lanes, ringed, and the arrows scroll them`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(`/?state=${state}`);
      const lanes = lanesFigure(page);
      await expect(lanes).toHaveAttribute("tabindex", "0");
      expect(
        await lanes.evaluate((el) => el.scrollHeight - el.clientHeight),
        "the lanes scroll down here",
      ).toBeGreaterThan(1);

      await tabPastAsk(page);
      await expect(lanes).toBeFocused();
      const ring = await lanes.evaluate((el) => {
        const style = getComputedStyle(el);
        return {
          visible: el.matches(":focus-visible"),
          style: style.outlineStyle,
          width: style.outlineWidth,
          offset: style.outlineOffset,
          color: style.outlineColor,
          token: getComputedStyle(document.documentElement).getPropertyValue("--color-focus-ring"),
        };
      });
      expect(ring).toMatchObject({ visible: true, style: "solid", width: "2px", offset: "2px" });
      expect(ring.color).toBe(hexToRgb(ring.token));

      expect(await lanes.evaluate((el) => el.scrollTop)).toBe(0);
      await countScrollEnds(lanes);
      const fromBottom = (): Promise<number> =>
        lanes.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);
      await pressAndSettle(page, lanes, "ArrowDown", async () => {
        await expect.poll(() => lanes.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      });
      await pressAndSettle(page, lanes, "End", async () => {
        await expect.poll(fromBottom).toBeLessThanOrEqual(1);
      });
      await pressAndSettle(page, lanes, "ArrowUp", async () => {
        await expect.poll(fromBottom).toBeGreaterThan(1);
      });
      await pressAndSettle(page, lanes, "Home", async () => {
        await expect.poll(() => lanes.evaluate((el) => el.scrollTop)).toBe(0);
      });

      // The next stop is the first tool card: the lanes sit between the ask box and the tools.
      await page.keyboard.press("Tab");
      await expect(page.locator(firstTool).first()).toBeFocused();

      const axe = await new AxeBuilder({ page })
        .include('[data-region="timeline"]')
        .withRules(["scrollable-region-focusable"])
        .analyze();
      expect(axe.violations).toEqual([]);
    });
  }
}

test("at 1440 the lanes fit and take no focus: Tab goes from the ask box to the tool cards", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?state=answer");
  await expect(meta(page)).toHaveText(/ calls · /);
  const lanes = lanesFigure(page);
  expect(await lanes.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await expect(lanes).not.toHaveAttribute("tabindex");
  await tabPastAsk(page);
  await expect(page.locator(firstTool).first()).toBeFocused();
});

test("the lanes' tab stop follows a resize: on at 820, off again at 1440", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?state=answer");
  const lanes = lanesFigure(page);
  await expect(meta(page)).toHaveText(/ calls · /);
  await expect(lanes).not.toHaveAttribute("tabindex");
  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(lanes).toHaveAttribute("tabindex", "0");
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(lanes).not.toHaveAttribute("tabindex");
});

test("the lanes' tab stop follows the run: none at rest, one once the rows outgrow the card", async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto("/");
  const lanes = lanesFigure(page);
  await expect(meta(page)).toHaveText("no run yet");
  await expect(lanes).not.toHaveAttribute("tabindex");
  // A suggestion chip plays fit-run, whose tool lanes outgrow the 250 px card at 820.
  await page.locator(`${ask} [data-chip-id]`).first().click();
  await expect(page.locator('main[data-region="board"]')).toHaveAttribute("data-run", "finished", {
    timeout: 30_000,
  });
  await expect(lanes).toHaveAttribute("tabindex", "0");
});

test("the server's lanes are no tab stop: without JavaScript nothing scrolls and nothing is focusable", async ({
  request,
}) => {
  const html = await (await request.get("/")).text();
  const figure = /<figure[^>]*class="run__lanes"[^>]*>/.exec(html)?.[0];
  expect(figure).toBeDefined();
  expect(figure).not.toContain("tabindex");
});

// Review of batch b-13, finding 3 (D-061 item 2, spec 02 section 8): with no run the lanes hold
// the empty sentence and never scroll, at any viewport, so they carry no tab stop. Short desktop
// screens tighten the rows to 16 px, where four tracks of them were taller than the box.
for (const viewport of [
  { width: 1280, height: 640 },
  { width: 1366, height: 650 },
  { width: 1024, height: 640 },
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
]) {
  test(`at ${viewport.width}×${viewport.height}, before a run, the lanes neither overflow nor take focus`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(meta(page)).toHaveText("no run yet");
    // After the timeline island has hydrated and measured its box.
    await page.waitForFunction(() => {
      const figure = document.querySelector('[data-region="timeline"] .run__lanes');
      return figure !== null && Object.keys(figure).some((key) => key.startsWith("__reactProps"));
    });
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))));
    const lanes = lanesFigure(page);
    await expect(lanes).not.toHaveAttribute("tabindex");
    expect(await lanes.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
  });
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  for (const viewport of [
    { width: 1280, height: 640 },
    { width: 1366, height: 650 },
  ]) {
    test(`at ${viewport.width}×${viewport.height} the empty lanes do not overflow`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto("/");
      const lanes = lanesFigure(page);
      await expect(lanes).not.toHaveAttribute("tabindex");
      expect(await lanes.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(
        0,
      );
    });
  }
});

// Review of batch b-13, finding 4 (D-061 item 1): lanes that stop scrolling while they hold focus
// keep their tab stop, so focus never drops to the body; they give it up when focus leaves.
test("the focused lanes keep focus when a resize stops them scrolling, and lose the stop on blur", async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto("/?state=answer");
  const lanes = lanesFigure(page);
  await expect(lanes).toHaveAttribute("tabindex", "0");
  await tabPastAsk(page);
  await expect(lanes).toBeFocused();

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect
    .poll(() => lanes.evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBeLessThanOrEqual(1);
  // Give the observer a frame to measure, then focus is still on the lanes.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))));
  await expect(lanes).toBeFocused();
  await expect(lanes).toHaveAttribute("tabindex", "0");

  // Tab away: the stop goes, and Shift+Tab back from the first tool card skips the lanes.
  await page.keyboard.press("Tab");
  await expect(page.locator(firstTool).first()).toBeFocused();
  await expect(lanes).not.toHaveAttribute("tabindex");
  await page.keyboard.press("Shift+Tab");
  await expect(lanes).not.toBeFocused();
  expect(
    await page.evaluate((selector) => document.activeElement?.closest(selector) !== null, ask),
  ).toBe(true);
});
