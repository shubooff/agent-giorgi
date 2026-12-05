import type { Registry } from "@/lib/content/build";
import type { Release } from "@/lib/release";

// Spec 05 section 5: what the Open Graph image shows and how it is styled, apart from the drawing.
// `ImageResponse` draws with Satori, which reads no stylesheet and resolves no `var()`, so the image
// cannot use the token classes the page does. It reads the same values from the generated
// `src/app/tokens.css` instead (rule 7: the one file that holds them), parsed here, so a token that
// moves moves the image with the board and no colour or size is typed twice.

// The card is laid out at 600 × 315 CSS pixels in the board's own type sizes and drawn at two
// device pixels per CSS pixel, as a 2x screen draws the board: 1200 × 630, the size link previews
// expect, with type large enough to read at preview size.
export const OG_SCALE = 2;
export const OG_SIZE = { width: 600 * OG_SCALE, height: 315 * OG_SCALE } as const;

export const OG_COLOURS = [
  "bg-canvas",
  "bg-surface",
  "bg-sunken",
  "border-subtle",
  "text-primary",
  "text-muted",
  "text-faint",
] as const;
export const OG_TYPES = [
  "display",
  "label",
  "body",
  "mono-uri",
  "mono-tool",
  "mono-badge",
  "mono-tag",
] as const;
export const OG_LENGTHS = [
  "space-1",
  "space-2",
  "space-3",
  "space-4",
  "space-6",
  "radius-chip",
  "radius-badge",
  "border-hairline",
] as const;

export type OgColour = (typeof OG_COLOURS)[number];
export type OgTypeName = (typeof OG_TYPES)[number];
export type OgLength = (typeof OG_LENGTHS)[number];
export type OgFamily = "Geist" | "Geist Mono";
export type OgWeight = 400 | 500 | 600;

// A type style as Satori takes it, in image pixels: a unitless line height, letter spacing in px.
export type OgType = {
  readonly fontFamily: OgFamily;
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly fontWeight: OgWeight;
  readonly letterSpacing: number;
};

export type OgTheme = {
  readonly colour: Readonly<Record<OgColour, string>>;
  readonly type: Readonly<Record<OgTypeName, OgType>>;
  readonly length: Readonly<Record<OgLength, number>>;
};

// Every `--name: value;` declaration of the generated stylesheet. Only custom properties are read;
// the type classes after them only point back at these.
export function cssTokens(css: string): ReadonlyMap<string, string> {
  return new Map(
    [...css.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map(
      (match) => [match[1] ?? "", (match[2] ?? "").trim()] as const,
    ),
  );
}

function read(tokens: ReadonlyMap<string, string>, name: string): string {
  const value = tokens.get(`--${name}`);
  if (value === undefined) throw new Error(`src/app/tokens.css: no --${name}`);
  return value;
}

function pixels(tokens: ReadonlyMap<string, string>, name: string): number {
  const value = read(tokens, name);
  const match = /^(-?\d+(?:\.\d+)?)px$/.exec(value);
  if (match?.[1] === undefined)
    throw new Error(`src/app/tokens.css: --${name} is not px: ${value}`);
  return Number(match[1]);
}

function family(tokens: ReadonlyMap<string, string>, name: string): OgFamily {
  const value = read(tokens, name);
  if (value === "var(--font-sans)") return "Geist";
  if (value === "var(--font-mono)") return "Geist Mono";
  throw new Error(`src/app/tokens.css: --${name} names no family the image loads: ${value}`);
}

function weight(tokens: ReadonlyMap<string, string>, name: string): OgWeight {
  const value = Number(read(tokens, name));
  if (value === 400 || value === 500 || value === 600) return value;
  throw new Error(`src/app/tokens.css: --${name} is a weight the image does not load: ${value}`);
}

// `0`, or a length in em of the type's own size.
function spacing(tokens: ReadonlyMap<string, string>, name: string, size: number): number {
  const value = read(tokens, name);
  if (value === "0") return 0;
  const match = /^(-?\d*\.?\d+)em$/.exec(value);
  if (match?.[1] === undefined)
    throw new Error(`src/app/tokens.css: --${name} is not em: ${value}`);
  return Number(match[1]) * size;
}

function typeStyle(tokens: ReadonlyMap<string, string>, name: OgTypeName, scale: number): OgType {
  const size = pixels(tokens, `type-${name}-font-size`);
  return {
    fontFamily: family(tokens, `type-${name}-font-family`),
    fontSize: size * scale,
    lineHeight: pixels(tokens, `type-${name}-line-height`) / size,
    fontWeight: weight(tokens, `type-${name}-font-weight`),
    letterSpacing: spacing(tokens, `type-${name}-letter-spacing`, size) * scale,
  };
}

function record<K extends string, V>(keys: readonly K[], value: (key: K) => V): Record<K, V> {
  return Object.fromEntries(keys.map((key) => [key, value(key)])) as Record<K, V>;
}

export function ogTheme(css: string, scale: number = OG_SCALE): OgTheme {
  const tokens = cssTokens(css);
  return {
    colour: record(OG_COLOURS, (name) => read(tokens, `color-${name}`)),
    type: record(OG_TYPES, (name) => typeStyle(tokens, name, scale)),
    length: record(OG_LENGTHS, (name) => pixels(tokens, name) * scale),
  };
}

export type OgCard = {
  readonly uri: string;
  readonly name: string;
  readonly role: string;
  readonly summary: string;
  // The sample tag's word while any content is a sample (D-016), else null.
  readonly sample: string | null;
  // The release tag, or the config's word for none (D-048).
  readonly version: string;
  // The six tools in the config's order; `later` is the word beside one not built yet (D-029).
  readonly tools: readonly { readonly name: string; readonly later: string | null }[];
};

export function ogCard(
  registry: Pick<Registry, "config" | "hasSamples">,
  release: Release,
): OgCard {
  const { identity, tools, ui } = registry.config;
  return {
    uri: identity.uri,
    name: identity.name,
    role: identity.role,
    summary: identity.summary,
    sample: registry.hasSamples ? ui.resume.sample : null,
    version: release.tag ?? ui.top.untagged,
    tools: tools.map((tool) => ({
      name: tool.name,
      later: tool.status === "later" ? ui.mcp.exposure.later : null,
    })),
  };
}

// The font files the image registers, by family and weight: Geist's own TTFs from the `geist`
// package, the faces `next/font` serves to the page as WOFF2, which Satori cannot read.
export const OG_FONT_FILES: Readonly<Record<OgFamily, Readonly<Record<OgWeight, string>>>> = {
  Geist: {
    400: "geist-sans/Geist-Regular.ttf",
    500: "geist-sans/Geist-Medium.ttf",
    600: "geist-sans/Geist-SemiBold.ttf",
  },
  "Geist Mono": {
    400: "geist-mono/GeistMono-Regular.ttf",
    500: "geist-mono/GeistMono-Medium.ttf",
    600: "geist-mono/GeistMono-SemiBold.ttf",
  },
};

export type OgFace = { readonly family: OgFamily; readonly weight: OgWeight };

// The faces the theme's type styles use, each once, in the order of OG_TYPES.
export function ogFaces(theme: OgTheme): readonly OgFace[] {
  return OG_TYPES.reduce<readonly OgFace[]>((faces, name) => {
    const { fontFamily, fontWeight } = theme.type[name];
    return faces.some((face) => face.family === fontFamily && face.weight === fontWeight)
      ? faces
      : [...faces, { family: fontFamily, weight: fontWeight }];
  }, []);
}
