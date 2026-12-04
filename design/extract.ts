// The one extractor of spec 08 section 5.1, run on a board and on a page, and the comparison that
// pairs what it returns (#151, D-058).
//
// Two halves:
//
// - `extractRegions` runs inside the browser (`page.evaluate`). It is self-contained: Playwright
//   sends its source text, so it may not call anything outside its own body. For every element of
//   a region it returns the role, an accessible name, the keys it is matched by, its box (the
//   region root's in document coordinates, every other element's relative to the root), the
//   computed styles of section 5.1 with `line-height: normal` resolved against the font,
//   effective opacity and filters (D-043), `::before` and `::after` content, and whether the first
//   family of its font stack actually loaded.
// - Everything else runs in Node and is pure, so `tests/unit/design-extract.test.ts` covers it:
//   the normalisations, OKLab colour distance, matching by key and then by position inside a
//   matched parent (R20), the comparison with its tolerances, and the waivers.
//
// Erasable TypeScript only: Node imports this file directly, and the in-page function's source
// must still be JavaScript once the types are stripped.

/* ------------------------------------------------------------------------------------------ */
/* What the browser returns                                                                     */
/* ------------------------------------------------------------------------------------------ */

export type Box = { x: number; y: number; width: number; height: number };

/** The computed styles of spec 08 section 5.1, by their CSSOM names. */
export const STYLE_PROPERTIES = [
  "fontFamily",
  "fontSize",
  "fontWeight",
  "lineHeight",
  "letterSpacing",
  "color",
  "webkitTextFillColor",
  "backgroundColor",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "borderTopColor",
  "borderRightColor",
  "borderBottomColor",
  "borderLeftColor",
  "borderTopLeftRadius",
  "borderTopRightRadius",
  "borderBottomRightRadius",
  "borderBottomLeftRadius",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "rowGap",
  "columnGap",
  "transform",
] as const;

export type StyleProperty = (typeof STYLE_PROPERTIES)[number];

export type ExtractedElement = {
  /** Index of the nearest collected ancestor in the same list; -1 for the region root. */
  parent: number;
  tag: string;
  /** The explicit or implicit role, "" where neither applies or the element is `aria-hidden`. */
  role: string;
  /**
   * Whether it is `aria-hidden`. Inside a region these are drawn decoration (the gate's posts, a
   * skeleton, the event ticks, the axis) that the boards draw without the attribute, so they are
   * collected and compared like any drawn element (D-058).
   */
  ariaHidden: boolean;
  /** An accessible name, computed the simple way: aria-label, labelledby, content for roles named from it, title. */
  name: string;
  id: string;
  /** The data attributes the matching reads, without the `data-` prefix. */
  data: Record<string, string>;
  /** Direct text, whitespace collapsed; an input's value or placeholder. */
  text: string;
  /** Whether the element holds text of its own (a text element compares no height, section 5.1). */
  isText: boolean;
  /** Whether its display is block-level, so the layout fixes its width. */
  block: boolean;
  /**
   * Whether it clips its text with an ellipsis: its box is the layout's, never its text's, so a
   * run-dependent label inside it does not stop its width being compared (a timeline bar).
   */
  clips: boolean;
  /**
   * Its first class that is not a pinned type style (the page adds `type-*` classes the boards
   * lack), which the sibling alignment reads with the tag.
   */
  cls: string;
  box: Box;
  style: Record<StyleProperty, string>;
  /** Its own opacity times every ancestor's, up to the document (D-043). */
  opacity: number;
  /** Every non-`none` filter on it and its ancestors, innermost first (D-043). */
  filters: string[];
  before: string;
  after: string;
  /**
   * The first family of its font stack, as written, and, for a text element, whether the face it is
   * drawn in loaded: a face of that family for the weight and style in use, and
   * `document.fonts.check` (section 5.1). True for an element without text.
   */
  family: string;
  familyLoaded: boolean;
  /** A short human description for the failure line. */
  label: string;
  /** Indices of the waiver selectors it matches. */
  waivers: number[];
  /** Indices of the added-role selectors it matches (page side). */
  addsRole: number[];
  /** Whether its text comes from the run (`textFromRun`), so it is compared by style only. */
  fromRun: boolean;
};

export type RegionExtract = {
  region: string;
  found: boolean;
  elements: ExtractedElement[];
  /** Elements in the accessibility tree but not drawn (clipped under 2 px or at opacity 0). */
  visuallyHidden: { label: string; text: string; listed: boolean }[];
};

export type ExtractRequest = {
  regions: {
    region: string;
    selector: string;
    /** Page-side elements that are visually hidden on purpose and no board draws (section 4.2). */
    hidden: string[];
    /** Selectors of the waivers that name this region, in order. */
    waivers: string[];
    /** Selectors of the elements whose text comes from the run. */
    fromRun: string[];
    /**
     * Page side only: the selectors of the roles the page adds in this region (the manifest's
     * `ROLES_THE_PAGE_ADDS` that hold on the board), in order.
     */
    addedRoles: string[];
  }[];
};

/** A `FontFace` as the page reports it. */
export type FaceInfo = { family: string; weight: string; style: string; status: string };

/** Edges in viewport pixels. */
export type ClipRect = { left: number; top: number; right: number; bottom: number };

/**
 * The pure helpers the in-page half uses: whether a declared face covers the weight and style in
 * use, and the box a `clip` or a `clip-path` leaves. Self-contained like `extractRegions`, and
 * touching no DOM: the suite sends its source to the page and hands `extractRegions` what it
 * returns, and the unit tests call it in Node (D-059 item 6).
 */
