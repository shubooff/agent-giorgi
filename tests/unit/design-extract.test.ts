// The design suite's pure half (spec 08 section 5.1, D-058): normalisation, colour distance,
// matching, the comparison of a pair, waivers and the stale-waiver check. The in-page half runs
// in Playwright (`pnpm test:design`).
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  COLOUR_TOLERANCE,
  STYLE_PROPERTIES,
  align,
  compareColours,
  compareElements,
  compareRegion,
  expandProperties,
  match,
  normaliseFamily,
  normaliseStyle,
  normaliseTransform,
  oklabDistance,
  pageKit,
  parseColour,
  px,
  type ClipRect,
  type ExtractedElement,
  type FaceInfo,
  type RegionExtract,
  type StyleProperty,
} from "../../design/extract.ts";
import { boards, type Board, type Region } from "../../design/manifest.ts";
import {
  AXE_OUT_OF_VIEW,
  axeFindings,
  checkWaivers,
  compareBoardRegion,
  contrastWaivers,
  describeAxeNodes,
  messageKeyOf,
  outOfViewStyle,
  planBoard,
  waiversAt,
  type AxeNodeInfo,
  type AxeNodeLite,
  type AxeResultLite,
} from "../design/board.ts";

function style(over: Partial<Record<StyleProperty, string>> = {}): Record<StyleProperty, string> {
  const base = Object.fromEntries(STYLE_PROPERTIES.map((p) => [p, "0px"])) as Record<
    StyleProperty,
    string
  >;
  return {
    ...base,
    fontFamily: "Geist",
    fontSize: "14px",
    fontWeight: "400",
    lineHeight: "20px",
    letterSpacing: "normal",
    color: "rgb(240, 240, 240)",
    backgroundColor: "rgba(0, 0, 0, 0)",
    transform: "none",
    ...over,
  };
}

function el(over: Partial<ExtractedElement> = {}): ExtractedElement {
  return {
    parent: 0,
    tag: "div",
    role: "",
    ariaHidden: false,
    name: "",
    id: "",
    data: {},
    text: "",
    isText: false,
    block: true,
    clips: false,
    cls: "",
    box: { x: 0, y: 0, width: 100, height: 20 },
    style: style(),
    opacity: 1,
    filters: [],
    before: "",
    after: "",
    family: "Geist",
    familyLoaded: true,
    label: over.tag ?? "div",
    waivers: [],
    addsRole: [],
    fromRun: false,
    ...over,
  };
}

const root = (): ExtractedElement => el({ parent: -1, label: "root" });

function region(
  elements: ExtractedElement[],
  visuallyHidden: RegionExtract["visuallyHidden"] = [],
): RegionExtract {
  return { region: "drawer", found: true, elements, visuallyHidden };
}

describe("normalisation", () => {
  it("rounds lengths to half a pixel", () => {
    expect(px("10.26px")).toBe(10.5);
    expect(px("10.2px")).toBe(10);
    expect(px("auto")).toBeNull();
  });

  it("resolves normal spacing and gaps to 0px", () => {
    expect(normaliseStyle("letterSpacing", "normal")).toBe("0px");
    expect(normaliseStyle("rowGap", "normal")).toBe("0px");
    expect(normaliseStyle("columnGap", "normal")).toBe("0px");
    expect(normaliseStyle("paddingLeft", "6.2px")).toBe(normaliseStyle("paddingLeft", "6px"));
  });

  it("compares the first family, with next/font's names for Geist", () => {
    expect(normaliseStyle("fontFamily", '"GeistMono", ui-monospace, monospace')).toBe("Geist Mono");
    expect(normaliseFamily("GeistSans")).toBe("Geist");
    expect(normaliseFamily("Geist")).toBe("Geist");
  });

  it("writes transform none as the identity matrix", () => {
    expect(normaliseTransform("none")).toBe(normaliseTransform("matrix(1, 0, 0, 1, 0, 0)"));
    expect(normaliseTransform("matrix(1, 0, 0, 1, 0, 326)")).not.toBe(
      normaliseTransform("matrix(1, 0, 0, 1, 0, 322)"),
    );
  });
});

describe("colour", () => {
  it("reads hex, rgb, modern rgb, oklab and oklch as the same colour", () => {
    const hex = parseColour("#646567");
    const rgb = parseColour("rgb(100, 101, 103)");
    const modern = parseColour("rgb(100 101 103 / 1)");
    expect(hex && rgb && modern).toBeTruthy();
    if (!hex || !rgb || !modern) return;
    expect(oklabDistance(hex, rgb)).toBeLessThan(1e-6);
    expect(oklabDistance(hex, modern)).toBeLessThan(1e-6);
    const ok = parseColour(`oklab(${hex.L} ${hex.a} ${hex.b})`);
    expect(ok && oklabDistance(hex, ok)).toBeLessThan(1e-6);
  });

  it("allows one 8-bit step and no more", () => {
    expect(compareColours("rgb(100, 101, 103)", "rgb(101, 101, 103)").same).toBe(true);
    const far = compareColours("rgb(100, 101, 103)", "rgb(110, 101, 103)");
    expect(far.same).toBe(false);
    expect(far.distance).toBeGreaterThan(COLOUR_TOLERANCE);
  });

  it("compares alpha exactly, and any two transparent colours as equal", () => {
    expect(compareColours("rgba(10, 10, 10, 0.5)", "rgba(10, 10, 10, 0.51)").same).toBe(false);
    expect(compareColours("transparent", "rgba(255, 0, 0, 0)").same).toBe(true);
  });

  it("compares alpha without rounding it first (review of b-12, finding 6)", () => {
    expect(compareColours("rgba(10, 10, 10, 0.5)", "rgba(10, 10, 10, 0.5004)").same).toBe(false);
    expect(compareColours("rgb(10 10 10 / 0.0004)", "transparent").same).toBe(false);
    expect(compareColours("rgba(10, 10, 10, 0.6)", "rgb(10 10 10 / 60%)").same).toBe(true);
  });
});

