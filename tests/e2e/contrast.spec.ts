import { tokens } from "@/lib/motion/tokens";
import { expect, test, type Page } from "./helpers/boot-seen";

// D-060 (#176): a quiet card dims its frame, never its words. Every word inside a card with
// `data-s="quiet"` (the tools a run has not called, and on an MCP run the context cards and the
// gate) reaches WCAG AA, 4.5:1, at every board width, and the card still reads as dimmed: its
// background takes `opacity-quiet` as alpha and the card itself is not made transparent.
//
// The contrast is computed here, not read from axe: at 1440 and 820 the wire layer lies over the
// columns, so axe reports every node there `incomplete` (bgOverlap) and never measures it. The
// colour of each word and of the ground behind it is composited down the element's ancestors,
// each one's background over what lies under it and each one's opacity as a group, from the page's
// canvas. The board behind the open drawer is dimmed by `opacity-behind-drawer`, which is not this
// test's subject (#180), so the drawer is closed first where a state opens it at 820 or wider.

const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 390, height: 844 },
];

// The states whose boards draw quiet cards, with how many each has at least.
const STATES = [
  { state: "running", quiet: 2 },
  { state: "mcp", quiet: 12 },
];

type Measured = { label: string; text: string; ratio: number };

// Only from 768 px: a phone dims nothing behind its drawer (D-045 item 6), so it stays as it is.
async function closeDrawer(page: Page): Promise<void> {
  if ((page.viewportSize()?.width ?? 0) < 768) return;
  const drawer = page.locator('[data-region="drawer"]');
  if ((await drawer.getAttribute("data-drawer")) !== "open") return;
  await page.getByRole("tab", { selected: true }).focus();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveAttribute("data-drawer", "closed");
}

/** Every visible word inside a quiet card, with its contrast against what is drawn behind it. */
function measureQuiet(page: Page): Promise<Measured[]> {
  return page.evaluate(() => {
    type Rgba = [number, number, number, number];
    const parse = (value: string): Rgba => {
      const srgb = /color\(srgb ([^)]+)\)/.exec(value);
      if (srgb?.[1] !== undefined) {
        const [r = 0, g = 0, b = 0, a = 1] = srgb[1]
          .split(/[\s/]+/)
          .filter(Boolean)
          .map(Number);
        return [r * 255, g * 255, b * 255, a];
      }
      const rgb = /rgba?\(([^)]+)\)/.exec(value);
      if (rgb?.[1] === undefined) throw new Error(`unparsed colour ${value}`);
      const [r = 0, g = 0, b = 0, a = 1] = rgb[1]
        .split(/[\s,/]+/)
        .filter(Boolean)
        .map(Number);
      return [r, g, b, a];
    };
    const over = (top: Rgba, under: Rgba): Rgba => [
      top[0] * top[3] + under[0] * (1 - top[3]),
      top[1] * top[3] + under[1] * (1 - top[3]),
      top[2] * top[3] + under[2] * (1 - top[3]),
      1,
    ];
    const fade = (group: Rgba, under: Rgba, opacity: number): Rgba =>
      over([group[0], group[1], group[2], opacity], under);
    const luminance = (c: Rgba): number => {
      const f = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
    };
    const ratio = (a: Rgba, b: Rgba): number => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
    };
    // The colour seen at `chain`'s last element: `leaf` drawn over every ancestor's background,
    // each ancestor's opacity applied to everything inside it.
    const seen = (chain: Element[], i: number, under: Rgba, leaf: Rgba): Rgba => {
      const element = chain[i];
      if (element === undefined) return over(leaf, under);
      const style = getComputedStyle(element);
      const inside = seen(chain, i + 1, over(parse(style.backgroundColor), under), leaf);
      return fade(inside, under, Number(style.opacity));
    };
    const canvas = parse(getComputedStyle(document.documentElement).backgroundColor);
    const base: Rgba = canvas[3] === 0 ? [255, 255, 255, 1] : canvas;
    const out: { label: string; text: string; ratio: number }[] = [];
    for (const card of document.querySelectorAll('.node[data-s="quiet"]')) {
      const label =
        card.getAttribute("data-tool") ??
        card.getAttribute("data-context") ??
        card.getAttribute("data-region") ??
        "card";
      const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
      const done = new Set<Element>();
      while (walker.nextNode()) {
        const element = walker.currentNode.parentElement;
        const text = walker.currentNode.textContent?.trim() ?? "";
        if (element === null || text === "" || done.has(element)) continue;
        done.add(element);
        if (!element.checkVisibility({ visibilityProperty: true })) continue;
        const box = element.getBoundingClientRect();
        if (box.width < 2 || box.height < 2) continue;
        const chain: Element[] = [];
        for (let e: Element | null = element; e !== null; e = e.parentElement) chain.unshift(e);
        const fg = seen(chain, 0, base, parse(getComputedStyle(element).color));
        const bg = seen(chain, 0, base, [0, 0, 0, 0]);
        out.push({ label, text, ratio: Math.round(ratio(fg, bg) * 100) / 100 });
      }
    }
    return out;
  });
}