export function pageKit(): {
  faceCovers: (
    faces: readonly FaceInfo[],
    family: string,
    weight: string,
    style: string,
  ) => boolean;
  clipBox: (value: string, rect: ClipRect) => ClipRect | null;
  clipPathBox: (value: string, rect: ClipRect) => ClipRect | null;
} {
  const unquote = (s: string): string => s.trim().replace(/^["']|["']$/g, "");
  const KEYWORD_WEIGHTS: Record<string, number> = { normal: 400, bold: 700 };

  function weightRange(value: string): [number, number] | null {
    const parts = value
      .trim()
      .split(/\s+/)
      .map((v) => KEYWORD_WEIGHTS[v] ?? Number.parseFloat(v));
    if (parts.length === 0 || parts.some((v) => !Number.isFinite(v))) return null;
    const [low = 0, high = low] = parts;
    return [Math.min(low, high), Math.max(low, high)];
  }

  /**
   * A face of `family`, loaded, whose weight range holds `weight` and whose style is the one in use
   * (`normal`, or any slanted face for `italic` and `oblique`). A face that only synthesises the
   * weight or the slant does not count.
   */
  function faceCovers(
    faces: readonly FaceInfo[],
    family: string,
    weight: string,
    style: string,
  ): boolean {
    const want = weightRange(weight);
    if (!want) return false;
    const slanted = style.trim() !== "normal";
    return faces.some((face) => {
      if (unquote(face.family) !== unquote(family) || face.status !== "loaded") return false;
      const range = weightRange(face.weight);
      if (!range || want[0] < range[0] || want[0] > range[1]) return false;
      return (face.style.trim() !== "normal") === slanted;
    });
  }

  /** A length or percentage against `basis`; null for anything else. */
  function length(token: string, basis: number): number | null {
    const m = /^(-?\d*\.?\d+(?:e-?\d+)?)(px|%)?$/.exec(token.trim());
    if (!m) return null;
    const n = Number(m[1]);
    if (m[2] === "%") return (n / 100) * basis;
    return m[2] === "px" || n === 0 ? n : null;
  }

  /** `clip: rect(top, right, bottom, left)` against the border box; `auto` keeps that edge. */
  function clipBox(value: string, rect: ClipRect): ClipRect | null {
    const m = /^rect\(([^)]*)\)$/.exec(value.trim());
    if (!m) return null;
    const parts = (m[1] ?? "").split(/\s*,\s*|\s+/).filter((v) => v !== "");
    if (parts.length !== 4) return null;
    const width = rect.right - rect.left;
    const height = rect.bottom - rect.top;
    const edge = (token: string, auto: number): number | null =>
      token === "auto" ? auto : length(token, 0);
    const [t = "", r = "", b = "", l = ""] = parts;
    const top = edge(t, 0);
    const right = edge(r, width);
    const bottom = edge(b, height);
    const left = edge(l, 0);
    if (top === null || right === null || bottom === null || left === null) return null;
    return {
      left: rect.left + left,
      top: rect.top + top,
      right: rect.left + right,
      bottom: rect.top + bottom,
    };
  }

  /** A position of `at …` (two values, lengths, percentages or keywords) inside the box. */
  function position(
    tokens: readonly string[],
    width: number,
    height: number,
  ): [number, number] | null {
    const X: Record<string, number> = { left: 0, center: 0.5, right: 1 };
    const Y: Record<string, number> = { top: 0, center: 0.5, bottom: 1 };
    if (tokens.length === 0) return [width / 2, height / 2];
    let [a = "center", b = "center"] = tokens;
    if (tokens.length === 1) b = "center";
    if (a in Y && !(a in X)) [a, b] = [b, a];
    const x = a in X ? (X[a] ?? 0.5) * width : length(a, width);
    const y = b in Y ? (Y[b] ?? 0.5) * height : length(b, height);
    return x === null || y === null ? null : [x, y];
  }

  /** A radius of `circle()` or `ellipse()`; `side` is the distances to the edges on its axis. */
  function radius(token: string, basis: number, near: number, far: number): number | null {
    if (token === "closest-side") return near;
    if (token === "farthest-side") return far;
    return length(token, basis);
  }

  /**
   * The bounding box a basic shape leaves of the border box: `inset()`, `circle()`, `ellipse()`
   * and `polygon()`, with lengths and percentages. Null for `none`, a `url()` or anything else,
   * which the caller reads as no clipping.
   */
  function clipPathBox(value: string, rect: ClipRect): ClipRect | null {
    const m = /^(inset|circle|ellipse|polygon)\((.*)\)/.exec(value.trim());
    if (!m) return null;
    const kind = m[1];
    const body = (m[2] ?? "").trim();
    const width = rect.right - rect.left;
    const height = rect.bottom - rect.top;
    const at = (x0: number, y0: number, x1: number, y1: number): ClipRect => ({
      left: rect.left + Math.max(0, Math.min(x0, x1)),
      top: rect.top + Math.max(0, Math.min(y0, y1)),
      right: rect.left + Math.min(width, Math.max(x0, x1)),
      bottom: rect.top + Math.min(height, Math.max(y0, y1)),
    });
    if (kind === "inset") {
      const offsets = (body.split(/\s+round\s+/)[0] ?? "").trim().split(/\s+/);
      const [t = "0", r = t, b = t, l = r] = offsets;
      const top = length(t, height);
      const right = length(r, width);
      const bottom = length(b, height);
      const left = length(l, width);
      if (top === null || right === null || bottom === null || left === null) return null;
      if (left + right >= width || top + bottom >= height)
        return { left: rect.left, top: rect.top, right: rect.left, bottom: rect.top };
      return at(left, top, width - right, height - bottom);
    }
    if (kind === "polygon") {
      const points = body
        .replace(/^(nonzero|evenodd)\s*,\s*/, "")
        .split(",")
        .map((p) => p.trim().split(/\s+/));
      const xs: number[] = [];
      const ys: number[] = [];
      for (const [tx = "", ty = ""] of points) {
        const x = length(tx, width);
        const y = length(ty, height);
        if (x === null || y === null) return null;
        xs.push(x);
        ys.push(y);
      }
      if (xs.length === 0) return null;
      return at(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
    }
    const [shape = "", where = ""] = body.split(/\s*\bat\b\s*/);
    const centre = position(
      where.split(/\s+/).filter((v) => v !== ""),
      width,
      height,
    );
    if (!centre) return null;
    const [cx, cy] = centre;
    const nearX = Math.min(cx, width - cx);
    const farX = Math.max(cx, width - cx);
    const nearY = Math.min(cy, height - cy);
    const farY = Math.max(cy, height - cy);
    const radii = shape.split(/\s+/).filter((v) => v !== "");
    if (kind === "circle") {
      const token = radii[0] ?? "closest-side";
      const diagonal = Math.hypot(width, height) / Math.SQRT2;
      const r = radius(token, diagonal, Math.min(nearX, nearY), Math.max(farX, farY));
      if (r === null) return null;
      return at(cx - r, cy - r, cx + r, cy + r);
    }
    const rx = radius(radii[0] ?? "closest-side", width, nearX, farX);
    const ry = radius(radii[1] ?? "closest-side", height, nearY, farY);
    if (rx === null || ry === null) return null;
    return at(cx - rx, cy - ry, cx + rx, cy + ry);
  }

  return { faceCovers, clipBox, clipPathBox };
}

export type PageKit = ReturnType<typeof pageKit>;

/**
 * Runs in the browser. Self-contained: no reference to anything outside this function and the
 * helpers of `pageKit`, which it is given (`extractScript` builds the call).
 */
export function extractRegions(request: ExtractRequest, kit: PageKit): RegionExtract[] {
  const SKIP_TAGS = new Set(["script", "style", "template", "noscript", "link", "meta", "br"]);
  const NAME_FROM_CONTENT = new Set([
    "button",
    "link",
    "tab",
    "heading",
    "cell",
    "columnheader",
    "rowheader",
    "option",
    "menuitem",
    "switch",
    "checkbox",
    "radio",
  ]);
  const collapse = (s: string): string => s.replace(/\s+/g, " ").trim();

  function implicitRole(el: Element): string {
    const explicit = el.getAttribute("role");
    if (explicit) return explicit.split(/\s+/)[0] ?? "";
    const tag = el.tagName.toLowerCase();
    if (tag === "a") return el.hasAttribute("href") ? "link" : "";
    if (/^h[1-6]$/.test(tag)) return "heading";
    if (tag === "input") {
      const type = (el.getAttribute("type") ?? "text").toLowerCase();
      if (type === "button" || type === "submit" || type === "reset") return "button";
      if (type === "checkbox" || type === "radio") return type;
      return "textbox";
    }
    const map: Record<string, string> = {
      button: "button",
      textarea: "textbox",
      ul: "list",
      ol: "list",
      li: "listitem",
      nav: "navigation",
      main: "main",
      p: "paragraph",
      img: "img",
      figure: "figure",
      table: "table",
      tr: "row",
      td: "cell",
      th: "columnheader",
      form: "form",
      dialog: "dialog",
      select: "combobox",
      hr: "separator",
      pre: "",
    };
    if (tag === "section")
      return el.hasAttribute("aria-label") || el.hasAttribute("aria-labelledby") ? "region" : "";
    return map[tag] ?? "";
  }

  function accessibleName(el: Element, role: string): string {
    const label = el.getAttribute("aria-label");
    if (label) return collapse(label);
    const by = el.getAttribute("aria-labelledby");
    if (by) {
      const text = by
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent ?? "")
        .join(" ");
      if (collapse(text)) return collapse(text);
    }
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      const labels = el.labels ? [...el.labels].map((l) => l.textContent ?? "").join(" ") : "";
      if (collapse(labels)) return collapse(labels);
      if (el.placeholder) return collapse(el.placeholder);
    }
    if (el instanceof HTMLImageElement && el.alt) return collapse(el.alt);
    if (NAME_FROM_CONTENT.has(role)) {
      const text = collapse(el.textContent ?? "");
      if (text) return text;
    }
    return collapse(el.getAttribute("title") ?? "");
  }

  function lineHeightOf(cs: CSSStyleDeclaration): string {
    if (cs.lineHeight !== "normal") return cs.lineHeight;
    const probe = document.createElement("span");
    probe.textContent = "x";
    probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${cs.font};line-height:normal;font-feature-settings:${cs.fontFeatureSettings}`;
    document.body.appendChild(probe);
    const h = probe.getBoundingClientRect().height;
    probe.remove();
    return `${h}px`;
  }

  function pseudo(el: Element, which: "::before" | "::after"): string {
    const content = getComputedStyle(el, which).content;
    return content === "none" || content === "normal" ? "" : content;
  }

  const faces: FaceInfo[] = [];
  document.fonts.forEach((face) => {
    faces.push({
      family: face.family,
      weight: face.weight,
      style: face.style,
      status: face.status,
    });
  });

  /**
   * Whether the face the text is drawn in loaded: a declared face of its first family covers the
   * weight and style in use, and `document.fonts.check` says every face that font matches is
   * loaded (section 5.1). Chrome's check is true for a family with no face at all, hence both.
   */
  function fontLoaded(family: string, cs: CSSStyleDeclaration): boolean {
    if (!kit.faceCovers(faces, family, cs.fontWeight, cs.fontStyle)) return false;
    return document.fonts.check(`${cs.fontStyle} ${cs.fontWeight} 16px "${family}"`);
  }

  function firstFamily(stack: string): string {
    const first = stack.split(",")[0] ?? "";
    return first.trim().replace(/^["']|["']$/g, "");
  }

  function describe(el: Element, role: string, name: string): string {
    const tag = el.tagName.toLowerCase();
    if (role && name && name.length <= 60) return `${role} "${name}"`;
    const part = el.getAttribute("data-part");
    let label = tag;
    if (el.id) label += `#${el.id}`;
    for (const key of ["part", "context", "tool", "step", "check", "tab", "tv"]) {
      const v = el.getAttribute(`data-${key}`);
      if (v) label += `[data-${key}="${v}"]`;
    }
    if (!el.id && !part) {
      const classes = [...el.classList].filter((c) => !c.startsWith("type-")).slice(0, 2);
      if (classes.length > 0) label += `.${classes.join(".")}`;
    }
    return label;
  }

  /**
   * What is left of the border box after the viewport and every clip on the way to the document:
   * an ancestor's overflow, the `clip` of the element or an ancestor that is absolutely
   * positioned, and the `clip-path` of either (its bounding box; section 5.1).
   */
  function visibleRect(el: Element, rect: DOMRect): { width: number; height: number } {
    let box: ClipRect = {
      left: Math.max(rect.left, 0),
      top: Math.max(rect.top, 0),
      right: Math.min(rect.right, window.innerWidth),
      bottom: Math.min(rect.bottom, window.innerHeight),
    };
    const within = (c: ClipRect | null): void => {
      if (!c) return;
      box = {
        left: Math.max(box.left, c.left),
        top: Math.max(box.top, c.top),
        right: Math.min(box.right, c.right),
        bottom: Math.min(box.bottom, c.bottom),
      };
    };
    for (let n: Element | null = el; n && n !== document.documentElement; n = n.parentElement) {
      const cs = getComputedStyle(n);
      const r = n === el ? rect : n.getBoundingClientRect();
      const edges: ClipRect = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      if (n !== el && cs.overflowX !== "visible")
        within({ left: r.left, top: -Infinity, right: r.right, bottom: Infinity });
      if (n !== el && cs.overflowY !== "visible")
        within({ left: -Infinity, top: r.top, right: Infinity, bottom: r.bottom });
      if (cs.position === "absolute" || cs.position === "fixed")
        within(kit.clipBox(cs.clip, edges));
      if (cs.clipPath !== "none") within(kit.clipPathBox(cs.clipPath, edges));
    }
    return {
      width: Math.max(0, box.right - box.left),
      height: Math.max(0, box.bottom - box.top),
    };
  }

  function effective(el: Element): { opacity: number; filters: string[] } {
    let opacity = 1;
    const filters: string[] = [];
    for (let n: Element | null = el; n; n = n.parentElement) {
      const cs = getComputedStyle(n);
      opacity *= Number.parseFloat(cs.opacity);
      if (cs.filter !== "none") filters.push(cs.filter);
    }
    return { opacity, filters };
  }

  return request.regions.map((spec) => {
    const root = document.querySelector(spec.selector);
    if (!root) return { region: spec.region, found: false, elements: [], visuallyHidden: [] };
    const origin = root.getBoundingClientRect();
    const elements: ExtractedElement[] = [];
    const visuallyHidden: { label: string; text: string; listed: boolean }[] = [];
    const matchesAny = (el: Element, selectors: string[]): boolean =>
      selectors.some((s) => {
        try {
          return el.matches(s);
        } catch {
          return false;
        }
      });

    const walk = (el: Element, parent: number, isRoot: boolean): void => {
      const tag = el.tagName.toLowerCase();
      if (SKIP_TAGS.has(tag)) return;
      const cs = getComputedStyle(el);
      if (cs.display === "none") return;
      if (el.hasAttribute("inert")) return;
      const ariaHidden = el.getAttribute("aria-hidden") === "true";
      const rect = el.getBoundingClientRect();
      const visible = visibleRect(el, rect);
      const eff = effective(el);
      const role = implicitRole(el);
      const name = accessibleName(el, role);
      const directText = collapse(
        [...el.childNodes]
          .filter((n) => n.nodeType === Node.TEXT_NODE)
          .map((n) => n.textContent ?? "")
          .join(""),
      );
      const fieldText =
        el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
          ? collapse(el.value || el.placeholder)
          : "";
      const text = directText || fieldText;
      const drawn =
        isRoot ||
        (cs.visibility === "visible" &&
          rect.width * rect.height > 0 &&
          visible.width >= 2 &&
          visible.height >= 2 &&
          eff.opacity > 0);
      let index = parent;
      if (drawn) {
        const data: Record<string, string> = {};
        for (const key of ["part", "context", "tool", "step", "check", "tab", "chip-id", "tv"]) {
          const v = el.getAttribute(`data-${key}`);
          if (v !== null) data[key] = v;
        }
        const style = {} as Record<StyleProperty, string>;
        for (const p of [
          "fontFamily",
          "fontSize",
          "fontWeight",
          "letterSpacing",
          "color",
          "webkitTextFillColor",
          "backgroundColor",
          "borderTopWidth",
          "borderRightWidth",
          "borderBottomWidth",
          "borderLeftWidth",
          "borderTopColor",
          "borderRightColor",
          "borderBottomColor",
          "borderLeftColor",
          "borderTopLeftRadius",
          "borderTopRightRadius",
          "borderBottomRightRadius",
          "borderBottomLeftRadius",
          "paddingTop",
          "paddingRight",
          "paddingBottom",
          "paddingLeft",
          "rowGap",
          "columnGap",
          "transform",
        ] as const)
          style[p] = cs[p];
        style.lineHeight = lineHeightOf(cs);
        const family = firstFamily(cs.fontFamily);
        index = elements.length;
        elements.push({
          parent,
          tag,
          role: ariaHidden ? "" : role,
          ariaHidden,
          name,
          id: el.id,
          data,
          text,
          isText: text !== "",
          block: /^(block|flex|grid|list-item|table|flow-root)$/.test(cs.display),
          clips: cs.textOverflow === "ellipsis",
          cls: [...el.classList].find((c) => !c.startsWith("type-")) ?? "",
          box: isRoot
            ? {
                x: rect.x + window.scrollX,
                y: rect.y + window.scrollY,
                width: rect.width,
                height: rect.height,
              }
            : {
                x: rect.x - origin.x,
                y: rect.y - origin.y,
                width: rect.width,
                height: rect.height,
              },
          style,
          opacity: eff.opacity,
          filters: eff.filters,
          before: pseudo(el, "::before"),
          after: pseudo(el, "::after"),
          family,
          familyLoaded: text === "" || fontLoaded(family, cs),
          label: describe(el, role, name),
          waivers: spec.waivers.flatMap((s, i) => (matchesAny(el, [s]) ? [i] : [])),
          addsRole: spec.addedRoles.flatMap((s, i) => (matchesAny(el, [s]) ? [i] : [])),
          fromRun: matchesAny(el, spec.fromRun),
        });
      } else if (
        !ariaHidden &&
        cs.visibility === "visible" &&
        collapse(el.textContent ?? "") !== ""
      ) {
        // In the accessibility tree, carrying text, and not drawn: visually hidden (section 5.1).
        const inTree = rect.width * rect.height > 0 || el.children.length > 0;
        if (inTree && (visible.width < 2 || visible.height < 2 || eff.opacity === 0)) {
          const atViewportEdge =
            rect.bottom <= 0 ||
            rect.right <= 0 ||
            rect.top >= window.innerHeight ||
            rect.left >= window.innerWidth;
          if (!atViewportEdge && rect.width * rect.height > 0)
            visuallyHidden.push({
              label: describe(el, role, name),
              text: collapse(el.textContent ?? "").slice(0, 60),
              listed: matchesAny(el, spec.hidden),
            });
        }
      }
      if (tag === "svg") return;
      for (const child of el.children) walk(child, index, false);
    };
    walk(root, -1, true);
    return { region: spec.region, found: true, elements, visuallyHidden };
  });
}

