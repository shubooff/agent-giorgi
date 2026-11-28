import { tokens } from "@/lib/motion/tokens";
import type { AgentConfig, ContentItem, GraphNode } from "@/lib/schema";
import { EVAL_CHECK_NAMES, type EvalCheckName, OUTPUT_ID } from "./state";

// The world of the graph: a pure function from the configuration and the content registry to boxes,
// edge paths, zone brackets and a content box (spec 02 section 3). No browser API, no `Math.random`,
// no `Date`. It runs on the server, in the unit tests and nowhere else — the view renders what it
// returns and measures nothing (rule 9).
//
// Three groups of nodes are **derived**, so adding content or a protocol needs no edit here:
// one item chip per cluster membership of each ADR and case study, one check node per evaluator
// check name, and one protocol node per `config.protocols` entry.
//
// Every size is a token (`tokens.size`, spec 07 section 2.2); the only numbers this file holds are
// the placements of the version 2 world, which are the coordinate space itself.

export type LayoutNodeKind =
  | "agent"
  | "memory"
  | "chip"
  | "tool"
  | "evaluator"
  | "check"
  | "output"
  | "registry"
  | "protocol";

export type ZoneKey =
  | "agent"
  | "memory"
  | "tools"
  | "evaluator"
  | "output"
  | "registry"
  | "protocols";

export type EdgeKind = "memory" | "tool" | "eval" | "output" | "static";

export type Point = { readonly x: number; readonly y: number };

export type LayoutNode = {
  // The node's identity, and what `data-node-id` carries. For a configured node it is the
  // config's own slug, so the store's `useNodeStatus(slug)` and this id are the same string.
  readonly id: string;
  readonly kind: LayoutNodeKind;
  readonly zone: ZoneKey;
  readonly uri: string;
  readonly label: string;
  readonly caption: string | null;
  // The whole box, top-left, in design units.
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  // The drawn body. `h - bodyH` is space the layout always reserves — the agent's rail, a tool's
  // IN / OUT strip, and the contact node's approve and deny panel — so revealing one of those
  // never moves anything (D-020).
  readonly bodyH: number;
  // The centre of the whole box, which is where an edge aims.
  readonly cx: number;
  readonly cy: number;
  // Set on the kinds that have one, so the view and the camera resolve a node without a lookup
  // table of their own.
  readonly tool: string | null;
  readonly cluster: string | null;
  readonly itemId: string | null;
  readonly checkName: EvalCheckName | null;
  readonly snippet: string | null;
};

export type LayoutEdge = {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly kind: EdgeKind;
  // True where a signal packet travels this edge during a run (spec 02 section 7).
  readonly live: boolean;
  readonly d: string;
  readonly start: Point;
  readonly end: Point;
};

export type LayoutZone = {
  readonly key: ZoneKey;
  readonly label: string;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly labelX: number;
  readonly labelY: number;
  // The four corner brackets as one path, so the SVG is server-rendered like everything else.
  readonly d: string;
};

export type Box = {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly w: number;
  readonly h: number;
};

export type GraphLayout = {
  readonly world: { readonly w: number; readonly h: number };
  readonly nodes: readonly LayoutNode[];
  readonly edges: readonly LayoutEdge[];
  readonly zones: readonly LayoutZone[];
  // Every zone bracket: the whole drawn world.
  readonly bounds: Box;
  // Every node box: what a camera frames, since a bracket is decoration and framing one would
  // zoom out for no content.
  readonly nodeBounds: Box;
};

export const WORLD = Object.freeze({ w: 1600, h: 1050 });

export const CONTACT_TOOL = "contact_dispatch";

