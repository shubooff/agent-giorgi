import { expect, test } from "./helpers/boot-seen";

// Spec 03 section 9.2 (D-032): each of the eight named states opens from its URL, at the three
// board widths, and reaches its preset: the board's `data-run`, the top bar's run state (`data-s`
// and its words), the REPLAY badge (U-4), and the `data-s` of the gate, the four loop steps, the
// seven context cards and the six tool cards, with the step counter (U-5). The drawer's
// `data-drawer` and selected tab are U-7's islands and add their assertions here. `pnpm test:e2e`
// builds with NEXT_PUBLIC_E2E=1, so the route exists.

type Steps = readonly [plan: string, call: string, read: string, answer: string];

type Preset = {
  readonly run: string;
  readonly label: readonly [s: string, text: string];
  readonly badge: string;
  readonly gate: readonly [s: string, verdict: string];
  readonly steps: Steps;
  readonly round: string;
  // Every context card's status, then the exceptions by card.
  readonly context: string;
  readonly contextExcept?: Readonly<Record<string, string>>;
  // Every tool card's status but get_lab's, which is `later` always (D-029), then the exceptions.
  readonly tools: string;
  readonly toolsExcept?: Readonly<Record<string, string>>;
};

const AT_REST: Preset = {
  run: "idle",
  label: ["idle", "ready"],
  badge: "REPLAY",
  gate: ["idle", "armed"],
  steps: ["idle", "idle", "idle", "idle"],
  round: "idle",
  context: "idle",
  tools: "idle",
};

// fit-run after run-finish: three tools called and answered, the rest never used.
const FIT_DONE = {
  run: "finished",
  label: ["done", "answered"],
  badge: "REPLAY · fixture fit-run",
  gate: ["pass", "pass · 4 checks"],
  steps: ["done", "done", "done", "done"],
  round: "3 steps",
  context: "done",
  tools: "quiet",
  toolsExcept: { get_skills: "done", get_projects: "done", get_roles: "done" },
} as const satisfies Preset;

const PRESETS: Readonly<Record<string, Preset>> = {
  boot: AT_REST,
  idle: AT_REST,
  welcome: AT_REST,
  // fit-run paused on step 1's third tool-call (spec 03 section 9.2).
  running: {
    run: "running",
    label: ["busy", "working"],
    badge: "REPLAY · fixture fit-run",
    gate: ["pass", "pass · 4 checks"],
    steps: ["done", "active", "idle", "idle"],
    round: "step 1",
    context: "done",
    contextExcept: { limits: "active" },
    tools: "quiet",
    toolsExcept: { get_skills: "active", get_projects: "active", get_roles: "active" },
  },
  answer: FIT_DONE,
  trace: FIT_DONE,
  // An MCP run has no gate, no context and no model: only Call is used (spec 07 section 3.5).
  mcp: {
    run: "finished",
    label: ["done", "returned"],
    badge: "REPLAY · fixture mcp-run",
    gate: ["quiet", "not used · mcp"],
    steps: ["idle", "done", "idle", "idle"],
    round: "mcp call",
    context: "quiet",
    tools: "quiet",
    toolsExcept: { get_skills: "done" },
  },
  colophon: AT_REST,
};

// The drawer each state opens with (spec 03 section 9.2): `data-drawer` and the selected tab.
const DRAWER: Readonly<Record<string, readonly [drawer: string, tab: string]>> = {
  boot: ["closed", "Answer"],
  idle: ["closed", "Answer"],
  welcome: ["open", "Answer"],
  running: ["closed", "Answer"],
  answer: ["open", "Answer"],
  trace: ["open", "Trace"],
  mcp: ["open", "MCP"],
  colophon: ["open", "Colophon"],
};

const LOOP = ["plan", "call", "read", "answer"] as const;
const CONTEXT = ["who", "profile", "question", "rules", "tools", "format", "limits"] as const;
const TOOLS = ["get_about", "get_skills", "get_projects", "get_roles", "get_lab", "draft_contact"];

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

      const gate = page.locator('[data-region="gate"]');
      await expect(gate).toHaveAttribute("data-s", preset.gate[0]);
      await expect(gate.locator('[data-part="gate-verdict"]')).toHaveText(preset.gate[1]);
      const checks = gate.locator("[data-check]");
      await expect(checks).toHaveCount(4);
      for (const check of await checks.all()) {
        if (preset.gate[0] === "pass") await expect(check).toHaveAttribute("data-pass", "true");
        else await expect(check).not.toHaveAttribute("data-pass");
      }

      const agent = page.locator('[data-region="agent"]');
      await expect(agent.locator('[data-part="round"]')).toHaveText(preset.round);
      for (const [index, step] of LOOP.entries()) {
        await expect(agent.locator(`[data-step="${step}"]`)).toHaveAttribute(
          "data-s",
          preset.steps[index] ?? "",
        );
      }

      for (const card of CONTEXT) {
        await expect(page.locator(`[data-context="${card}"]`)).toHaveAttribute(
          "data-s",
          preset.contextExcept?.[card] ?? preset.context,
        );
      }
      for (const tool of TOOLS) {
        const expected =
          tool === "get_lab" ? "later" : (preset.toolsExcept?.[tool] ?? preset.tools);
        await expect(page.locator(`.tool[data-tool="${tool}"]`)).toHaveAttribute(
          "data-s",
          expected,
        );
      }

      const [drawer, tab] = DRAWER[state] ?? ["", ""];
      await expect(page.locator('[data-region="drawer"]')).toHaveAttribute("data-drawer", drawer);
      await expect(page.getByRole("tab", { selected: true })).toHaveText(new RegExp(`^${tab}`));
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