/**
 * The expression the suite evaluates in a page: `extractRegions` called with the request and the
 * helpers `pageKit` returns, both sent as source.
 */
export function extractScript(request: ExtractRequest): string {
  return `(${extractRegions.toString()})(${JSON.stringify(request)}, (${pageKit.toString()})())`;
}

/**
 * Runs in the browser before `extractRegions`, on both sides. Holds every infinite animation (a
 * blink, a pulse, a sweep) at its start and finishes every finite one still running, so a reading
 * never depends on when it was taken. A paused animation (a ticket held by the state route) is
 * left as it is. Motion itself is check 5.3's. Returns how many it held.
 */
export function holdAnimations(): number {
  let held = 0;
  for (const animation of document.getAnimations()) {
    const timing = animation.effect?.getComputedTiming();
    if (!timing) continue;
    if (timing.iterations === Number.POSITIVE_INFINITY) {
      animation.pause();
      animation.currentTime = 0;
      held++;
    } else if (animation.playState === "running") animation.finish();
  }
  return held;
}

/* ------------------------------------------------------------------------------------------ */
/* Normalisation (section 5.1)                                                                  */
/* ------------------------------------------------------------------------------------------ */

/** Lengths are rounded to 0.5 px. Returns null for anything that is not a single px length. */
export function px(value: string): number | null {
  const m = /^(-?\d*\.?\d+(?:e-?\d+)?)px$/.exec(value.trim());
  if (!m) return null;
  return Math.round(Number(m[1]) * 2) / 2;
}