describe("matching", () => {
  it("aligns two sequences by the longest common subsequence", () => {
    expect(align(["a", "b", "c", "d"], ["a", "c", "d", "e"])).toEqual([
      [0, 0],
      [2, 1],
      [3, 2],
    ]);
  });

  it("pairs by data attribute, by a mapped board id, and by role and name", () => {
    const board = [
      root(),
      el({ id: "ver", text: "v1", isText: true }),
      el({ tag: "button", role: "button", name: "Copy" }),
    ];
    const page = [
      root(),
      el({ tag: "button", role: "button", name: "Copy" }),
      el({ data: { part: "version" }, text: "untagged", isText: true }),
    ];
    const m = match(board, page, { ver: "part:version" });
    expect(m.pairs).toContainEqual({ board: 1, page: 2 });
    expect(m.pairs).toContainEqual({ board: 2, page: 1 });
    expect(m.unmatchedBoard).toEqual([]);
  });

  it("never pairs two siblings whose classes differ (a run's JSON keys and strings)", () => {
    const span = (cls: string, text: string): ExtractedElement =>
      el({ tag: "span", cls, text, isText: true, fromRun: true });
    const board = [
      root(),
      span("k", '"seq"'),
      span("n", "19"),
      span("k", '"type"'),
      span("s", '"block"'),
    ];
    const page = [root(), span("k", '"seq"'), span("n", "21"), span("k", '"type"'), span("n", "4")];
    const m = match(board, page, {});
    for (const { board: b, page: p } of m.pairs) expect(board[b]!.cls).toBe(page[p]!.cls);
    expect(m.unmatchedBoard).toEqual([4]);
    expect(m.unmatchedPage).toEqual([4]);
  });

  it("pairs text that occurs once on each side whatever its order (names then values, or pairs)", () => {
    const t = (tag: string, text: string): ExtractedElement => el({ tag, text, isText: true });
    const board = [
      root(),
      t("span", "steps"),
      t("span", "total"),
      t("span", "3"),
      t("span", "6080"),
    ];
    const page = [root(), t("dt", "steps"), t("dd", "3"), t("dt", "total"), t("dd", "6080")];
    const m = match(board, page, {});
    for (const { board: b, page: p } of m.pairs) expect(board[b]!.text).toBe(page[p]!.text);
    expect(m.unmatchedBoard).toEqual([]);
  });
});