// **The one position table.** Every coordinate of the world is here or derived from a named offset
// in it, so re-laying the world out is a change to this object and nothing else. No test asserts a
// coordinate from it: the layout suite asserts relations — endpoints on borders, no overlap, a zone
// containing its members, determinism — so a new table does not rewrite the tests.
//
// A number here is a placement in the world, never a measurement of a component: the components'
// own sizes are tokens (spec 07 section 2.2).
const PLACE = Object.freeze({
  // The agent's body centre. Everything else is an offset from it, so moving the agent moves the
  // world and nothing has to be re-typed.
  agent: { x: 700, y: 520 },
  memory: [
    { dx: -300, dy: -190 },
    { dx: -300, dy: 0 },
    { dx: -300, dy: 190 },
  ],
  tool: [
    { dx: 360, dy: -220 },
    { dx: 360, dy: -78 },
    { dx: 360, dy: 64 },
    { dx: 360, dy: 210 },
  ],
  chipDx: -560,
  chipSpan: 52,
  verdict: { dx: 45, dy: 190 },
  // Two columns of two. A four-wide row cannot clear the memory and the tool columns once the
  // world is compact enough for the camera to hold still.
  checkColDx: [-40, 130],
  checkRowDy: [286, 366],
  outputDx: 640,
  registry: { dx: -300, dy: -336 },
  protocolDx: [40, 300, 560],
  protocolDy: -340,
  zonePad: 34,
  // A zone label sits inside the top-left corner, in the bracket's own padding band, so it can
  // never land on a node and the frame needs no extra room above a bracket for it.
  zoneLabelInsetX: 8,
  zoneLabelInsetY: 4,
  zoneCorner: 26,
  // An edge's start is held this far inside the side it leaves, so a fan of edges out of one box
  // does not collapse onto its corners.
  edgeInset: 16,
  edgeLead: 0.15,
  edgeCurveMin: 40,
  edgeCurveMax: 150,
  edgeCurveShare: 0.55,
});

const ZONE_OF: Readonly<Record<LayoutNodeKind, ZoneKey>> = Object.freeze({
  agent: "agent",
  memory: "memory",
  chip: "memory",
  tool: "tools",
  evaluator: "evaluator",
  check: "evaluator",
  output: "output",
  registry: "registry",
  protocol: "protocols",
});

// A zone's label is the scheme of one of its own nodes, never a literal: `agent://`, `memory://`,
// `tool://` and `eval://` are the registry's to hold (rule 15), and reading them off a node's URI
// also means a renamed scheme cannot leave a bracket mislabelled. `protocols` has no one scheme —
// its three nodes are an MCP address, a path and a request header — so it is the one plain word.
const ZONE_LABEL: Readonly<
  Record<
    ZoneKey,
    { readonly from: LayoutNodeKind; readonly whole: boolean } | { readonly text: string }
  >
> = Object.freeze({
  agent: { from: "agent", whole: false },
  memory: { from: "memory", whole: false },
  tools: { from: "tool", whole: false },
  evaluator: { from: "evaluator", whole: false },
  output: { from: "output", whole: false },
  registry: { from: "registry", whole: true },
  protocols: { text: "protocols" },
});

// The world is drawn at one tenth of a design unit, so a path string is identical on every
// platform and a layout test can compare it exactly (spec 02 section 3).
function r1(value: number): number {
  return Math.round(value * 10) / 10;
}

