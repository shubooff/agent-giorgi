import { readFileSync } from "node:fs";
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