describe("comparing a pair", () => {
  it("reports a role the page adds only where a decision allows it", () => {
    const heading = compareElements(
      el({ text: "Context", isText: true }),
      el({ tag: "h2", role: "heading", text: "Context", isText: true, addsRole: [0] }),
      ["heading"],
    );
    expect(heading.map((d) => d.property)).not.toContain("role");
    const link = compareElements(el({ tag: "span" }), el({ tag: "a", role: "link" }));
    expect(link.map((d) => d.property)).toContain("role");
  });

  it("excuses an added role only on the elements its entry names (review of b-12, finding 4)", () => {
    const bar = (addsRole: number[]): ExtractedElement =>
      el({ role: "img", name: "#1 get_roles", addsRole });
    // An entry for img that this element matches: excused.
    expect(compareElements(el(), bar([0]), ["img"]).map((d) => d.property)).not.toContain("role");
    // The same role on an element no entry names (role="img" on a context row): a mismatch.
    expect(compareElements(el(), bar([]), ["img"]).map((d) => d.property)).toContain("role");
    // An entry the element matches that names another role: a mismatch.
    expect(compareElements(el(), bar([0]), ["group"]).map((d) => d.property)).toContain("role");
    // A heading must carry the board's text.
    const other = compareElements(
      el({ text: "Tools", isText: true }),
      el({ tag: "h2", role: "heading", text: "Context", isText: true, addsRole: [0] }),
      ["heading"],
    );
    expect(other.map((d) => d.property)).toContain("role");
  });

  it("compares run text by its style only, and a clipped label's box by the layout", () => {
    const b = el({
      text: "#1",
      isText: true,
      fromRun: true,
      clips: true,
      box: { x: 0, y: 0, width: 12, height: 18 },
    });
    const p = el({
      text: "#1 get_roles",
      isText: true,
      fromRun: true,
      clips: true,
      box: { x: 0, y: 0, width: 4.6, height: 18 },
    });
    const properties = compareElements(b, p).map((d) => d.property);
    expect(properties).not.toContain("text");
    expect(properties).toContain("width");
    const chip = compareElements(
      el({
        text: "r-lead",
        isText: true,
        fromRun: true,
        box: { x: 0, y: 0, width: 54.8, height: 16 },
      }),
      el({
        text: "role-tech-lead",
        isText: true,
        fromRun: true,
        box: { x: 0, y: 0, width: 109.2, height: 16 },
      }),
    );
    expect(chip).toEqual([]);
  });

  it("never compares a text element's height, nor the colour of a border side 0 px wide", () => {
    const b = el({
      text: "a",
      isText: true,
      box: { x: 0, y: 0, width: 100, height: 20 },
      style: style({ borderTopColor: "rgb(255, 0, 0)" }),
    });
    const p = el({
      text: "a",
      isText: true,
      box: { x: 0, y: 0, width: 100, height: 26 },
      style: style({ borderTopColor: "rgb(0, 0, 255)" }),
    });
    expect(compareElements(b, p)).toEqual([]);
  });

  it("compares a word's painted fill as a colour, apart from its colour (review of b-14, finding 2)", () => {
    // Behind the open drawer a word keeps its colour and recedes by its fill (D-062).
    const b = el({
      style: style({ color: "rgb(243, 244, 246)", webkitTextFillColor: "rgb(125, 133, 144)" }),
    });
    const same = el({
      style: style({
        color: "rgb(243, 244, 246)",
        webkitTextFillColor: "color(srgb 0.490196 0.521569 0.564706)",
      }),
    });
    expect(compareElements(b, same)).toEqual([]);
    const p = el({
      style: style({ color: "rgb(243, 244, 246)", webkitTextFillColor: "rgb(243, 244, 246)" }),
    });
    expect(compareElements(b, p).map((x) => x.property)).toEqual(["webkitTextFillColor"]);
  });

  it("holds boxes to one pixel and compares effective opacity", () => {
    const b = el({ box: { x: 10, y: 0, width: 100, height: 20 }, opacity: 0.5 });
    expect(
      compareElements(b, el({ box: { x: 11, y: 0, width: 100, height: 20 }, opacity: 0.5 })),
    ).toEqual([]);
    const d = compareElements(b, el({ box: { x: 12, y: 0, width: 100, height: 20 }, opacity: 1 }));
    expect(d.map((x) => x.property)).toEqual(["x", "opacity"]);
  });
});

describe("a region", () => {
  it("lets a waiver absorb the properties it names, on either side, and counts what it matched", () => {
    const board = [
      root(),
      el({ text: "v1", isText: true, data: { part: "version" }, waivers: [0] }),
    ];
    const page = [
      root(),
      el({ text: "untagged", isText: true, data: { part: "version" }, waivers: [0] }),
    ];
    const waived = compareRegion(
      region(board),
      region(page),
      [{ selector: "x", properties: ["text"] }],
      {},
    );
    expect(waived.differences).toEqual([]);
    expect(waived.waived).toHaveLength(1);
    expect(waived.waiverElements).toEqual([2]);
    const notWaived = compareRegion(
      region(board),
      region(page),
      [{ selector: "x", properties: ["width"] }],
      {},
    );
    expect(notWaived.differences.map((d) => d.property)).toEqual(["text"]);
  });

  it("reports unmatched elements per side, and a font that did not load", () => {
    const board = [root(), el({ tag: "p", text: "only here", isText: true, cls: "a" })];
    const page = [
      root(),
      el({ tag: "p", text: "elsewhere", isText: true, cls: "b", familyLoaded: false }),
    ];
    const result = compareRegion(region(board), region(page), [], {});
    expect(result.unmatched).toEqual({ board: 1, page: 1 });
    expect(result.fonts).toEqual(["page: Geist did not load"]);
  });

  it("expands a group of properties", () => {
    expect([...expandProperties(["padding", "y"])]).toEqual([
      "paddingTop",
      "paddingRight",
      "paddingBottom",
      "paddingLeft",
      "y",
    ]);
  });
});