function schemeOf(uri: string): string {
  const at = uri.indexOf("//");
  return at === -1 ? uri : uri.slice(0, at + 2);
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

function box(options: {
  id: string;
  kind: LayoutNodeKind;
  uri: string;
  label: string;
  caption?: string | null;
  cx: number;
  cy: number;
  w: number;
  bodyH: number;
  reservedH?: number;
  tool?: string | null;
  cluster?: string | null;
  itemId?: string | null;
  checkName?: EvalCheckName | null;
  snippet?: string | null;
}): LayoutNode {
  const reservedH = options.reservedH ?? 0;
  const h = options.bodyH + reservedH;
  const x = options.cx - options.w / 2;
  // `cy` is the body's centre, which is where the world places a node; the reserved strip hangs
  // below it, so the whole box's centre is lower.
  const y = options.cy - options.bodyH / 2;
  return {
    id: options.id,
    kind: options.kind,
    zone: ZONE_OF[options.kind],
    uri: options.uri,
    label: options.label,
    caption: options.caption ?? null,
    x,
    y,
    w: options.w,
    h,
    bodyH: options.bodyH,
    cx: x + options.w / 2,
    cy: y + h / 2,
    tool: options.tool ?? null,
    cluster: options.cluster ?? null,
    itemId: options.itemId ?? null,
    checkName: options.checkName ?? null,
    snippet: options.snippet ?? null,
  };
}

// An edge leaves and arrives on the two sides that actually face each other, and both endpoints sit
// exactly on a border. Which pair of sides that is comes from comparing the horizontal and the
// vertical distance against the boxes' own half-widths and half-heights, so two boxes side by side
// are joined left-to-right and two boxes stacked are joined top-to-bottom, whatever their sizes.
function edgePath(a: LayoutNode, b: LayoutNode): { d: string; start: Point; end: Point } {
  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;
  const horizontal = Math.abs(dx) / ((a.w + b.w) / 2) >= Math.abs(dy) / ((a.h + b.h) / 2);

  let start: Point;
  let end: Point;
  let control1: Point;
  let control2: Point;

  if (horizontal) {
    const dir = dx >= 0 ? 1 : -1;
    const sx = dir > 0 ? a.x + a.w : a.x;
    const sy = clamp(
      a.cy + dy * PLACE.edgeLead,
      a.y + PLACE.edgeInset,
      a.y + a.h - PLACE.edgeInset,
    );
    const ex = dir > 0 ? b.x : b.x + b.w;
    const ey = b.cy;
    const curve = clamp(
      Math.abs(ex - sx) * PLACE.edgeCurveShare,
      PLACE.edgeCurveMin,
      PLACE.edgeCurveMax,
    );
    start = { x: sx, y: sy };
    end = { x: ex, y: ey };
    control1 = { x: sx + dir * curve, y: sy };
    control2 = { x: ex - dir * curve, y: ey };
  } else {
    const dir = dy >= 0 ? 1 : -1;
    const sy = dir > 0 ? a.y + a.h : a.y;
    const sx = clamp(
      a.cx + dx * PLACE.edgeLead,
      a.x + PLACE.edgeInset,
      a.x + a.w - PLACE.edgeInset,
    );
    const ey = dir > 0 ? b.y : b.y + b.h;
    const ex = b.cx;
    const curve = clamp(
      Math.abs(ey - sy) * PLACE.edgeCurveShare,
      PLACE.edgeCurveMin,
      PLACE.edgeCurveMax,
    );
    start = { x: sx, y: sy };
    end = { x: ex, y: ey };
    control1 = { x: sx, y: sy + dir * curve };
    control2 = { x: ex, y: ey - dir * curve };
  }

  const rounded = {
    start: { x: r1(start.x), y: r1(start.y) },
    end: { x: r1(end.x), y: r1(end.y) },
  };
  const d = `M ${rounded.start.x} ${rounded.start.y} C ${r1(control1.x)} ${r1(control1.y)}, ${r1(control2.x)} ${r1(control2.y)}, ${rounded.end.x} ${rounded.end.y}`;
  return { d, start: rounded.start, end: rounded.end };
}

function bracket(zone: { x0: number; y0: number; x1: number; y1: number }): string {
  const k = PLACE.zoneCorner;
  const { x0, y0, x1, y1 } = zone;
  return [
    `M ${x0} ${y0 + k} L ${x0} ${y0} L ${x0 + k} ${y0}`,
    `M ${x1 - k} ${y0} L ${x1} ${y0} L ${x1} ${y0 + k}`,
    `M ${x1} ${y1 - k} L ${x1} ${y1} L ${x1 - k} ${y1}`,
    `M ${x0 + k} ${y1} L ${x0} ${y1} L ${x0} ${y1 - k}`,
  ].join(" ");
}

function ofKind(config: AgentConfig, kind: GraphNode["kind"]): readonly GraphNode[] {
  return config.graph.nodes
    .filter((node) => node.kind === kind)
    .toSorted((a, b) => a.order - b.order);
}

function snake(value: string): string {
  return value.replaceAll("-", "_");
}

// A check's label is its own name in words: `tool-use` is shown as `Tool use`. Derived rather than
// typed, so a fifth check needs no table.
function words(value: string): string {
  const spaced = value.replaceAll("-", " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

// A column longer than its placement list repeats the last step, so an extra memory cluster, tool
// or protocol lands beside the one before it rather than on top of it, with no edit to the table.
function at(steps: readonly number[], index: number): number {
  const inRange = steps[index];
  if (inRange !== undefined) return inRange;
  const last = steps[steps.length - 1] ?? 0;
  const before = steps[steps.length - 2] ?? last;
  return last + (last - before) * (index - (steps.length - 1));
}

function offsetAt(
  offsets: readonly { readonly dx: number; readonly dy: number }[],
  index: number,
): { dx: number; dy: number } {
  return {
    dx: at(
      offsets.map((offset) => offset.dx),
      index,
    ),
    dy: at(
      offsets.map((offset) => offset.dy),
      index,
    ),
  };
}

// An item chip for every cluster membership of every ADR and case study: an item that two clusters
// hold is in the world twice, because both clusters do hold it and `useItemLit(id)` lights both.
// Stack entries have no chip — they are the stack matrix's rows, not a cluster's items.
type ChipItem = Exclude<ContentItem, { kind: "stack" }>;

function isChipItem(item: ContentItem): item is ChipItem {
  return item.kind === "adr" || item.kind === "case-study";
}

function chipsOf(
  clusters: readonly GraphNode[],
  items: readonly ContentItem[],
): readonly { readonly cluster: GraphNode; readonly item: ChipItem }[] {
  return clusters.flatMap((cluster) =>
    items
      .filter(
        (item): item is ChipItem =>
          isChipItem(item) &&
          cluster.cluster !== undefined &&
          item.clusterIds.includes(cluster.cluster),
      )
      .map((item) => ({ cluster, item })),
  );
}

export function layout(config: AgentConfig, items: readonly ContentItem[]): GraphLayout {
  const size = tokens.size;
  const nodes: LayoutNode[] = [];
  const push = (node: LayoutNode): LayoutNode => {
    nodes.push(node);
    return node;
  };

  const agentNode = ofKind(config, "agent")[0];
  if (agentNode === undefined) throw new Error("layout: the config has no agent node");
  const evaluatorNode = ofKind(config, "evaluator")[0];
  if (evaluatorNode === undefined) throw new Error("layout: the config has no evaluator node");

  const agent = push(
    box({
      id: agentNode.slug,
      kind: "agent",
      uri: agentNode.uri,
      label: agentNode.label,
      caption: agentNode.caption,
      cx: PLACE.agent.x,
      cy: PLACE.agent.y,
      w: size["node-agent-w"],
      bodyH: size["node-agent-h"],
      reservedH: size["agent-rail-h"],
    }),
  );

  const clusters = ofKind(config, "memory");
  clusters.forEach((cluster, index) => {
    const at = offsetAt(PLACE.memory, index);
    push(
      box({
        id: cluster.slug,
        kind: "memory",
        uri: cluster.uri,
        label: cluster.label,
        caption: cluster.caption,
        cx: PLACE.agent.x + at.dx,
        cy: PLACE.agent.y + at.dy,
        w: size["node-memory-w"],
        bodyH: size["node-memory-h"],
        cluster: cluster.cluster ?? null,
      }),
    );
  });

  // The chips are one column at a fixed x, in cluster order, centred on the agent. Centring each
  // cluster's own group on its own node is what the prototype draws, and it only works while the
  // clusters hold three or four items each: with the real registry's distribution two groups
  // overlap. One column keeps every cluster's chips next to its node, never overlaps whatever the
  // distribution is, and grows with the content, which is what G-2's test asks for.
  const chips = chipsOf(clusters, items);
  const columnTop = PLACE.agent.y - ((chips.length - 1) / 2) * PLACE.chipSpan;
  chips.forEach(({ cluster, item }, index) => {
    push(
      box({
        id: `chip_${snake(cluster.cluster ?? cluster.slug)}_${snake(item.id)}`,
        kind: "chip",
        uri: `${item.kind}://${item.id}`,
        label: item.title,
        cx: PLACE.agent.x + PLACE.chipDx,
        cy: columnTop + index * PLACE.chipSpan,
        w: size["node-chip-w"],
        bodyH: size["node-chip-h"],
        cluster: cluster.cluster ?? null,
        itemId: item.id,
      }),
    );
  });

  const toolNodes = ofKind(config, "tool");
  toolNodes.forEach((tool, index) => {
    const at = offsetAt(PLACE.tool, index);
    const isContact = tool.tool === CONTACT_TOOL;
    push(
      box({
        id: tool.slug,
        kind: "tool",
        uri: tool.uri,
        label: tool.label,
        caption: tool.caption,
        cx: PLACE.agent.x + at.dx,
        cy: PLACE.agent.y + at.dy,
        w: size["node-tool-w"],
        bodyH: size["node-tool-h"],
        // The IN / OUT strip is reserved under every tool, and the approve and deny panel under
        // the contact tool in every status, so approving never moves a node (D-020, R13).
        reservedH: size["tool-io-h"] + (isContact ? size["contact-panel-h"] : 0),
        tool: tool.tool ?? null,
      }),
    );
  });

  const evaluator = push(
    box({
      id: evaluatorNode.slug,
      kind: "evaluator",
      uri: evaluatorNode.uri,
      label: evaluatorNode.label,
      caption: evaluatorNode.caption,
      cx: PLACE.agent.x + PLACE.verdict.dx,
      cy: PLACE.agent.y + PLACE.verdict.dy,
      w: size["node-eval-w"],
      bodyH: size["node-eval-h"],
    }),
  );

  // One node per check name, in the evaluator's own order, filling the two-by-two block left to
  // right and then top to bottom: schema, grounding / tool-use, completion.
  const columns = PLACE.checkColDx.length;
  const checks = EVAL_CHECK_NAMES.map((name, index) =>
    push(
      box({
        id: `check_${snake(name)}`,
        kind: "check",
        uri: `check://${name}`,
        label: words(name),
        cx: PLACE.agent.x + at(PLACE.checkColDx, index % columns),
        cy: PLACE.agent.y + at(PLACE.checkRowDy, Math.floor(index / columns)),
        w: size["node-check-w"],
        bodyH: size["node-check-h"],
        checkName: name,
      }),
    ),
  );

  // The answer's output. It is a slice of the run state rather than a config node (spec 02
  // section 4.1), so its id is the one the reducer frames and the camera resolves.
  const output = push(
    box({
      id: OUTPUT_ID,
      kind: "output",
      uri: "artifact://answer",
      label: "Answer",
      caption: "The blocks the stage draws",
      cx: PLACE.agent.x + PLACE.outputDx,
      cy: PLACE.agent.y,
      w: size["node-output-w"],
      bodyH: size["node-output-h"],
    }),
  );

  const registry = push(
    box({
      id: "registry_content",
      kind: "registry",
      uri: "registry://content",
      label: "Content registry",
      caption: "Every cluster and item, validated at build time",
      cx: PLACE.agent.x + PLACE.registry.dx,
      cy: PLACE.agent.y + PLACE.registry.dy,
      w: size["node-registry-w"],
      bodyH: size["node-registry-h"],
    }),
  );

  const protocols = config.protocols.map((protocol, index) =>
    push(
      box({
        id: `protocol_${snake(protocol.id)}`,
        kind: "protocol",
        uri: protocol.address,
        label: protocol.label,
        caption: protocol.caption,
        cx: PLACE.agent.x + at(PLACE.protocolDx, index),
        cy: PLACE.agent.y + PLACE.protocolDy,
        w: size["node-protocol-w"],
        bodyH: size["node-protocol-h"],
        snippet: protocol.snippet,
      }),
    ),
  );

  // ---- Edges -------------------------------------------------------------------------------
  //
  // The agent's own edges are the **config's**, with the config's ids, because the reducer bumps
  // `edges[id]` by that id and the view reads the same one (spec 02 section 4.1). Everything else
  // is derived and carries no packet of its own.
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const edges: LayoutEdge[] = [];
  const connect = (
    id: string,
    fromId: string,
    toId: string,
    kind: EdgeKind,
    live: boolean,
  ): void => {
    const from = byId.get(fromId);
    const to = byId.get(toId);
    if (from === undefined || to === undefined) return;
    edges.push({ id, from: fromId, to: toId, kind, live, ...edgePath(from, to) });
  };

  const EDGE_KIND: Readonly<Partial<Record<LayoutNodeKind, EdgeKind>>> = {
    memory: "memory",
    tool: "tool",
    evaluator: "eval",
  };
  for (const edge of config.graph.edges) {
    const to = byId.get(edge.to);
    if (to === undefined) continue;
    const kind = EDGE_KIND[to.kind] ?? "static";
    connect(edge.id, edge.from, edge.to, kind, kind === "memory" || kind === "tool");
  }

  for (const chip of nodes) {
    if (chip.kind !== "chip") continue;
    const cluster = clusters.find((entry) => entry.cluster === chip.cluster);
    if (cluster === undefined) continue;
    connect(`item_${chip.id}`, cluster.slug, chip.id, "memory", false);
  }
  for (const cluster of clusters) {
    connect(`source_${cluster.slug}`, registry.id, cluster.slug, "static", false);
  }
  for (const check of checks) {
    connect(`verdict_${check.id}`, check.id, evaluator.id, "eval", false);
  }
  for (const protocol of protocols) {
    connect(`serves_${protocol.id}`, registry.id, protocol.id, "static", false);
  }
  connect(`answer_${output.id}`, agent.id, output.id, "output", true);

  // ---- Zones -------------------------------------------------------------------------------
  const zones: LayoutZone[] = [];
  for (const key of Object.keys(ZONE_LABEL) as readonly ZoneKey[]) {
    const members = nodes.filter((node) => node.zone === key);
    if (members.length === 0) continue;
    const pad = PLACE.zonePad;
    const x0 = Math.min(...members.map((node) => node.x)) - pad;
    const y0 = Math.min(...members.map((node) => node.y)) - pad;
    const x1 = Math.max(...members.map((node) => node.x + node.w)) + pad;
    const y1 = Math.max(...members.map((node) => node.y + node.h)) + pad;
    const naming = ZONE_LABEL[key];
    const label =
      "text" in naming
        ? naming.text
        : (() => {
            const source = members.find((node) => node.kind === naming.from);
            if (source === undefined) return key;
            return naming.whole ? source.uri : schemeOf(source.uri);
          })();
    zones.push({
      key,
      label,
      x0: r1(x0),
      y0: r1(y0),
      x1: r1(x1),
      y1: r1(y1),
      labelX: r1(x0 + PLACE.zoneLabelInsetX),
      labelY: r1(y0 + PLACE.zoneLabelInsetY),
      d: bracket({ x0: r1(x0), y0: r1(y0), x1: r1(x1), y1: r1(y1) }),
    });
  }

  // Two boxes, and they answer different questions. `nodeBounds` is the union of the node boxes:
  // it is what a camera frames, because a bracket is decoration and a frame that had to hold every
  // bracket would zoom out for no content. `bounds` is the union of the brackets, which is the
  // whole drawn world; a zone label is inside its own bracket, so neither needs room above it.
  const spread = (values: readonly number[], fallback: number): number =>
    values.length === 0 ? fallback : Math.min(...values);

  const nodeBounds = boxAround(nodes);
  const x0 = spread(
    zones.map((zone) => zone.x0),
    nodeBounds.x0,
  );
  const y0 = spread(
    zones.map((zone) => zone.y0),
    nodeBounds.y0,
  );
  const x1 = -spread(
    zones.map((zone) => -zone.x1),
    -nodeBounds.x1,
  );
  const y1 = -spread(
    zones.map((zone) => -zone.y1),
    -nodeBounds.y1,
  );

  return {
    world: { w: WORLD.w, h: WORLD.h },
    nodes,
    edges,
    zones,
    bounds: { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 },
    nodeBounds,
  };
}

function boxAround(nodes: readonly LayoutNode[]): Box {
  const x0 = Math.min(...nodes.map((node) => node.x));
  const y0 = Math.min(...nodes.map((node) => node.y));
  const x1 = Math.max(...nodes.map((node) => node.x + node.w));
  const y1 = Math.max(...nodes.map((node) => node.y + node.h));
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

// The camera frames `focus.ids`, which hold node slugs, content ids and check names together
// (spec 02 section 4.1). This is how one of those three resolves to the boxes it names: a content
// id can name two chips, so the value is a list.
export function focusIndex(world: GraphLayout): ReadonlyMap<string, readonly LayoutNode[]> {
  const index = new Map<string, LayoutNode[]>();
  const add = (key: string, node: LayoutNode): void => {
    const found = index.get(key);
    if (found === undefined) index.set(key, [node]);
    else found.push(node);
  };
  for (const node of world.nodes) {
    add(node.id, node);
    if (node.itemId !== null) add(node.itemId, node);
    if (node.checkName !== null) add(node.checkName, node);
  }
  return index;
}

export function nodeIndex(world: GraphLayout): ReadonlyMap<string, LayoutNode> {
  return new Map(world.nodes.map((node) => [node.id, node]));
}
