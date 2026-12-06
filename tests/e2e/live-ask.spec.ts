import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import type { Route } from "@playwright/test";
import { expect, type Page, test } from "./helpers/boot-seen";
import config from "../../agent.config";
import { type AgentEvent, TraceSchema } from "@/lib/schema";

// Y-2 (spec 03 section 3.2): the ask box with live mode on. The committed config keeps
// `features.livePrompts` false until Y-4, so these tests turn it on the way only a build made with
// `NEXT_PUBLIC_E2E=1` allows, `/?live=on` (spec 03 section 9.2, rule 19). `/api/agent` is answered by
// the test with what the route sends (spec 04 section 2): the live stream is `fit-run`'s events as
// the server would emit them for the question typed, and each refusal is the route's status, body
// and header. One test reaches the build's own route unintercepted, which answers 503 live-off
// because `LIVE_AGENT` is not on here.
//
// `/api/agent` is registered with BotID (`src/instrumentation-client.ts`), whose client wraps `fetch`
// in a production build and loads its challenge script from the site's own origin before the
// request. Only Vercel's edge serves that script, so the tests serve the same stand-in as
// `tests/e2e/contact.spec.ts` (botid 1.5.14's `window.V_C.push`), and the request then carries the
// `x-is-human` header. Without it the wrapped fetch rejects and the box says the endpoint could not
// be reached, which is what a visitor whose browser blocks the script sees.

const fit = TraceSchema.parse(
  JSON.parse(readFileSync(new URL("../fixtures/fit-run.json", import.meta.url), "utf8")),
);
const live = config.ui.ask.live;
const ask = '[data-region="ask"]';
const board = 'main[data-region="board"]';
const badge = '[data-part="replay-badge"]';
const hint = `${ask} .ask__hint`;
const pane = '[data-region="drawer"] #panel-trace';
const QUESTION = "What kind of systems has he architected?";

// The events the server would stream for `prompt`: a live run-start with no query (spec 04 section
// 2), then the recorded run's events unchanged.
function liveEvents(prompt: string): AgentEvent[] {
  return fit.events.map((event) =>
    event.type === "run-start"
      ? { ...event, runId: "live-run", mode: "live", queryId: null, prompt }
      : event,
  );
}

const ndjson = (lines: readonly unknown[]): string =>
  lines.map((line) => `${typeof line === "string" ? line : JSON.stringify(line)}\n`).join("");

function streamed(route: Route, body: string): Promise<void> {
  return route.fulfill({
    status: 200,
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
    body,
  });
}

function refusal(
  route: Route,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<void> {
  return route.fulfill({
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
    body: JSON.stringify(body),
  });
}

async function hydrated(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const input = document.querySelector('[data-region="ask"] input');
    return input !== null && Object.keys(input).some((key) => key.startsWith("__reactProps"));
  });
}

const STUB_CHALLENGE = { b: 1, v: "e2e", e: "", d: 0 };

async function stubBotIdChallenge(page: Page): Promise<void> {
  await page.route(/\/a-4-a\/c\.js(\?|$)/, (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/javascript",
      body: `window.V_C.push(${JSON.stringify(STUB_CHALLENGE)});`,
    }),
  );
}

async function openLive(page: Page): Promise<void> {
  await stubBotIdChallenge(page);
  await page.goto("/?live=on");
  await hydrated(page);
}

async function askQuestion(page: Page, text: string): Promise<void> {
  const input = page.locator(`${ask} input`);
  await input.fill(text);
  await input.press("Enter");
}

async function traceJson(page: Page): Promise<unknown[]> {
  const text = (await page.locator(`${pane} pre.json`).textContent()) ?? "";
  return text.split("\n").map((line): unknown => JSON.parse(line));
}

// The fields a replay and a live run of the same events cannot share: who started it and how.
function runFields(value: unknown): unknown {
  if (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    value.type === "run-start"
  ) {
    const {
      runId: _runId,
      mode: _mode,
      queryId: _queryId,
      prompt: _prompt,
      ...rest
    } = value as Record<string, unknown>;
    return rest;
  }
  return value;
}