/**
 * The family names of the `geist` package, which `next/font` loads, against the names the boards'
 * `@font-face` gives the same two files (D-058). Compared as the board's name.
 */
export const FAMILY_ALIASES: Readonly<Record<string, string>> = {
  GeistSans: "Geist",
  GeistMono: "Geist Mono",
};

export function normaliseFamily(family: string): string {
  const bare = family.trim().replace(/^["']|["']$/g, "");
  return FAMILY_ALIASES[bare] ?? bare;
}

/** Normalises one style value for comparison: `normal` resolved, lengths rounded. */
export function normaliseStyle(property: StyleProperty, value: string): string {
  if (property === "fontFamily") return normaliseFamily(value.split(",")[0] ?? "");
  if (property === "letterSpacing" && value === "normal") return "0px";
  if ((property === "rowGap" || property === "columnGap") && value === "normal") return "0px";
  if (property === "transform") return normaliseTransform(value);
  const length = px(value);
  if (length !== null) return `${length}px`;
  return value.trim();
}

export function normaliseTransform(value: string): string {
  const v = value.trim();
  if (v === "none") return "matrix(1, 0, 0, 1, 0, 0)";
  const m = /^(matrix(?:3d)?)\(([^)]*)\)$/.exec(v);
  if (!m) return v;
  const numbers = (m[2] ?? "").split(",").map((n) => Number(n.trim()));
  const rounded = numbers.map((n) => {
    const r = Math.round(n * 100) / 100;
    return Object.is(r, -0) ? 0 : r;
  });
  return `${m[1]}(${rounded.join(", ")})`;
}

/* ------------------------------------------------------------------------------------------ */
/* Colour (section 5.1): OKLab distance at most 0.004, alpha exactly                            */
/* ------------------------------------------------------------------------------------------ */

export type Oklab = { L: number; a: number; b: number; alpha: number };

export const COLOUR_TOLERANCE = 0.004;

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function linearSrgbToOklab(r: number, g: number, b: number, alpha: number): Oklab {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    alpha,
  };
}