describe("the manifest's waivers", () => {
  it("every waiver carries a match the suite can apply", () => {
    for (const board of boards)
      for (const w of board.waived) {
        expect(w.match, `${board.id}: ${w.element}`).toBeDefined();
        for (const p of w.match?.properties ?? [])
          expect([...expandProperties([p])].length, `${board.id}: ${p}`).toBeGreaterThan(0);
      }
  });

  it("applies a waiver only at the widths it names", () => {
    const at = (id: string): Board => {
      const b = boards.find((x) => x.id === id);
      if (!b) throw new Error(id);
      return b;
    };
    const who = (b: Board) => waiversAt(b).some(({ waiver }) => waiver.match?.selector === ".who");
    expect(who(at("idle@1440"))).toBe(true);
    expect(who(at("idle@820"))).toBe(false);
  });

  it("fails a stale waiver, one without a match, and one that absorbs nothing (review of b-12, ruling a)", () => {
    const base = boards.find((b) => b.id === "answer@1440");
    if (!base) throw new Error("answer@1440");
    const drawer = base.regions.find((r) => r.region === "drawer");
    if (!drawer) throw new Error("drawer");
    const board: Board = {
      ...base,
      regions: [drawer],
      waived: [
        {
          region: "drawer",
          element: "stale",
          property: "height",
          reason: "r",
          approvedBy: "a",
          approvedOn: "d",
          match: { selector: ".nothing", properties: ["height"] },
        },
        {
          region: "drawer",
          element: "quiet",
          property: "height",
          reason: "r",
          approvedBy: "a",
          approvedOn: "d",
          match: { selector: ".x", properties: ["height"] },
        },
        {
          region: "drawer",
          element: "unreadable",
          property: "height",
          reason: "r",
          approvedBy: "a",
          approvedOn: "d",
        },
      ],
    };
    const elements = [root(), el({ waivers: [1] })];
    const report = compareBoardRegion(
      board,
      drawer,
      { board: [region(elements)], page: [region(elements)] },
      0,
    );
    const { failures } = checkWaivers(board, [report]);
    expect(failures).toHaveLength(3);
    expect(failures[0]).toContain("is stale");
    expect(failures[1]).toContain("matches 2 elements and absorbs no difference");
    expect(failures[2]).toContain("has no match");
  });

  it("fails an added role that matches nothing on a board, or excuses nothing there", () => {
    const base = boards.find((b) => b.id === "answer@1440");
    const timeline = base?.regions.find((r) => r.region === "timeline");
    if (!base || !timeline) throw new Error("answer@1440");
    const table = [
      { region: "timeline" as const, selector: ".a", role: "img", reason: "used" },
      { region: "timeline" as const, selector: ".b", role: "img", reason: "stale" },
      { region: "timeline" as const, selector: ".c", role: "figure", reason: "unused" },
      {
        region: "timeline" as const,
        selector: ".d",
        role: "img",
        reason: "r",
        states: ["idle" as const],
      },
    ];
    const board = [root(), el({ tag: "div" }), el({ tag: "div", cls: "c" })];
    const page = [
      root(),
      el({ tag: "div", role: "img", addsRole: [0] }),
      el({ tag: "div", cls: "c", addsRole: [2] }),
    ];
    const report = compareBoardRegion(
      { ...base, regions: [timeline], waived: [] },
      timeline,
      { board: [region(board)], page: [region(page)] },
      0,
      table,
    );
    expect(report.failures).toEqual([]);
    const { failures } = checkWaivers(
      { ...base, regions: [timeline], waived: [] },
      [report],
      table,
    );
    expect(failures).toHaveLength(2);
    expect(failures[0]).toContain('added role 1 (img on ".b")  is stale');
    expect(failures[1]).toContain(
      'added role 2 (figure on ".c")  matches 1 elements and excuses no role',
    );
  });

  it("fails a visually hidden page element the region does not list", () => {
    const base = boards.find((b) => b.id === "answer@1440");
    const drawer = base?.regions.find((r) => r.region === "drawer");
    if (!base || !drawer) throw new Error("answer@1440");
    const elements = [root()];
    const report = compareBoardRegion(
      base,
      drawer,
      {
        board: [region(elements)],
        page: [
          region(elements, [
            { label: "span.sr", text: "hidden", listed: false },
            { label: "h3", text: "listed", listed: true },
          ]),
        ],
      },
      0,
    );
    expect(report.failures.filter((f) => f.includes("visually hidden"))).toHaveLength(1);
  });
});

describe("the tests a board runs", () => {
  const board = boards.find((b) => b.id === "running@390");
  if (!board) throw new Error("running@390");
  // Two of the board's regions made to wait for made-up issues, so the plan is tested whatever the
  // manifest waits for today (#176 and #177 each removed their own).
  const WAITS: Partial<Record<Region["region"], number>> = { timeline: 901, tools: 902 };
  const regions = board.regions.map((region): Region => {
    const issue = WAITS[region.region];
    if (issue === undefined) return region;
    if (region.status !== "enforced") throw new Error(`${region.region} is not enforced`);
    return { ...region, axeExpectedFail: issue };
  });
  const plan = planBoard(regions);

  it("enforces check 5.1 on a region whose axe run waits for an issue (review of b-12, finding 1)", () => {
    for (const name of ["timeline", "tools"]) {
      const test = plan.find((t) => t.kind === "region" && t.region.region === name);
      expect(test, name).toMatchObject({ kind: "region", expectFail: null, withAxe: false });
    }
  });

  it("runs axe over such a region alone, as the one test expected to fail", () => {
    const waiting = plan.filter((t) => t.kind === "axe" && t.expectFail !== null);
    expect(
      waiting.map((t) => (t.kind === "axe" ? [t.regions.map((r) => r.region), t.expectFail] : [])),
    ).toEqual([
      [["timeline"], 901],
      [["tools"], 902],
    ]);
    const boardAxe = plan.find((t) => t.kind === "axe" && t.expectFail === null);
    expect(boardAxe?.kind === "axe" ? boardAxe.regions.map((r) => r.region) : []).toEqual([
      "top-bar",
      "context",
      "ask",
      "gate",
      "agent",
      "drawer",
    ]);
  });

  it("puts a region that waits for nothing in the board's one axe run", () => {
    const [timeline] = planBoard(board.regions.filter((r) => r.region === "timeline"));
    expect(timeline).toMatchObject({ kind: "region", expectFail: null });
    expect(
      planBoard(board.regions)
        .filter((t) => t.kind === "axe" && t.expectFail === null)
        .flatMap((t) => (t.kind === "axe" ? t.regions.map((r) => r.region) : [])),
    ).toContain("timeline");
  });

  it("keeps an unbuilt region's checks in one test expected to fail (spec 08 section 4.2)", () => {
    const unbuilt = { ...board.regions[0]!, status: "expected-fail" as const, issue: 999 };
    const [test] = planBoard([unbuilt]);
    expect(test).toMatchObject({ kind: "region", withAxe: true, expectFail: 999 });
  });
});