test.describe("live mode on, at 1440", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("a free question plays live on the board with a replay's events, and no REPLAY", async ({
    page,
  }) => {
    // Two paced runs of `fit-run`, the live one and its replay.
    test.setTimeout(90_000);
    const bodies: unknown[] = [];
    const human: (string | null)[] = [];
    await page.route("**/api/agent", async (route) => {
      bodies.push(route.request().postDataJSON());
      human.push(route.request().headers()["x-is-human"] ?? null);
      await streamed(route, ndjson(liveEvents(QUESTION)));
    });
    await openLive(page);
    await askQuestion(page, `  ${QUESTION} `);
    await expect(page.locator(board)).toHaveAttribute("data-run", "finished", { timeout: 30_000 });
    // The body is { prompt }, trimmed (spec 04 section 2 step 3).
    expect(bodies).toEqual([{ prompt: QUESTION }]);
    // The build registered the route with BotID: the wrapped fetch attached the challenge.
    expect(human.map((value) => JSON.parse(value ?? "null"))).toEqual([STUB_CHALLENGE]);
    // The badge is LIVE, never REPLAY (spec 03 section 2, rule 4), and the box is cleared.
    await expect(page.locator(badge)).toHaveText("LIVE");
    await expect(page.locator(badge)).not.toContainText(config.ui.top.badge);
    await expect(page.locator(`${ask} input`)).toHaveValue("");
    await expect(page.locator(hint)).toHaveCount(0);
    // The Trace tab holds exactly the streamed events.
    await page.locator("#tab-trace").click();
    const liveTrace = await traceJson(page);
    expect(liveTrace).toEqual(JSON.parse(JSON.stringify(liveEvents(QUESTION))));

    // The same run replayed from its chip shows the same events (Y-2's "done when").
    await page.locator(`${ask} [data-chip-id="fit"]`).click();
    // The board left the live run's end before it can reach the replay's.
    await expect(page.locator(board)).toHaveAttribute("data-run", "running");
    await expect(page.locator(board)).toHaveAttribute("data-run", "finished", { timeout: 30_000 });
    await expect(page.locator(badge)).toContainText(config.ui.top.badge);
    await page.locator("#tab-trace").click();
    const replayTrace = await traceJson(page);
    expect(replayTrace.map(runFields)).toEqual(liveTrace.map(runFields));
  });

  test("the badge reads LIVE while the live run plays, at every width", async ({ page }) => {
    await page.route("**/api/agent", (route) => streamed(route, ndjson(liveEvents(QUESTION))));
    for (const viewport of [
      { width: 1440, height: 900 },
      { width: 820, height: 1180 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await openLive(page);
      await askQuestion(page, QUESTION);
      await expect(page.locator(board)).toHaveAttribute("data-run", "running");
      await expect(page.locator(badge)).toBeVisible();
      await expect(page.locator(badge)).toHaveText("LIVE");
    }
  });

  const refusals: {
    name: string;
    answer: (route: Route) => Promise<void>;
    says: string;
  }[] = [
    {
      name: "503 live-off",
      answer: (route) =>
        refusal(route, 503, { error: "live-off", message: "Live mode is off: no model key." }),
      says: config.ui.ask.liveOff,
    },
    {
      name: "200 resting",
      answer: (route) =>
        refusal(route, 200, { error: "resting", message: "Live mode is resting until tomorrow." }),
      says: live.resting,
    },
    {
      name: "429 rate-limited with Retry-After",
      answer: (route) =>
        refusal(
          route,
          429,
          { error: "rate-limited", message: "Too many live questions from here." },
          { "Retry-After": "241" },
        ),
      says: live.rateLimited.replace("{minutes}", "5"),
    },
    {
      name: "429 rate-limited without Retry-After",
      answer: (route) =>
        refusal(route, 429, { error: "rate-limited", message: "Too many live questions." }),
      says: live.rateLimitedLater,
    },
    {
      name: "400 bad-request",
      answer: (route) =>
        refusal(route, 400, {
          error: "bad-request",
          field: "prompt",
          message: "The body must be { prompt }.",
        }),
      says: `${live.refused} (HTTP 400, prompt).`,
    },
    {
      name: "a 502 the page cannot read",
      answer: (route) =>
        route.fulfill({ status: 502, contentType: "text/html", body: "<h1>Bad gateway</h1>" }),
      says: `${live.unreadable} (HTTP 502).`,
    },
    {
      name: "a network failure",
      answer: (route) => route.abort("failed"),
      says: live.unreachable,
    },
  ];

  for (const { name, answer, says } of refusals) {
    test(`${name}: the box says so, keeps the text, and the chips still play`, async ({ page }) => {
      await page.route("**/api/agent", answer);
      await openLive(page);
      const input = page.locator(`${ask} input`);
      await askQuestion(page, QUESTION);
      await expect(page.locator(hint)).toHaveText(says);
      expect(await page.locator(hint).getAttribute("id")).toBe(
        await input.getAttribute("aria-describedby"),
      );
      await expect(input).toHaveValue(QUESTION);
      // A refusal starts nothing on the board.
      await expect(page.locator(board)).toHaveAttribute("data-run", "idle");
      // The live region says it once.
      await expect(page.locator('[data-part="live-region"] p')).toHaveText([says]);
      // A chip still plays its recorded run.
      await page.locator(`${ask} [data-chip-id="fit"]`).click();
      await expect(page.locator(board)).toHaveAttribute("data-run", "finished", {
        timeout: 30_000,
      });
      await expect(page.locator(badge)).toContainText(config.ui.top.badge);
      // The notice goes when the box changes.
      await input.press("!");
      await expect(page.locator(hint)).toHaveCount(0);
    });
  }

  test("the build's own route, with LIVE_AGENT off, answers live-off and the box says so", async ({
    page,
  }) => {
    const statuses: number[] = [];
    page.on("response", (response) => {
      if (new URL(response.url()).pathname === "/api/agent") statuses.push(response.status());
    });
    await openLive(page);
    await askQuestion(page, QUESTION);
    await expect(page.locator(hint)).toHaveText(config.ui.ask.liveOff);
    expect(statuses).toEqual([503]);
  });

  test("a second question while one is in flight makes no request and says so", async ({
    page,
  }) => {
    let calls = 0;
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/api/agent", async (route) => {
      calls += 1;
      await held;
      await streamed(route, ndjson(liveEvents(QUESTION)));
    });
    await openLive(page);
    await askQuestion(page, QUESTION);
    await expect.poll(() => calls).toBe(1);
    await askQuestion(page, "And what else?");
    await expect(page.locator(hint)).toHaveText(live.busy);
    // The box keeps the second question; nothing else was sent.
    await expect(page.locator(`${ask} input`)).toHaveValue("And what else?");
    release();
    await expect(page.locator(board)).toHaveAttribute("data-run", "finished", { timeout: 30_000 });
    expect(calls).toBe(1);
    // The question in flight has ended, so `busy` is no longer true and goes.
    await expect(page.locator(hint)).toHaveCount(0);
    // The next question is sent.
    await page.locator(`${ask} input`).press("Enter");
    await expect.poll(() => calls).toBe(2);
  });

  test("lines of the stream that are not events are counted under the box, not shown", async ({
    page,
  }) => {
    const events = liveEvents(QUESTION);
    const lines: unknown[] = [...events];
    lines.splice(3, 0, "not an event", '{"type":"nonsense"}');
    await page.route("**/api/agent", (route) => streamed(route, ndjson(lines)));
    await openLive(page);
    await askQuestion(page, QUESTION);
    await expect(page.locator(board)).toHaveAttribute("data-run", "finished", { timeout: 30_000 });
    await expect(page.locator(hint)).toHaveText(live.dropped.replace("{count}", "2"));
    await page.locator("#tab-trace").click();
    expect(await traceJson(page)).toEqual(JSON.parse(JSON.stringify(events)));
    // A newer run takes it away.
    await page.locator(`${ask} [data-chip-id="fit"]`).click();
    await expect(page.locator(hint)).toHaveCount(0);
  });

  test("a chip clicked while the server has not answered aborts the request", async ({ page }) => {
    let aborted = false;
    await page.route("**/api/agent", async (route) => {
      // Never answered: the request waits until the page aborts it.
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      await route.fulfill({ status: 503, body: "{}" }).catch(() => {
        aborted = true;
      });
    });
    page.on("requestfailed", (request) => {
      if (new URL(request.url()).pathname === "/api/agent") aborted = true;
    });
    await openLive(page);
    await askQuestion(page, QUESTION);
    await page.locator(`${ask} [data-chip-id="fit"]`).click();
    await expect.poll(() => aborted, { timeout: 10_000 }).toBe(true);
    await expect(page.locator(board)).toHaveAttribute("data-run", "finished", { timeout: 30_000 });
    await expect(page.locator(hint)).toHaveCount(0);
  });

  // Finding 1 of the review of batch b-25: a recorded run that stops a live run is a cancel, so the
  // live run's dropped lines say nothing under the run that replaced it. The contact chip plays its
  // run in hand, so its run-start lands before the stopped live run settles.
  test("a recorded run started while the live run plays leaves no dropped-lines note", async ({
    page,
  }) => {
    const lines: unknown[] = ["not an event", ...liveEvents(QUESTION)];
    await page.route("**/api/agent", (route) => streamed(route, ndjson(lines)));
    await openLive(page);
    await askQuestion(page, QUESTION);
    await expect(page.locator(badge)).toHaveText("LIVE");
    await page.locator(`${ask} [data-chip-id="contact"]`).click();
    await expect(page.locator(board)).toHaveAttribute("data-run", "awaiting-approval", {
      timeout: 30_000,
    });
    await expect(page.locator(hint)).toHaveCount(0);
  });

  // Finding 2 of the review of batch b-25 (D-077 item 3): `/replay` and the brand abort a live
  // question still waiting for the server, so its run never plays over the boot.
  for (const [name, replay] of [
    [
      "/replay",
      async (page: Page) => {
        await askQuestion(page, "/replay");
      },
    ],
    [
      "the brand",
      async (page: Page) => {
        await page.locator('[data-region="top-bar"] .brand').click();
      },
    ],
  ] as const) {
    test(`${name} while a question waits for the server aborts it, and nothing live plays`, async ({
      page,
    }) => {
      let aborted = false;
      let calls = 0;
      let release: () => void = () => {};
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route("**/api/agent", async (route) => {
        calls += 1;
        await held;
        await streamed(route, ndjson(liveEvents(QUESTION))).catch(() => {
          aborted = true;
        });
      });
      page.on("requestfailed", (request) => {
        if (new URL(request.url()).pathname === "/api/agent") aborted = true;
      });
      await openLive(page);
      await askQuestion(page, QUESTION);
      // The request has reached the server, which has not answered (BotID's wrapped fetch loads
      // its challenge first, so the request is sent a moment after the Enter).
      await expect.poll(() => calls).toBe(1);
      await replay(page);
      await expect(page.locator('[data-region="boot"]')).toHaveAttribute("data-phase", "play");
      await expect.poll(() => aborted, { timeout: 10_000 }).toBe(true);
      release();
      await expect(page.locator('[data-region="boot"]')).toBeHidden({ timeout: 10_000 });
      await page.waitForTimeout(500);
      await expect(page.locator(board)).toHaveAttribute("data-run", "idle");
      await expect(page.locator(hint)).toHaveCount(0);
    });
  }

  // Finding 3 of the review of batch b-25: a refusal belongs to the question it answered, so it is
  // shown only while the box still holds that question.
  test("a refusal that arrives once the box holds another question is not shown", async ({
    page,
  }) => {
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let calls = 0;
    await page.route("**/api/agent", async (route) => {
      calls += 1;
      await held;
      await refusal(
        route,
        429,
        { error: "rate-limited", message: "Too many." },
        { "Retry-After": "241" },
      );
    });
    await openLive(page);
    await askQuestion(page, QUESTION);
    await expect.poll(() => calls).toBe(1);
    await askQuestion(page, "And what else?");
    await expect(page.locator(hint)).toHaveText(live.busy);
    release();
    // The first question has ended: its refusal is not the second's, and busy is no longer true.
    await expect(page.locator(hint)).toHaveCount(0);
    await page.waitForTimeout(300);
    await expect(page.locator(hint)).toHaveCount(0);
    await expect(page.locator(`${ask} input`)).toHaveValue("And what else?");
    expect(calls).toBe(1);
  });

  test("axe finds nothing serious in the ask region with a notice", async ({ page }) => {
    await page.route("**/api/agent", (route) =>
      refusal(
        route,
        429,
        { error: "rate-limited", message: "Too many." },
        { "Retry-After": "600" },
      ),
    );
    await openLive(page);
    await askQuestion(page, QUESTION);
    await expect(page.locator(hint)).toBeVisible();
    const result = await new AxeBuilder({ page }).include(ask).analyze();
    expect(
      result.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
    ).toEqual([]);
  });
});

test.describe("live mode as committed, at 1440", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("without ?live=on a question posts nothing, even in this build", async ({ page }) => {
    let calls = 0;
    await page.route("**/api/agent", async (route) => {
      calls += 1;
      await route.abort();
    });
    await page.goto("/");
    await hydrated(page);
    await askQuestion(page, QUESTION);
    await expect(page.locator(hint)).toHaveText(config.ui.ask.liveOff);
    await page.waitForTimeout(300);
    expect(calls).toBe(0);
  });
});