test.use({ reducedMotion: "reduce" });

for (const viewport of VIEWPORTS) {
  for (const { state, quiet } of STATES) {
    test(`${state}@${viewport.width}: every word of a quiet card reaches 4.5:1, and the card still reads dimmed`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto(`/?state=${state}`);
      // The state is applied once the page has hydrated; get_about is quiet in both.
      await expect(page.locator('.tool[data-tool="get_about"]')).toHaveAttribute("data-s", "quiet");
      await closeDrawer(page);
      const cards = page.locator('.node[data-s="quiet"]');
      expect(await cards.count()).toBeGreaterThanOrEqual(quiet);

      const measured = await measureQuiet(page);
      expect(measured.length).toBeGreaterThanOrEqual(quiet);
      expect(measured.filter((m) => m.ratio < 4.5)).toEqual([]);

      // Dimmed: the whole frame recedes as far as v19's opacity took it (D-060; review of batch
      // b-13, finding 5). The background, the border and the `MCP` tag's hairline carry
      // `opacity-quiet` as their alpha, the top highlight its own alpha times `opacity-quiet`, and
      // the card itself is opaque.
      const frames = await cards.evaluateAll((list) => {
        // The alpha of a computed colour: `color(srgb r g b / a)`, `rgba(r, g, b, a)` or opaque.
        const alpha = (value: string): number => {
          const slash = /\/\s*([\d.]+)\)/.exec(value)?.[1];
          if (slash !== undefined) return Number(slash);
          const rgba = /rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/.exec(value)?.[1];
          return rgba === undefined ? 1 : Number(rgba);
        };
        return list.map((card) => {
          const style = getComputedStyle(card);
          const tag = card.querySelector(".mcp-tag");
          return {
            label: card.getAttribute("data-tool") ?? card.getAttribute("data-context") ?? "gate",
            opacity: Number(style.opacity),
            background: alpha(style.backgroundColor),
            border: alpha(style.borderTopColor),
            tag: tag === null ? null : alpha(getComputedStyle(tag).borderTopColor),
            highlight: style.boxShadow === "none" ? 0 : alpha(style.boxShadow),
          };
        });
      });
      const rest = await page.evaluate(() => {
        const probe = document.createElement("div");
        probe.style.boxShadow = "var(--shadow-inset-top)";
        document.body.append(probe);
        const shadow = getComputedStyle(probe).boxShadow;
        probe.remove();
        return Number(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/.exec(shadow)?.[1] ?? 1);
      });
      expect(frames.filter((frame) => frame.tag !== null).length).toBeGreaterThan(0);
      for (const frame of frames) {
        expect(frame.opacity, frame.label).toBe(1);
        expect(frame.background, `${frame.label} background`).toBe(tokens.value.quiet);
        expect(frame.border, `${frame.label} border`).toBe(tokens.value.quiet);
        if (frame.tag !== null) expect(frame.tag, `${frame.label} tag`).toBe(tokens.value.quiet);
        // Chromium keeps a colour's alpha to 8 bits, so the highlight's is compared to 1/255.
        expect(
          Math.abs(frame.highlight - rest * tokens.value.quiet),
          `${frame.label} highlight`,
        ).toBeLessThanOrEqual(1 / 255);
      }
    });
  }
}