describe("the helpers the in-page half is given (review of b-12, finding 6)", () => {
  const kit = pageKit();
  const box: ClipRect = { left: 10, top: 20, right: 110, bottom: 60 };
  const area = (c: ClipRect | null): number | null =>
    c === null ? null : Math.max(0, c.right - c.left) * Math.max(0, c.bottom - c.top);

  it("needs a loaded face for the weight and style in use, not the family's name", () => {
    const faces: FaceInfo[] = [
      { family: '"Probe"', weight: "400", style: "normal", status: "loaded" },
      { family: "Probe", weight: "700", style: "normal", status: "error" },
      { family: "Range", weight: "100 900", style: "normal", status: "loaded" },
      { family: "Range", weight: "bold", style: "italic", status: "unloaded" },
    ];
    expect(kit.faceCovers(faces, "Probe", "400", "normal")).toBe(true);
    expect(kit.faceCovers(faces, "Probe", "700", "normal")).toBe(false);
    expect(kit.faceCovers(faces, "Probe", "400", "italic")).toBe(false);
    expect(kit.faceCovers(faces, "Range", "650", "normal")).toBe(true);
    expect(kit.faceCovers(faces, "Range", "700", "italic")).toBe(false);
    expect(kit.faceCovers(faces, "Absent", "400", "normal")).toBe(false);
  });

  it("reads what a clip-path leaves of the border box", () => {
    expect(area(kit.clipPathBox("inset(50%)", box))).toBe(0);
    expect(kit.clipPathBox("inset(5px 10px)", box)).toEqual({
      left: 20,
      top: 25,
      right: 100,
      bottom: 55,
    });
    expect(kit.clipPathBox("inset(0px 0px 0px 0px round 4px)", box)).toEqual(box);
    expect(kit.clipPathBox("circle(10px at 50% 50%)", box)).toEqual({
      left: 50,
      top: 30,
      right: 70,
      bottom: 50,
    });
    expect(kit.clipPathBox("ellipse(25% 50% at left top)", box)).toEqual({
      left: 10,
      top: 20,
      right: 35,
      bottom: 40,
    });
    expect(kit.clipPathBox("polygon(0% 0%, 50% 0%, 50% 50%)", box)).toEqual({
      left: 10,
      top: 20,
      right: 60,
      bottom: 40,
    });
    expect(kit.clipPathBox("none", box)).toBeNull();
    expect(kit.clipPathBox('url("#mask")', box)).toBeNull();
  });

  it("reads what a clip rect leaves of the border box, auto keeping its edge", () => {
    expect(area(kit.clipBox("rect(0px, 0px, 0px, 0px)", box))).toBe(0);
    expect(kit.clipBox("rect(auto, auto, auto, auto)", box)).toEqual(box);
    expect(kit.clipBox("rect(1px 5px 6px 2px)", box)).toEqual({
      left: 12,
      top: 21,
      right: 15,
      bottom: 26,
    });
    expect(kit.clipBox("auto", box)).toBeNull();
  });
});