function number(token: string, percentScale: number): number {
  const t = token.trim();
  if (t === "none") return 0;
  if (t.endsWith("%")) return (Number(t.slice(0, -1)) / 100) * percentScale;
  return Number(t);
}

/** Parses a computed colour (`rgb()`, `rgba()`, `color(srgb …)`, `oklab()`, `oklch()`, hex, `transparent`). */
export function parseColour(value: string): Oklab | null {
  const v = value.trim().toLowerCase();
  if (v === "transparent") return { L: 0, a: 0, b: 0, alpha: 0 };
  const hex = /^#([0-9a-f]{3,8})$/.exec(v);
  if (hex) {
    const h = hex[1] ?? "";
    const full =
      h.length <= 4
        ? h
            .split("")
            .map((c) => c + c)
            .join("")
        : h;
    const channels = (full.match(/../g) ?? []).map((p) => Number.parseInt(p, 16) / 255);
    const [r = 0, g = 0, b = 0, alpha = 1] = channels;
    return linearSrgbToOklab(srgbToLinear(r), srgbToLinear(g), srgbToLinear(b), alpha);
  }
  const fn = /^([a-z]+)\((.*)\)$/.exec(v);
  if (!fn) return null;
  const name = fn[1] ?? "";
  const body = fn[2] ?? "";
  const [channelPart = "", alphaPart] = body.includes("/") ? body.split("/") : [body, undefined];
  const tokens = channelPart.split(/[\s,]+/).filter((t) => t !== "");
  if (name === "rgb" || name === "rgba") {
    const [r = "0", g = "0", b = "0", legacyAlpha] = tokens;
    const alpha = alphaPart ?? legacyAlpha;
    return linearSrgbToOklab(
      srgbToLinear(number(r, 255) / 255),
      srgbToLinear(number(g, 255) / 255),
      srgbToLinear(number(b, 255) / 255),
      alpha === undefined ? 1 : number(alpha, 1),
    );
  }
  const alpha = alphaPart === undefined ? 1 : number(alphaPart, 1);
  if (name === "color") {
    const [space, r = "0", g = "0", b = "0"] = tokens;
    if (space === "srgb")
      return linearSrgbToOklab(
        srgbToLinear(number(r, 1)),
        srgbToLinear(number(g, 1)),
        srgbToLinear(number(b, 1)),
        alpha,
      );
    if (space === "srgb-linear")
      return linearSrgbToOklab(number(r, 1), number(g, 1), number(b, 1), alpha);
    return null;
  }
  if (name === "oklab") {
    const [L = "0", a = "0", b = "0"] = tokens;
    return { L: number(L, 1), a: number(a, 0.4), b: number(b, 0.4), alpha };
  }
  if (name === "oklch") {
    const [L = "0", C = "0", H = "0"] = tokens;
    const c = number(C, 0.4);
    const h = (number(H.replace(/deg$/, ""), 1) * Math.PI) / 180;
    return { L: number(L, 1), a: c * Math.cos(h), b: c * Math.sin(h), alpha };
  }
  return null;
}