for (const [search, message] of [
  ["?state=nope", "state 'nope' is not one of"],
  ["?state=answer&fixture=no-such-run", "trace 'no-such-run' could not be loaded"],
  ["?state=answer&pause=99", "pause 99 is out of range"],
  ["?state=answer&pause=soon", "pause 'soon' is neither a number nor 'last'"],
] as const) {
  test(`${search} renders idle with the loader's run-error, never another state`, async ({
    page,
  }) => {
    await page.goto(`/${search}`);
    // The reducer takes the loader's run-error while idle (spec 02 section 6), so the board says
    // error and no fixture's run is on it. The think line carries the event's message (spec 07
    // section 4.1, D-043); the drawer's status line is U-7's island.
    await expect(page.locator('main[data-region="board"]')).toHaveAttribute("data-run", "error");
    await expect(page.locator('[data-part="run-state"]')).toHaveAttribute("data-s", "error");
    await expect(page.locator('[data-part="think"]')).toContainText(message);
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

test("the agent card's meter and the cards' lines take the run's recorded values", async ({
  page,
}) => {
  await page.goto("/?state=answer");
  await expect(page.locator('[data-part="meter"]')).toHaveText("4 calls · 6.1 s");
  await expect(page.locator('[data-part="think"]')).toHaveText("");
  const line = (card: string) => page.locator(`[data-context="${card}"] [data-part="card-line"]`);
  await expect(line("profile")).toHaveText("cache hit · 7,130 tokens");
  await expect(line("question")).toHaveText("33 / 300 chars · no history");
  await expect(line("tools")).toHaveText("5 tools · JSON schemas");
  await expect(line("limits")).toHaveText("step 3 / 4 · 1,200 tokens out");
});

test("a refused gate shows the failing check, its verdict and the error icon", async ({ page }) => {
  await page.goto("/?state=answer&fixture=gate-on-topic-run");
  const gate = page.locator('[data-region="gate"]');
  await expect(gate).toHaveAttribute("data-s", "refuse");
  await expect(gate.locator('[data-check="on-topic"]')).toHaveAttribute("data-pass", "false");
  await expect(gate.locator('[data-check="length"]')).toHaveAttribute("data-pass", "true");
  await expect(gate.locator('[data-part="gate-verdict"]')).toHaveText("refused · on-topic");
  await expect(gate.locator('[data-part="gate-verdict"] svg')).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  // No context was assembled and no tool was called.
  await expect(page.locator('[data-context="who"]')).toHaveAttribute("data-s", "idle");
  await expect(page.locator('.tool[data-tool="get_skills"]')).toHaveAttribute("data-s", "quiet");
});

test("a tool error replaces the caption with its message and keeps the caption in the name", async ({
  page,
}) => {
  await page.goto("/?state=answer&fixture=tool-error-run");
  const card = page.locator('.tool[data-tool="get_projects"]');
  await expect(card).toHaveAttribute("data-s", "error");
  await expect(card.locator(".tool__note")).toBeVisible();
  await expect(card.locator(".tool__note")).toContainText("did not answer");
  await expect(card).toHaveAccessibleName(/work, anonymised/);
});

test("under reduced motion a running board animates nothing and reaches the same states", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?state=running");
  await expect(page.locator('main[data-region="board"]')).toHaveAttribute("data-run", "running");
  await expect(page.locator('[data-step="call"]')).toHaveAttribute("data-s", "active");
  await expect(page.locator('.tool[data-tool="get_skills"]')).toHaveAttribute("data-s", "active");
  const running = await page.evaluate(() =>
    document.getAnimations().map((animation) => animation.constructor.name),
  );
  expect(running).toEqual([]);
});

test("without reduced motion the live states loop on the motion tokens", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?state=running");
  await expect(page.locator('[data-step="call"]')).toHaveAttribute("data-s", "active");
  const timing = (selector: string, pseudo: string | null = null) =>
    page.locator(selector).evaluate((element, pseudoElement) => {
      const style = getComputedStyle(element, pseudoElement);
      return `${style.animationName} ${style.animationDuration} ${style.animationTimingFunction} ${style.animationIterationCount}`;
    }, pseudo);
  await expect
    .poll(() => timing('[data-step="call"]', "::after"))
    .toBe("sweep 1.1s cubic-bezier(0.2, 0, 0, 1) infinite");
  await expect
    .poll(() => timing('.tool[data-tool="get_skills"] .tool__h i'))
    .toBe("blink 0.7s steps(2, jump-none) infinite");
  await expect
    .poll(() => timing('.tool[data-tool="get_skills"]', "::after"))
    .toBe("scan 0.9s linear infinite");
  await expect
    .poll(() => timing('[data-part="run-state"] i'))
    .toBe("blink 0.7s steps(2, jump-none) infinite");
});

// Spec 03 section 9.3: the component sheet holds every status of spec 02 section 2, each drawn by
// the board's own view from the selectors' output.
test("/e2e/states shows every gate, loop, context, tool and run-state status", async ({ page }) => {
  const response = await page.goto("/e2e/states");
  expect(response?.status()).toBe(200);
  const sheet = page.getByTestId("states");
  await expect(sheet.getByRole("heading", { level: 1 })).toHaveText("component states");

  const statuses = {
    gate: ["idle", "listen", "active", "pass", "refuse", "quiet"],
    tool: ["idle", "quiet", "active", "done", "error", "awaiting", "sending", "denied", "later"],
    context: ["idle", "active", "done", "quiet"],
    label: ["idle", "busy", "done", "error"],
  };
  for (const s of statuses.gate) {
    await expect(sheet.locator(`[data-region="gate"][data-s="${s}"]`)).toHaveCount(1);
  }
  for (const s of statuses.tool) {
    await expect(sheet.locator(`[data-region="tools"] [data-tool][data-s="${s}"]`)).toHaveCount(1);
  }
  for (const s of statuses.context) {
    await expect(
      sheet.locator(`[data-region="context"] [data-context][data-s="${s}"]`).first(),
    ).toBeVisible();
  }
  for (const s of statuses.label) {
    await expect(sheet.locator(`[data-part="run-state"][data-s="${s}"]`)).toHaveCount(1);
  }
  for (const run of ["idle", "running", "awaiting-approval", "finished", "error"]) {
    await expect(sheet.locator(`[data-run="${run}"] [data-region="agent"]`)).toHaveCount(1);
  }
  for (const s of ["idle", "active", "done"]) {
    await expect(sheet.locator(`[data-step][data-s="${s}"]`).first()).toBeVisible();
  }
  // The words come from the selectors, not from the sheet.
  await expect(
    sheet.locator('[data-region="gate"][data-s="pass"] [data-part="gate-verdict"]'),
  ).toHaveText("pass · 4 checks");
  await expect(sheet.locator('[data-tool][data-s="denied"] .tool__note')).toHaveText("denied");
});

// Review of batch b-7, finding 10 (D-043 item 4): the sheet's messages and think lines are the
// ones the board shows for the same run, never words written for the sheet.
test("/e2e/states shows the think lines and messages the board shows for the same run", async ({
  page,
}) => {
  const boardText = async (search: string, selector: string): Promise<string> => {
    await page.goto(`/${search}`);
    await expect(page.locator("[data-run]").first()).not.toHaveAttribute("data-run", "idle");
    return (await page.locator(selector).first().textContent()) ?? "";
  };
  const running = await boardText("?state=running", '[data-region="agent"] [data-part="think"]');
  const error = await boardText("?state=unknown", '[data-region="agent"] [data-part="think"]');
  const toolError = await boardText(
    "?state=answer&fixture=tool-error-run",
    '[data-tool][data-s="error"] .tool__note',
  );
  expect(error).not.toBe("");
  expect(toolError).toContain("did not answer");

  await page.goto("/e2e/states");
  const sheet = page.getByTestId("states");
  const think = (run: string) =>
    sheet.locator(`[data-run="${run}"] [data-region="agent"] [data-part="think"]`);
  await expect(think("running")).toHaveText(running);
  await expect(think("error")).toHaveText(error);
  await expect(
    sheet.locator('[data-region="tools"] [data-tool][data-s="error"] .tool__note'),
  ).toHaveText(toolError);
});

// Review of batch b-7, finding 5: every board draws the gate's verdict as plain text, so only a
// refusal, whose verdict holds the error icon, lays it out as a row with a gap. The verdict is a
// flex item of the gate, so its display computes blockified (`block`, or `flex` for the row).
test("the gate's verdict keeps its default box except where it holds the refusal's icon", async ({
  page,
}) => {
  const verdict = page.locator('[data-region="gate"] [data-part="gate-verdict"]');
  const box = () =>
    verdict.evaluate((element) => {
      const style = getComputedStyle(element);
      return { display: style.display, gap: style.columnGap };
    });
  for (const search of ["?state=idle", "?state=running", "?state=answer"]) {
    await page.goto(`/${search}`);
    expect(await box(), search).toEqual({ display: "block", gap: "normal" });
  }
  await page.goto("/?state=answer&fixture=gate-on-topic-run");
  await expect(page.locator('[data-region="gate"]')).toHaveAttribute("data-s", "refuse");
  expect(await box()).toEqual({ display: "flex", gap: "6px" });
});
