import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import agentConfig from "../../agent.config";
import {
  OG_COLOURS,
  OG_LENGTHS,
  OG_SCALE,
  OG_SIZE,
  OG_TYPES,
  cssTokens,
  ogCard,
  ogFaces,
  ogTheme,
} from "@/lib/og-card";

// Spec 05 section 5: the Open Graph image reads its colours, type and lengths from the generated
// src/app/tokens.css (rule 7), at twice the CSS pixel, and shows the config's words. Each case
// parses the real stylesheet, so a token that is renamed or changes unit fails here, not in a
// build that only logs.

const css = readFileSync(path.join(import.meta.dirname, "../../src/app/tokens.css"), "utf8");
const tokens = cssTokens(css);

function token(name: string): string {
  const value = tokens.get(`--${name}`);
  if (value === undefined) throw new Error(`no --${name}`);
  return value;
}

describe("ogTheme", () => {
  const theme = ogTheme(css);

  it("is 1200 × 630, a 600 × 315 card drawn at two device pixels per CSS pixel", () => {
    expect(OG_SCALE).toBe(2);
    expect(OG_SIZE).toEqual({ width: 1200, height: 630 });
  });

  it("takes every colour verbatim from the colour tokens", () => {
    for (const name of OG_COLOURS) expect(theme.colour[name]).toBe(token(`color-${name}`));
  });

  it("scales every length and type size by OG_SCALE and keeps the line height's ratio", () => {
    for (const name of OG_LENGTHS) {
      expect(theme.length[name]).toBe(Number.parseFloat(token(name)) * OG_SCALE);
    }
    for (const name of OG_TYPES) {
      const size = Number.parseFloat(token(`type-${name}-font-size`));
      const line = Number.parseFloat(token(`type-${name}-line-height`));
      expect(theme.type[name].fontSize).toBe(size * OG_SCALE);
      expect(theme.type[name].lineHeight).toBeCloseTo(line / size);
      expect(theme.type[name].fontWeight).toBe(Number(token(`type-${name}-font-weight`)));
    }
  });

  it("maps the sans and mono families to the Geist faces it loads, each face once", () => {
    expect(theme.type.display.fontFamily).toBe("Geist");
    expect(theme.type["mono-uri"].fontFamily).toBe("Geist Mono");
    const faces = ogFaces(theme).map((face) => `${face.family} ${face.weight}`);
    expect(new Set(faces).size).toBe(faces.length);
    for (const name of OG_TYPES) {
      expect(faces).toContain(`${theme.type[name].fontFamily} ${theme.type[name].fontWeight}`);
    }
  });

  it("fails by name when a token is missing or has another unit", () => {
    expect(() => ogTheme(css.replace(/--color-bg-canvas\s*:/, "--color-bg-elsewhere:"))).toThrow(
      "--color-bg-canvas",
    );
    expect(() => ogTheme(css.replace(/--space-2\s*:\s*[^;]+;/, "--space-2: 1rem;"))).toThrow(
      "--space-2 is not px",
    );
  });
});

describe("ogCard", () => {
  it("shows the identity, the sample word while content is a sample, and the tools in order", () => {
    const card = ogCard({ config: agentConfig, hasSamples: true }, { tag: null, href: null });
    expect(card).toMatchObject({
      uri: agentConfig.identity.uri,
      name: agentConfig.identity.name,
      role: agentConfig.identity.role,
      summary: agentConfig.identity.summary,
      sample: agentConfig.ui.resume.sample,
      version: agentConfig.ui.top.untagged,
    });
    expect(card.tools.map((tool) => tool.name)).toEqual(agentConfig.tools.map((tool) => tool.name));
    for (const [index, tool] of agentConfig.tools.entries()) {
      expect(card.tools[index]?.later).toBe(
        tool.status === "later" ? agentConfig.ui.mcp.exposure.later : null,
      );
    }
  });

  it("drops the sample word once nothing is a sample, and shows the release tag", () => {
    const card = ogCard(
      { config: agentConfig, hasSamples: false },
      { tag: "v1.0.0", href: "https://github.com/example/agent-giorgi/releases/tag/v1.0.0" },
    );
    expect(card.sample).toBeNull();
    expect(card.version).toBe("v1.0.0");
  });
});