/** Euclidean distance in OKLab; alpha is compared apart from it. */
export function oklabDistance(x: Oklab, y: Oklab): number {
  return Math.hypot(x.L - y.L, x.a - y.a, x.b - y.b);
}

export function formatOklab(c: Oklab): string {
  const f = (n: number): string => (Math.round(n * 1000) / 1000).toString();
  return `oklab(${f(c.L)} ${f(c.a)} ${f(c.b)}${c.alpha === 1 ? "" : ` / ${f(c.alpha)}`})`;
}

/** Compares two computed colours: alpha exactly, as parsed, then OKLab distance. */
export function compareColours(
  board: string,
  page: string,
): { same: boolean; distance: number | null } {
  const a = parseColour(board);
  const b = parseColour(page);
  if (!a || !b) return { same: board.trim() === page.trim(), distance: null };
  if (a.alpha !== b.alpha) return { same: false, distance: oklabDistance(a, b) };
  // Fully transparent colours are the same whatever their channels.
  if (a.alpha === 0) return { same: true, distance: 0 };
  const distance = oklabDistance(a, b);
  return { same: distance <= COLOUR_TOLERANCE, distance };
}

/* ------------------------------------------------------------------------------------------ */
/* Matching (R20)                                                                               */
/* ------------------------------------------------------------------------------------------ */

/** The data attributes both sides may carry; the page side carries all of them. */
const DATA_KEYS = ["part", "context", "tool", "step", "check", "tab", "chip-id", "tv"] as const;

/** Roles whose accessible name identifies an element (matching by role and name). */
const NAMED_ROLES = new Set([
  "button",
  "link",
  "tab",
  "tabpanel",
  "textbox",
  "img",
  "region",
  "group",
  "navigation",
  "list",
  "form",
  "dialog",
]);

/**
 * The keys an element is matched by. `boardIds` maps a board id to the page key it stands for
 * (the board's v19 ids, spec 08 section 5.1), and an id both sides carry is a key of its own.
 */
export function keysOf(
  el: ExtractedElement,
  side: "board" | "page",
  boardIds: Readonly<Record<string, string>>,
): string[] {
  const keys: string[] = [];
  for (const key of DATA_KEYS) {
    const v = el.data[key];
    if (v !== undefined && v !== "") keys.push(`${key}:${v}`);
  }
  if (el.id) {
    if (side === "board") {
      const mapped = boardIds[el.id];
      if (mapped !== undefined) {
        if (mapped !== "") keys.push(mapped);
      } else keys.push(`id:${el.id}`);
    } else keys.push(`id:${el.id}`);
  }
  if (el.role && el.name && NAMED_ROLES.has(el.role)) keys.push(`name:${el.role}:${el.name}`);
  return keys;
}

export type Pair = { board: number; page: number };

export type Matching = {
  pairs: Pair[];
  unmatchedBoard: number[];
  unmatchedPage: number[];
};

function children(elements: readonly ExtractedElement[]): number[][] {
  const out: number[][] = elements.map(() => []);
  elements.forEach((el, i) => {
    if (el.parent >= 0) out[el.parent]?.push(i);
  });
  return out;
}

/** Longest common subsequence of two signature lists; returns aligned index pairs. */
export function align<T>(
  a: readonly T[],
  b: readonly T[],
  same: (x: T, y: T) => boolean = (x, y) => x === y,
): [number, number][] {
  const n = a.length;
  const m = b.length;
  const table: number[][] = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      table[i]![j] = same(a[i]!, b[j]!)
        ? table[i + 1]![j + 1]! + 1
        : Math.max(table[i + 1]![j]!, table[i]![j + 1]!);
  const out: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (same(a[i]!, b[j]!)) {
      out.push([i, j]);
      i++;
      j++;
    } else if (table[i + 1]![j]! >= table[i]![j + 1]!) i++;
    else j++;
  }
  return out;
}

/**
 * Aligns two runs of unmatched siblings: first by tag and text, so a label anchors its row; then
 * what lies between two anchors by tag; then a run of the same length on both sides, in order.
 * A run of different lengths that nothing anchors stays unmatched.
 */
export function alignSiblings(
  bc: readonly number[],
  pc: readonly number[],
  board: readonly ExtractedElement[],
  page: readonly ExtractedElement[],
  pair: (b: number, p: number) => void,
): void {
  // Two elements whose classes are both set and differ never pair: a run's JSON keys and strings
  // would trade colours. A class on one side only is allowed (v19 writes fewer classes).
  const classes = (x: ExtractedElement, y: ExtractedElement): boolean =>
    x.cls === y.cls || x.cls === "" || y.cls === "";
  // Pass 0 anchors text that is not the run's, by tag and words. Pass 1 aligns by tag and class,
  // pass 2 by tag where the classes allow it, and pass 3 pairs what is left in order when both
  // sides hold as many and every pair's classes allow it (a page heading where v19 drew a span).
  const passes: ((x: ExtractedElement, y: ExtractedElement) => boolean)[] = [
    (x, y) =>
      x.isText && !x.fromRun && y.isText && !y.fromRun && x.tag === y.tag && x.text === y.text,
    (x, y) => x.tag === y.tag && x.cls === y.cls,
    (x, y) => x.tag === y.tag && classes(x, y),
  ];
  // First, text that is not the run's and occurs once among the siblings on each side pairs
  // whatever its tag and order: v19 lays the trace totals out as names then values in spans, the
  // page as a description list of name and value pairs, and both draw the same grid.
  const once = (list: readonly number[], els: readonly ExtractedElement[]): Map<string, number> => {
    const seen = new Map<string, number>();
    const twice = new Set<string>();
    for (const i of list) {
      const el = els[i]!;
      if (!el.isText || el.fromRun) continue;
      if (seen.has(el.text)) twice.add(el.text);
      seen.set(el.text, i);
    }
    for (const t of twice) seen.delete(t);
    return seen;
  };
  const bOnce = once(bc, board);
  const pOnce = once(pc, page);
  const early = new Set<number>();
  for (const [text, b] of bOnce) {
    const p = pOnce.get(text);
    if (p === undefined || !classes(board[b]!, page[p]!)) continue;
    pair(b, p);
    early.add(b);
    early.add(-1 - p);
  }
  const run = (bs: readonly number[], ps: readonly number[], pass: number): void => {
    if (bs.length === 0 || ps.length === 0) return;
    const same = passes[pass];
    if (!same) {
      if (bs.length === ps.length && bs.every((b, k) => classes(board[b]!, page[ps[k]!]!)))
        bs.forEach((b, k) => pair(b, ps[k]!));
      return;
    }
    const anchors = align(bs, ps, (b, p) => same(board[b]!, page[p]!));
    let lb = 0;
    let lp = 0;
    for (const [ib, ip] of anchors) {
      run(bs.slice(lb, ib), ps.slice(lp, ip), pass + 1);
      pair(bs[ib]!, ps[ip]!);
      lb = ib + 1;
      lp = ip + 1;
    }
    run(bs.slice(lb), ps.slice(lp), pass + 1);
  };
  run(
    bc.filter((b) => !early.has(b)),
    pc.filter((p) => !early.has(-1 - p)),
    0,
  );
}

