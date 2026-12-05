import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./helpers/boot-seen";
import config from "../../agent.config";
import { tokens } from "../../src/lib/motion/tokens";

// U-7 (spec 03 section 6): the Answer tab from a run. The expectations are read from the committed
// fixtures and the config, never written out here, so a test passes only when the pane shows what
// the run's events and the config hold (rule 3). `pnpm test:e2e` builds with NEXT_PUBLIC_E2E=1, so
// the state URLs play the fixtures.

type FixtureEvent = {
  readonly type: string;
  readonly text?: string;
  readonly callId?: string;
  readonly tool?: string;
  readonly sourceIds?: readonly string[];
  readonly block?: { readonly id: string; readonly card: string };
  readonly checks?: readonly {
    readonly name: string;
    readonly pass: boolean;
    readonly detail: string;
  }[];
};
type Fixture = {
  readonly queryId: string;
  readonly prompt: string;
  readonly events: readonly FixtureEvent[];
};

function fixture(name: string): Fixture {
  const text = readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), "utf8");
  return JSON.parse(text) as Fixture;
}

const pane = '[data-region="drawer"] #panel-answer';

test.describe("the Answer tab", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("before any run it is the welcome pane, with the config's start chips", async ({ page }) => {
    await page.goto("/?state=welcome");
    await expect(page.locator('[data-region="drawer"]')).toHaveAttribute("data-drawer", "open");
    await expect(page.locator(`${pane} .ans-t`)).toHaveText(config.ui.welcome.title);
    const chips = page.locator(`${pane} [data-chip-id]`);
    await expect(chips).toHaveCount(config.ui.welcome.start.length);
    expect(await chips.evaluateAll((all) => all.map((chip) => chip.dataset.chipId))).toEqual(
      config.ui.welcome.start,
    );
  });

  test("mid-run, before the first card, it is the composing skeleton", async ({ page }) => {
    await page.goto("/?state=running");
    await expect(page.locator(`${pane} .ans-k`)).toHaveText(config.ui.answer.composing);
    await expect(page.locator(`${pane} .card--sk`)).toHaveCount(3);
    for (const card of await page.locator(`${pane} .card--sk`).all()) {
      await expect(card).toHaveAttribute("aria-hidden", "true");
    }
  });

  test("after fit-run it shows the run's prompt, line, cards, sources and follow-ups", async ({
    page,
  }) => {
    const fit = fixture("fit-run");
    await page.goto("/?state=answer");
    await expect(page.locator('main[data-region="board"]')).toHaveAttribute("data-run", "finished");
    await expect(page.locator(`${pane} .ans-k`)).toHaveText(config.ui.answer.kicker);
    await expect(page.locator(`${pane} .ans-t`)).toHaveText(fit.prompt);
    // The line is the text of the last step that wrote text, the last text-delta here, without the
    // bracketed citations of the ids the run's tools returned (D-046).
    const texts = fit.events.filter((event) => event.type === "text-delta");
    const returned = new Set(
      fit.events.flatMap((event) => (event.type === "tool-result" ? (event.sourceIds ?? []) : [])),
    );
    const raw = texts.at(-1)?.text ?? "";
    expect(raw).toMatch(/\[[^\]]+\]/);
    const line = raw.replace(/\s*\[([^[\]]+)\]/g, (marker, inner: string) =>
      inner.split(/[,;]/).every((id) => returned.has(id.trim())) ? "" : marker,
    );
    await expect(page.locator(`${pane} .ans-line`)).toHaveText(line);
    await expect(page.locator(`${pane} .ans-line`)).not.toContainText("[");

    // The cards, in the order their block events arrived, each headed by its kind and its tool.
    const blocks = fit.events.flatMap((event) => (event.block === undefined ? [] : [event.block]));
    const cards = page.locator(`${pane} article.card`);
    await expect(cards).toHaveCount(blocks.length);
    for (const [index, block] of blocks.entries()) {
      const card = cards.nth(index);
      await expect(card).toHaveAttribute("data-card", block.card);
      const callId = block.id.slice(0, block.id.lastIndexOf("-"));
      const tool = fit.events.find(
        (event) => event.type === "tool-result" && event.callId === callId,
      );
      await expect(card).toHaveAttribute("data-tool", tool?.tool ?? "");
      await expect(card.locator(".card__k > span").first()).toHaveText(block.card);
      await expect(card.locator(".card__k code")).toHaveText(tool?.tool ?? "");
    }

    // The sources: every tool result's source ids, first-returned order, each once.
    const sources = [
      ...new Set(
        fit.events.flatMap((event) =>
          event.type === "tool-result" ? (event.sourceIds ?? []) : [],
        ),
      ),
    ];
    await expect(page.locator(`${pane} .sources code`)).toHaveText(sources);

    // The follow-ups are the featured query's, from the config.
    const query = config.featuredQueries.find((entry) => entry.id === fit.queryId);
    const followUps = page.locator(`${pane} .follow [data-chip-id]`);
    expect(await followUps.evaluateAll((all) => all.map((chip) => chip.dataset.chipId))).toEqual(
      query?.followUps,
    );

    // The status line carries the eval's verdict.
    await expect(page.locator('[data-part="drawer-status"] .ok')).toBeVisible();

    // axe reads colours as drawn, so it runs once the cards have landed.
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
          .map((animation) => animation.finished),
      ),
    );
    const axe = await new AxeBuilder({ page }).include(pane).analyze();
    expect(axe.violations).toEqual([]);
  });

  test("a refused run shows only the failing checks and the start chips", async ({ page }) => {
    const refused = fixture("gate-on-topic-run");
    await page.goto("/?state=answer&fixture=gate-on-topic-run");
    await expect(page.locator(`${pane} .ans-k`)).toHaveText(config.ui.answer.refused);
    await expect(page.locator(`${pane} .ans-t`)).toHaveText(refused.prompt);
    const failing = refused.events
      .flatMap((event) => (event.type === "gate-result" ? (event.checks ?? []) : []))
      .filter((check) => !check.pass)
      .map((check) => check.name);
    expect(
      await page
        .locator(`${pane} .ans-checks [data-check]`)
        .evaluateAll((all) => all.map((item) => item.getAttribute("data-check"))),
    ).toEqual(failing);
    await expect(page.locator(`${pane} article.card`)).toHaveCount(0);
    await expect(page.locator(`${pane} .follow [data-chip-id]`)).toHaveCount(
      config.ui.ask.chips.length,
    );
  });

  // Rule 24 on screen (S-3): each evaluator fixture's failing check reaches the board. The words
  // are read from the fixture, which tests/unit/rule-24.test.ts ties to the evaluator itself.
  for (const check of ["schema", "grounding", "tool-use", "completion"] as const) {
    test(`eval-${check}-run names its failing check on the status line`, async ({ page }) => {
      const run = fixture(`eval-${check}-run`);
      const failed = run.events
        .flatMap((event) => (event.type === "eval-result" ? (event.checks ?? []) : []))
        .filter((item) => !item.pass);
      expect(failed.map((item) => item.name)).toEqual([check]);
      const detail = failed[0]?.detail ?? "";

      await page.goto(`/?state=answer&fixture=eval-${check}-run`);
      await expect(page.locator('main[data-region="board"]')).toHaveAttribute(
        "data-run",
        "finished",
      );
      const status = page.locator('[data-part="drawer-status"]');
      const state = page.locator('[data-part="run-state"]');
      await expect(state).toHaveAttribute("data-s", "error");
      if (check === "tool-use") {
        await expect(status).toHaveText(`ungrounded · ${detail}`);
        await expect(state).toHaveText("answered · ungrounded");
      } else {
        await expect(status).toHaveText(`failed · ${check}: ${detail}`);
        await expect(status.locator(".bad")).toHaveText(check);
        await expect(state).toHaveText("answered · failed checks");
      }
    });
  }

  // Rule 24 on screen (S-4): each gate fixture refuses its run on the board. The checks are read
  // from the fixture, which tests/unit/rule-24.test.ts ties to the gate itself.
  for (const check of ["length", "injection", "on-topic", "personal-data"] as const) {
    test(`gate-${check}-run refuses its run and names ${check} on the gate`, async ({ page }) => {
      const run = fixture(`gate-${check}-run`);
      const checks = run.events.flatMap((event) =>
        event.type === "gate-result" ? (event.checks ?? []) : [],
      );
      const first = checks.find((item) => !item.pass);
      expect(first?.name).toBe(check);

      await page.goto(`/?state=answer&fixture=gate-${check}-run`);
      await expect(page.locator('main[data-region="board"]')).toHaveAttribute(
        "data-run",
        "finished",
      );
      const gate = page.locator('[data-region="gate"]');
      await expect(gate).toHaveAttribute("data-s", "refuse");
      for (const item of checks) {
        await expect(gate.locator(`[data-check="${item.name}"]`)).toHaveAttribute(
          "data-pass",
          String(item.pass),
        );
      }
      await expect(gate.locator('[data-part="gate-verdict"]')).toHaveText(`refused · ${check}`);
      await expect(page.locator('[data-part="run-state"]')).toHaveText("refused");
      await expect(page.locator(`${pane} .ans-k`)).toHaveText(config.ui.answer.refused);
      expect(
        await page
          .locator(`${pane} .ans-checks [data-check]`)
          .evaluateAll((all) => all.map((item) => item.getAttribute("data-check"))),
      ).toEqual(checks.filter((item) => !item.pass).map((item) => item.name));
    });
  }

  test("a run-error shows the error and its message", async ({ page }) => {
    await page.goto("/?state=nope");
    await page.getByRole("tab", { name: "Answer" }).click();
    await expect(page.locator(`${pane} .ans-k`)).toHaveText(config.ui.answer.error);
    await expect(page.locator(`${pane} .ans-line`)).toContainText("state 'nope' is not one of");
  });

  test("the cards land one stagger apart, on the motion tokens", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    // Each card lands once, by the Web Animations API, as AnswerPane mounts it (D-046). The timings
    // are read as declared, from each animate() call, so a finished landing is not missed.
    await page.addInitScript(() => {
      const landings: string[] = [];
      Reflect.set(window, "__landings", landings);
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (keyframes, options) {
        if (typeof options === "object" && options.id === "card-land") {
          landings.push(
            `${options.id} ${String(options.duration)} ${String(options.delay)} ${options.easing ?? ""}`,
          );
        }
        return animate.call(this, keyframes, options);
      };
    });
    await page.goto("/?state=answer");
    const cards = page.locator(`${pane} article.card`);
    await expect(cards.first()).toBeVisible();
    const count = await cards.count();
    const timings = await page.evaluate((): unknown => Reflect.get(window, "__landings"));
    // Spec 09 section 4: the expected values are the token module's, times the index.
    const { duration, easing } = tokens;
    expect(timings).toEqual(
      Array.from(
        { length: count },
        (_, index) =>
          `card-land ${duration["card-land"]} ${index * duration.stagger} ${easing.standard}`,
      ),
    );
  });

  // Review of batch b-8, finding 2: a card lands once, when its block arrives. Showing the pane
  // again (Trace, then Answer) runs no `card-land`, whether CSS or the Web Animations API runs it.
  test("returning to the Answer tab lands no card again", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/?state=answer");
    await expect(page.locator(`${pane} article.card`).first()).toBeVisible();
    const landing = (): Promise<number> =>
      page.evaluate(
        () =>
          document.getAnimations().filter((animation) => {
            const name = animation instanceof CSSAnimation ? animation.animationName : animation.id;
            return name === "card-land" && animation.playState === "running";
          }).length,
      );
    await expect.poll(landing).toBe(0);
    await page.getByRole("tab", { name: "Trace" }).click();
    await expect(page.locator("#panel-trace")).toBeVisible();
    await page.getByRole("tab", { name: "Answer" }).click();
    await expect(page.locator(`${pane} article.card`).first()).toBeVisible();
    expect(await landing()).toBe(0);
  });

  test("under reduced motion the cards are there at once and nothing animates", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/?state=answer");
    await expect(page.locator(`${pane} article.card`).first()).toBeVisible();
    const animations = await page.evaluate(
      () => document.querySelector("#panel-answer")?.getAnimations({ subtree: true }).length,
    );
    expect(animations).toBe(0);
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });

  // The no-script style shows the panels one after another (no-js.spec.ts); this is the island's
  // server render under it: closed, on the Answer tab, the welcome pane, the status before any run.
  test("the drawer's server HTML is the island's first render", async ({ page }) => {
    await page.goto("/");
    const drawer = page.locator('[data-region="drawer"]');
    await expect(drawer).toHaveAttribute("data-drawer", "closed");
    await expect(drawer.locator('[role="tab"][aria-selected="true"]')).toHaveAttribute(
      "data-tab",
      config.ui.drawer.tabs[0]?.tab ?? "",
    );
    await expect(page.locator(`${pane} .ans-t`)).toHaveText(config.ui.welcome.title);
    await expect(page.locator('[data-part="drawer-status"]')).toHaveText(config.ui.drawer.status);
    await expect(drawer.locator("article.card")).toHaveCount(0);
  });
});