describe("axe measures contrast in the columns (#181, D-063)", () => {
  const base = boards.find((b) => b.id === "idle@1440");
  if (!base) throw new Error("idle@1440");
  const tools = base.regions.find((r) => r.region === "tools");
  const drawer = base.regions.find((r) => r.region === "drawer");
  if (!tools || !drawer) throw new Error("idle@1440 regions");
  const waiver = (
    region: Region["region"],
    selector: string,
    properties = ["color-contrast"],
    messageKeys: readonly string[] | undefined = properties.includes("color-contrast")
      ? ["nonBmp"]
      : undefined,
  ) => ({
    region,
    element: selector,
    property: properties.join(),
    reason: "r",
    approvedBy: "a",
    approvedOn: "d",
    match: { selector, properties, ...(messageKeys === undefined ? {} : { messageKeys }) },
  });
  // A board with two contrast waivers (index 0 on the tools, 1 on the drawer) and one that is not.
  const board: Board = {
    ...base,
    regions: [tools, drawer],
    waived: [
      waiver("tools", ".glyph"),
      waiver("drawer", ".dtog"),
      waiver("tools", ".x", ["height"]),
    ],
  };
  const node = (target: string, messageKey?: string): AxeNodeLite => ({
    target: [target],
    any: messageKey === undefined ? [] : [{ data: { messageKey, fgColor: "#fff" } }],
    all: [],
    none: [],
  });
  const result = (over: Partial<AxeResultLite>): AxeResultLite => ({
    passes: [],
    violations: [],
    incomplete: [],
    ...over,
  });
  const at = (entries: Record<string, Partial<AxeNodeInfo>>): ReadonlyMap<string, AxeNodeInfo> =>
    new Map(
      Object.entries(entries).map(([t, i]) => [
        t,
        { region: null, waivers: [], coveredBy: null, ...i },
      ]),
    );

  it("takes the wire layer and the tickets out of axe's view, each with its reason", () => {
    const selectors = AXE_OUT_OF_VIEW.map((n) => n.selector);
    expect(selectors).toEqual(expect.arrayContaining([".wires", ".tickets"]));
    for (const n of AXE_OUT_OF_VIEW) expect(n.reason.length, n.selector).toBeGreaterThan(20);
    const style = outOfViewStyle();
    for (const selector of selectors) expect(style).toContain(selector);
    expect(style).toMatch(/\{ display: none !important; \}$/);
    expect(outOfViewStyle([])).toBe("");
  });

  it("fails an incomplete colour-contrast node, naming it and axe's messageKey", () => {
    const outcome = axeFindings(
      board,
      [tools],
      result({
        incomplete: [{ id: "color-contrast", impact: "serious", nodes: [node(".t", "bgOverlap")] }],
      }),
      at({ ".t": { region: "tools" } }),
    );
    expect(outcome.failures).toEqual([
      "idle@1440 · axe  color-contrast incomplete (bgOverlap)  .t  in tools  axe measured no contrast",
    ]);
  });

  it("fails one it cannot place in the page, and one with no messageKey", () => {
    const outcome = axeFindings(
      board,
      [tools],
      result({
        incomplete: [
          {
            id: "color-contrast",
            nodes: [{ ...node("iframe"), target: ["iframe", ".inner"] }, node(".u")],
          },
        ],
      }),
      new Map(),
    );
    expect(outcome.failures).toHaveLength(2);
    expect(outcome.failures[0]).toContain("incomplete (unknown)  iframe .inner");
    expect(outcome.failures[1]).toContain("incomplete (unknown)  .u  axe");
  });

  it("leaves other rules' incomplete results alone, and fails serious and critical violations only", () => {
    const outcome = axeFindings(
      board,
      [tools],
      result({
        incomplete: [{ id: "label-content-name-mismatch", nodes: [node(".a")] }],
        violations: [
          { id: "color-contrast", impact: "serious", nodes: [node(".b")] },
          { id: "region", impact: "moderate", nodes: [node(".c")] },
          { id: "button-name", impact: "critical", nodes: [node(".d")] },
        ],
      }),
      new Map(),
    );
    expect(outcome.failures).toEqual([
      "idle@1440 · axe  color-contrast (serious)  .b",
      "idle@1440 · axe  button-name (critical)  .d",
    ]);
  });

  it("does not fail text another region's opaque element covers, and counts it", () => {
    const outcome = axeFindings(
      board,
      [tools],
      result({ incomplete: [{ id: "color-contrast", nodes: [node(".t", "bgOverlap")] }] }),
      at({ ".t": { region: "tools", coveredBy: "drawer" } }),
    );
    expect(outcome.failures).toEqual([]);
    expect(outcome.summary).toContain(
      "1 incomplete (1 covered by another region, 0 waived, 0 failing)",
    );
  });

  it("lets a contrast waiver of the node's own region absorb it, and records the use", () => {
    expect(contrastWaivers(board, [tools, drawer]).map((w) => w.index)).toEqual([0, 1]);
    const outcome = axeFindings(
      board,
      [tools, drawer],
      result({
        incomplete: [
          {
            id: "color-contrast",
            nodes: [node(".glyph", "nonBmp"), node(".dtog", "nonBmp"), node(".other", "nonBmp")],
          },
        ],
      }),
      // `waivers` index the selectors given to the page: contrastWaivers' order, 0 tools, 1 drawer.
      at({
        ".glyph": { region: "tools", waivers: [0] },
        // The drawer's waiver matches this node, but it lies in the tools: not absorbed.
        ".other": { region: "tools", waivers: [1] },
        ".dtog": { region: "drawer", waivers: [1] },
      }),
    );
    expect(outcome.failures).toEqual([
      "idle@1440 · axe  color-contrast incomplete (nonBmp)  .other  in tools  axe measured no contrast",
    ]);
    expect([...outcome.absorbed]).toEqual([
      [0, 1],
      [1, 1],
    ]);
    expect(outcome.summary).toContain(
      "3 incomplete (0 covered by another region, 2 waived, 1 failing)",
    );
  });

  it("lets a contrast waiver absorb only the messageKeys it names (review of b-14, finding 4)", () => {
    const outcome = axeFindings(
      board,
      [tools, drawer],
      result({
        incomplete: [
          {
            id: "color-contrast",
            nodes: [node(".glyph", "nonBmp"), node(".glyph2", "bgOverlap"), node(".glyph3")],
          },
        ],
      }),
      at({
        ".glyph": { region: "tools", waivers: [0] },
        ".glyph2": { region: "tools", waivers: [0] },
        ".glyph3": { region: "tools", waivers: [0] },
      }),
    );
    expect(outcome.failures).toEqual([
      "idle@1440 · axe  color-contrast incomplete (bgOverlap)  .glyph2  in tools  axe measured no contrast",
      "idle@1440 · axe  color-contrast incomplete (unknown)  .glyph3  in tools  axe measured no contrast",
    ]);
    expect([...outcome.absorbed]).toEqual([[0, 1]]);
  });

  it("fails a contrast waiver that names no messageKey (review of b-14, finding 4)", () => {
    const loose: Board = {
      ...board,
      waived: [waiver("tools", ".glyph", ["color-contrast"], []), board.waived[1]!],
    };
    const elements = [root(), el({ waivers: [0, 1] })];
    const reports = [tools, drawer].map((r) =>
      compareBoardRegion(loose, r, { board: [region(elements)], page: [region(elements)] }, 0),
    );
    const outcome = checkWaivers(
      loose,
      reports,
      [],
      new Map([
        [0, 1],
        [1, 1],
      ]),
    );
    expect(outcome.failures).toHaveLength(1);
    expect(outcome.failures[0]).toContain("waiver 0 (.glyph, color-contrast)");
    expect(outcome.failures[0]).toContain("names no messageKey");
  });

  it("the manifest's contrast waivers each name their reasons, the open pane's elmPartiallyObscuring alone", () => {
    const contrast = boards.flatMap((b) =>
      b.waived.filter((w) => w.match?.properties.includes("color-contrast")),
    );
    expect(contrast.length).toBeGreaterThan(0);
    for (const w of contrast) expect(w.match?.messageKeys?.length, w.element).toBeGreaterThan(0);
    const pane = contrast.find((w) => w.match?.selector === '[role="tabpanel"] :is(p, h3)');
    expect(pane?.match?.messageKeys).toEqual(["elmPartiallyObscuring"]);
    const toggle = contrast.find((w) => w.match?.selector === ".dtog");
    expect(toggle?.match?.messageKeys).toEqual(["nonBmp"]);
  });

  it("prints what axe measured of contrast, passes and violations counted by node", () => {
    const outcome = axeFindings(
      board,
      [tools, drawer],
      result({
        passes: [
          { id: "color-contrast", nodes: [node(".a"), node(".b")] },
          { id: "region", nodes: [node(".c")] },
        ],
        violations: [{ id: "color-contrast", impact: "serious", nodes: [node(".d")] }],
      }),
      new Map(),
    );
    expect(outcome.summary).toBe(
      "idle@1440 · axe  color-contrast over tools, drawer: 2 passed, 1 failed, 0 incomplete (0 covered by another region, 0 waived, 0 failing)",
    );
  });

  it("reads the messageKey from any of a node's checks", () => {
    expect(
      messageKeyOf({
        target: [".a"],
        any: [],
        all: [{ data: { messageKey: "pseudoContent" } }],
        none: [],
      }),
    ).toBe("pseudoContent");
    expect(messageKeyOf({ target: [".a"], any: [{ data: null }], all: [], none: [] })).toBe(
      "unknown",
    );
  });

  it("fails a contrast waiver that absorbs no incomplete node, as any unused waiver (D-059)", () => {
    const elements = [root(), el({ waivers: [0, 1] })];
    const reports = [tools, drawer].map((r) =>
      compareBoardRegion(
        { ...board, waived: board.waived.slice(0, 2) },
        r,
        { board: [region(elements)], page: [region(elements)] },
        0,
      ),
    );
    const used = checkWaivers(
      { ...board, waived: board.waived.slice(0, 2) },
      reports,
      [],
      new Map([
        [0, 1],
        [1, 2],
      ]),
    );
    expect(used.failures).toEqual([]);
    const unused = checkWaivers(
      { ...board, waived: board.waived.slice(0, 2) },
      reports,
      [],
      new Map([[0, 1]]),
    );
    expect(unused.failures).toHaveLength(1);
    expect(unused.failures[0]).toContain("waiver 1 (.dtog, color-contrast)");
    expect(unused.failures[0]).toContain("absorbs no difference");
  });

  it("waits for nothing behind the open drawer at 1440 and 820 since #180: every column is in the board's axe run", () => {
    const drawerOpen = ["welcome", "answer", "trace", "mcp", "colophon"];
    const columns = ["context", "ask", "gate", "agent", "timeline", "tools"];
    const behind = boards.filter((b) => {
      const [state = "", width = ""] = b.id.split("@");
      return drawerOpen.includes(state) && (width === "1440" || width === "820");
    });
    expect(behind).toHaveLength(10);
    for (const b of behind) {
      expect(
        b.regions.filter((r) => r.status === "enforced" && r.axeExpectedFail !== undefined),
        b.id,
      ).toEqual([]);
      const measured = planBoard(b.regions)
        .filter((t) => t.kind === "axe" && t.expectFail === null)
        .flatMap((t) => (t.kind === "axe" ? t.regions.map((r) => r.region) : []));
      for (const name of columns) {
        if (b.regions.some((r) => r.region === name && r.status === "enforced"))
          expect(measured, `${b.id} ${name}`).toContain(name);
      }
    }
  });
});