/**
 * Pairs the board's elements with the page's: the two roots, then every key that occurs exactly
 * once on each side, then, inside each matched parent, the children left over by position (their
 * tags aligned, and a run of children between two aligned ones paired in order when both sides
 * have the same number). Nothing is ever paired by position across the whole region.
 */
export function match(
  board: readonly ExtractedElement[],
  page: readonly ExtractedElement[],
  boardIds: Readonly<Record<string, string>>,
): Matching {
  const boardOf = new Map<number, number>();
  const pageOf = new Map<number, number>();
  const pairs: Pair[] = [];
  const pair = (b: number, p: number): void => {
    boardOf.set(p, b);
    pageOf.set(b, p);
    pairs.push({ board: b, page: p });
  };
  if (board.length === 0 || page.length === 0)
    return {
      pairs,
      unmatchedBoard: board.map((_, i) => i),
      unmatchedPage: page.map((_, i) => i),
    };
  pair(0, 0);

  const count = (
    els: readonly ExtractedElement[],
    side: "board" | "page",
  ): Map<string, number[]> => {
    const m = new Map<string, number[]>();
    els.forEach((el, i) => {
      if (i === 0) return;
      for (const k of keysOf(el, side, boardIds)) m.set(k, [...(m.get(k) ?? []), i]);
    });
    return m;
  };
  const boardKeys = count(board, "board");
  const pageKeys = count(page, "page");
  for (const [key, bs] of boardKeys) {
    const ps = pageKeys.get(key);
    if (bs.length !== 1 || ps?.length !== 1) continue;
    const b = bs[0]!;
    const p = ps[0]!;
    if (pageOf.has(b) || boardOf.has(p)) continue;
    pair(b, p);
  }

  const boardChildren = children(board);
  const pageChildren = children(page);
  const done = new Set<number>();
  for (let q = 0; q < pairs.length; q++) {
    const { board: b, page: p } = pairs[q]!;
    if (done.has(b)) continue;
    done.add(b);
    const bc = (boardChildren[b] ?? []).filter((i) => !pageOf.has(i));
    const pc = (pageChildren[p] ?? []).filter((i) => !boardOf.has(i));
    alignSiblings(bc, pc, board, page, pair);
  }
  return {
    pairs,
    unmatchedBoard: board.flatMap((_, i) => (pageOf.has(i) ? [] : [i])),
    unmatchedPage: page.flatMap((_, i) => (boardOf.has(i) ? [] : [i])),
  };
}

/* ------------------------------------------------------------------------------------------ */
/* Comparison                                                                                   */
/* ------------------------------------------------------------------------------------------ */

/** Property names a waiver may name, and the groups that stand for several. */
export const PROPERTY_GROUPS: Readonly<Record<string, readonly string[]>> = {
  box: ["x", "y", "width", "height"],
  padding: ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"],
  borderWidth: ["borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth"],
  borderColor: ["borderTopColor", "borderRightColor", "borderBottomColor", "borderLeftColor"],
  borderRadius: [
    "borderTopLeftRadius",
    "borderTopRightRadius",
    "borderBottomRightRadius",
    "borderBottomLeftRadius",
  ],
  gap: ["rowGap", "columnGap"],
};

export const COMPARED_PROPERTIES: readonly string[] = [
  "role",
  "text",
  "before",
  "after",
  "x",
  "y",
  "width",
  "height",
  ...STYLE_PROPERTIES,
  "opacity",
  "filter",
  "presence",
];

export function expandProperties(names: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const n of names) for (const p of PROPERTY_GROUPS[n] ?? [n]) out.add(p);
  return out;
}

/**
 * Whether the page's role on a pair is one the page adds where the board draws plain text (spec 08
 * section 4.3): the board's element has no role, and the page's element matches an added-role entry
 * of its region that names this role (`roles[i]` is entry i's role). A heading must also carry the
 * board's text (D-041). Every other drawn property is still compared. The entries live in the
 * manifest, scoped by region and selector (D-059); a role the page drops, two different roles, or a
 * role no entry names is a mismatch.
 */
export function pageAddsRole(
  b: ExtractedElement,
  p: ExtractedElement,
  roles: readonly string[],
): number | null {
  if (b.role !== "" || p.role === "") return null;
  if (p.role === "heading" && b.text !== p.text) return null;
  return p.addsRole.find((i) => roles[i] === p.role) ?? null;
}

export type Difference = {
  label: string;
  property: string;
  board: string;
  page: string;
  distance?: number;
};

export type WaiverMatch = { selector: string; properties: readonly string[] };

export type RegionResult = {
  differences: Difference[];
  /** Differences a waiver absorbed, with the waiver's index. */
  waived: (Difference & { waiver: number })[];
  unmatched: { board: number; page: number };
  /** Per waiver: how many compared elements its selector matched, on either side. */
  waiverElements: number[];
  /** Per added-role entry: how many drawn page elements its selector matched. */
  addedRoleElements: number[];
  /** Per added-role entry: how many pairs it excused a role difference on. */
  addedRoleUses: number[];
  fonts: string[];
};

/** Box tolerance for containers and controls (R20). */
export const BOX_TOLERANCE = 1;

const BOX_KEYS = ["x", "y", "width", "height"] as const;

function round(n: number): string {
  return (Math.round(n * 10) / 10).toString();
}