// `describeAxeNodes` runs in the page; here it runs against a few stand-in elements, enough for the
// cover test: a word in the tools under the open drawer, its line box from (10, 10) to (110, 30).
describe("what counts as covered (review of b-14, finding 5)", () => {
  type Rect = { left: number; top: number; right: number; bottom: number };
  class Fake {
    parentElement: Fake | null = null;
    style = { opacity: "1", backgroundColor: "rgba(0, 0, 0, 0)" };
    rect: Rect = { left: 0, top: 0, right: 1000, bottom: 1000 };
    lines: Rect[] = [];
    constructor(
      readonly selectors: readonly string[],
      parent: Fake | null = null,
    ) {
      this.parentElement = parent;
    }
    contains(other: Fake | null): boolean {
      for (let e = other; e !== null; e = e.parentElement) if (e === this) return true;
      return false;
    }
    matches(selector: string): boolean {
      return this.selectors.includes(selector);
    }
    closest(selector: string): Fake | null {
      return this.matches(selector) ? this : (this.parentElement?.closest(selector) ?? null);
    }
    getBoundingClientRect(): Rect {
      return this.rect;
    }
  }
  const page = () => {
    const html = new Fake(["html"]);
    const board = new Fake([".board"], html);
    const tools = new Fake(['[data-region="tools"]'], board);
    const word = new Fake([".word"], tools);
    word.lines = [{ left: 10, top: 10, right: 110, bottom: 30 }];
    const drawer = new Fake(['[data-region="drawer"]'], board);
    drawer.style.backgroundColor = "rgb(17, 19, 23)";
    drawer.rect = { left: 0, top: 0, right: 1000, bottom: 1000 };
    const pane = new Fake([".pane"], drawer);
    pane.rect = { left: 0, top: 0, right: 1000, bottom: 1000 };
    return { html, board, tools, word, drawer, pane };
  };
  const run = (dom: ReturnType<typeof page>, top: Fake) => {
    vi.stubGlobal("innerWidth", 1440);
    vi.stubGlobal("innerHeight", 900);
    vi.stubGlobal("getComputedStyle", (e: Fake) => e.style);
    vi.stubGlobal("document", {
      querySelector: (target: string) => (target === ".word" ? dom.word : null),
      elementFromPoint: () => top,
      createRange: () => {
        let of: Fake | null = null;
        return {
          selectNodeContents: (e: Fake) => {
            of = e;
          },
          getClientRects: () =>
            (of?.lines ?? []).map((r) => ({
              ...r,
              width: r.right - r.left,
              height: r.bottom - r.top,
            })),
        };
      },
    });
    return describeAxeNodes({
      targets: [".word"],
      regions: [
        { name: "tools", selector: '[data-region="tools"]' },
        { name: "drawer", selector: '[data-region="drawer"]' },
      ],
      waivers: [],
    })[0]?.coveredBy;
  };
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("covers a word under the drawer's opaque background", () => {
    const dom = page();
    expect(run(dom, dom.pane)).toBe("drawer");
  });

  it("needs the opaque background's box to hold the point", () => {
    const dom = page();
    // The pane sticks out of the drawer, whose background ends above the word.
    dom.drawer.rect = { left: 0, top: 200, right: 1000, bottom: 1000 };
    expect(run(dom, dom.pane)).toBeNull();
  });

  it("checks opacity up to the document, past the covering region", () => {
    const dom = page();
    dom.board.style.opacity = "0.5";
    expect(run(dom, dom.pane)).toBeNull();
  });

  it("throws on a background whose alpha it cannot read, rather than taking it as opaque", () => {
    const dom = page();
    dom.drawer.style.backgroundColor = "paint(checker)";
    expect(() => run(dom, dom.pane)).toThrow(
      /cannot read the alpha of the background "paint\(checker\)"/,
    );
    dom.drawer.style.backgroundColor = "rgba(17, 19, 23, abc)";
    expect(() => run(dom, dom.pane)).toThrow(/cannot read the alpha/);
  });

  it("reads the alpha of every form Chromium computes", () => {
    const dom = page();
    for (const [colour, covered] of [
      ["rgb(17, 19, 23)", "drawer"],
      ["rgba(17, 19, 23, 0.5)", null],
      ["color(srgb 0.07 0.07 0.09)", "drawer"],
      ["color(srgb 0.07 0.07 0.09 / 0.5)", null],
      ["oklab(0.19 -0.001 -0.009 / 50%)", null],
      ["transparent", null],
    ] as const) {
      dom.drawer.style.backgroundColor = colour;
      expect(run(dom, dom.pane), colour).toBe(covered);
    }
  });
});