/**
 * Compares two matched elements; returns every property that differs. `roles` are the added-role
 * entries' roles of the region, by index (`pageAddsRole`).
 */
export function compareElements(
  b: ExtractedElement,
  p: ExtractedElement,
  roles: readonly string[] = [],
): Difference[] {
  const out: Difference[] = [];
  const label = p.label;
  const add = (property: string, bv: string, pv: string, distance?: number): void => {
    out.push(
      distance === undefined
        ? { label, property, board: bv, page: pv }
        : { label, property, board: bv, page: pv, distance },
    );
  };
  if (b.role !== p.role && pageAddsRole(b, p, roles) === null)
    add("role", b.role || "generic", p.role || "generic");
  const fromRun = b.fromRun || p.fromRun;
  if (!fromRun && b.text !== p.text) add("text", b.text, p.text);
  if (b.before !== p.before) add("before", b.before, p.before);
  if (b.after !== p.after) add("after", b.after, p.after);

  const text = b.isText || p.isText;
  for (const k of BOX_KEYS) {
    // Text is not compared by box: never its height, its width only where the layout fixes it,
    // and run-dependent text by neither (section 5.1).
    if (text && k === "height") continue;
    if (text && k === "width" && !(b.clips || p.clips) && (fromRun || !(b.block && p.block)))
      continue;
    const d = Math.abs(b.box[k] - p.box[k]);
    if (d > BOX_TOLERANCE + 1e-6) add(k, round(b.box[k]), round(p.box[k]));
  }

  for (const prop of STYLE_PROPERTIES) {
    if (prop.endsWith("Color") && prop.startsWith("border")) {
      const width = prop.replace("Color", "Width") as StyleProperty;
      if (px(b.style[width]) === 0 || px(p.style[width]) === 0) continue;
    }
    const bv = b.style[prop];
    const pv = p.style[prop];
    if (prop === "color" || prop === "backgroundColor" || prop.endsWith("Color")) {
      const c = compareColours(bv, pv);
      if (!c.same) {
        const pb = parseColour(bv);
        const pp = parseColour(pv);
        add(
          prop,
          pb ? formatOklab(pb) : bv,
          pp ? formatOklab(pp) : pv,
          c.distance === null ? undefined : Math.round(c.distance * 1000) / 1000,
        );
      }
      continue;
    }
    if (prop === "fontFamily") {
      const nb = normaliseFamily(b.family);
      const np = normaliseFamily(p.family);
      if (nb !== np) add(prop, nb, np);
      continue;
    }
    const nb = normaliseStyle(prop, bv);
    const np = normaliseStyle(prop, pv);
    if (nb !== np) add(prop, nb, np);
  }
  if (Math.abs(b.opacity - p.opacity) > 0.005)
    add("opacity", round(b.opacity * 100) + "%", round(p.opacity * 100) + "%");
  if (b.filters.join(" ") !== p.filters.join(" "))
    add("filter", b.filters.join(" ") || "none", p.filters.join(" ") || "none");
  return out;
}

/**
 * Compares one region: matches the two lists, compares every pair, and applies the waivers.
 * A waiver absorbs a difference when its selector matched the element on either side and it names
 * the property; an unmatched element when it names `presence`.
 */
export function compareRegion(
  board: RegionExtract,
  page: RegionExtract,
  waivers: readonly WaiverMatch[],
  boardIds: Readonly<Record<string, string>>,
  roles: readonly string[] = [],
): RegionResult {
  const waiverElements = waivers.map(() => 0);
  const fonts = new Set<string>();
  const result: RegionResult = {
    differences: [],
    waived: [],
    unmatched: { board: 0, page: 0 },
    waiverElements,
    addedRoleElements: roles.map(() => 0),
    addedRoleUses: roles.map(() => 0),
    fonts: [],
  };
  if (!board.found || !page.found) {
    result.differences.push({
      label: board.region,
      property: "presence",
      board: board.found ? "present" : "missing",
      page: page.found ? "present" : "missing",
    });
    return result;
  }
  for (const [side, list] of [
    ["board", board.elements],
    ["page", page.elements],
  ] as const) {
    for (const el of list) {
      for (const w of el.waivers) waiverElements[w] = (waiverElements[w] ?? 0) + 1;
      if (side === "page")
        for (const r of el.addsRole)
          result.addedRoleElements[r] = (result.addedRoleElements[r] ?? 0) + 1;
      if (el.isText && !el.familyLoaded) fonts.add(`${side}: ${el.family} did not load`);
    }
  }
  result.fonts = [...fonts];
  const properties = waivers.map((w) => expandProperties(w.properties));
  const absorb = (
    d: Difference,
    b: ExtractedElement | undefined,
    p: ExtractedElement | undefined,
  ): boolean => {
    const candidates = new Set([...(b?.waivers ?? []), ...(p?.waivers ?? [])]);
    for (const w of candidates)
      if (properties[w]?.has(d.property)) {
        result.waived.push({ ...d, waiver: w });
        return true;
      }
    result.differences.push(d);
    return false;
  };

  const m = match(board.elements, page.elements, boardIds);
  for (const { board: bi, page: pi } of m.pairs) {
    const b = board.elements[bi]!;
    const p = page.elements[pi]!;
    const added = b.role === p.role ? null : pageAddsRole(b, p, roles);
    if (added !== null) result.addedRoleUses[added] = (result.addedRoleUses[added] ?? 0) + 1;
    for (const d of compareElements(b, p, roles)) absorb(d, b, p);
  }
  for (const bi of m.unmatchedBoard) {
    const b = board.elements[bi]!;
    const d = { label: b.label, property: "presence", board: "drawn", page: "unmatched" };
    if (!absorb(d, b, undefined)) result.unmatched.board++;
  }
  for (const pi of m.unmatchedPage) {
    const p = page.elements[pi]!;
    const d = { label: p.label, property: "presence", board: "unmatched", page: "drawn" };
    if (!absorb(d, undefined, p)) result.unmatched.page++;
  }
  return result;
}

/** One failure line, board value first (spec 08 section 6). */
export function formatDifference(prefix: string, d: Difference): string {
  const distance = d.distance === undefined ? "" : `  distance ${d.distance}`;
  return `${prefix}  ${d.label}  ${d.property} ${d.board || "∅"} → ${d.page || "∅"}${distance}`;
}
