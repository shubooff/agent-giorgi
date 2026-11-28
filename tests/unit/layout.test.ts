import { describe, expect, test } from "vitest";
import agentConfig from "../../agent.config";
import { registry } from "@/lib/content/registry";
import {
  CONTACT_TOOL,
  focusIndex,
  type GraphLayout,
  layout,
  type LayoutNode,
  nodeIndex,
} from "@/lib/graph/layout";
import { EVAL_CHECK_NAMES, OUTPUT_ID } from "@/lib/graph/state";
import { tokens } from "@/lib/motion/tokens";
import type { AgentConfig, ContentItem } from "@/lib/schema";

// **No assertion here reads a coordinate from the layout's position table.** The world is being
// re-laid out, and a test that pinned a number would have to be rewritten with it. What is asserted
// is what has to hold whatever the table says: the same input gives the same output, every edge
// endpoint sits on a border, no two boxes overlap, every zone contains its own members, and the
// derived nodes follow the content and the config rather than a list in `layout.ts`.

const EPSILON = 0.06; // one tenth of a design unit is the path rounding (spec 02 section 3)

function world(): GraphLayout {
  return layout(agentConfig, registry.items);
}

function near(value: number, target: number): boolean {
  return Math.abs(value - target) <= EPSILON;
}

function onBorder(point: { x: number; y: number }, node: LayoutNode): boolean {
  const withinX = point.x >= node.x - EPSILON && point.x <= node.x + node.w + EPSILON;
  const withinY = point.y >= node.y - EPSILON && point.y <= node.y + node.h + EPSILON;
  const onVertical = (near(point.x, node.x) || near(point.x, node.x + node.w)) && withinY;
  const onHorizontal = (near(point.y, node.y) || near(point.y, node.y + node.h)) && withinX;
  return onVertical || onHorizontal;
}

function overlaps(a: LayoutNode, b: LayoutNode): boolean {
  return (
    a.x < b.x + b.w - EPSILON &&
    b.x < a.x + a.w - EPSILON &&
    a.y < b.y + b.h - EPSILON &&
    b.y < a.y + a.h - EPSILON
  );
}

describe("layout", () => {
  test("is deterministic: the same input twice gives deeply equal output", () => {
    expect(world()).toEqual(world());
  });

  test("is pure data, so it can be compared and serialised", () => {
    expect(JSON.parse(JSON.stringify(world()))).toEqual(world());
  });

  test("every node of the config is in the world, with the config's own slug as its id", () => {
    const ids = new Set(world().nodes.map((node) => node.id));
    for (const node of agentConfig.graph.nodes) {
      expect(ids.has(node.slug)).toBe(true);
    }
  });

  test("every edge of the config is in the world, with the config's own id", () => {
    const byId = new Map(world().edges.map((edge) => [edge.id, edge]));
    for (const edge of agentConfig.graph.edges) {
      expect(byId.get(edge.id)).toMatchObject({ from: edge.from, to: edge.to });
    }
  });

  test("every edge's two endpoints sit exactly on the borders of its two boxes", () => {
    const built = world();
    const nodes = nodeIndex(built);
    expect(built.edges.length).toBeGreaterThan(0);
    for (const edge of built.edges) {
      const from = nodes.get(edge.from);
      const to = nodes.get(edge.to);
      expect(from, `edge ${edge.id} has an unknown 'from'`).toBeDefined();
      expect(to, `edge ${edge.id} has an unknown 'to'`).toBeDefined();
      if (from === undefined || to === undefined) continue;
      expect(onBorder(edge.start, from), `${edge.id} starts off the border of ${edge.from}`).toBe(
        true,
      );
      expect(onBorder(edge.end, to), `${edge.id} ends off the border of ${edge.to}`).toBe(true);
    }
  });

  test("an edge's path string starts and ends at its own two endpoints", () => {
    for (const edge of world().edges) {
      expect(edge.d.startsWith(`M ${edge.start.x} ${edge.start.y} C `)).toBe(true);
      expect(edge.d.endsWith(`, ${edge.end.x} ${edge.end.y}`)).toBe(true);
    }
  });

  test("an edge leaves and arrives on the two sides that face each other", () => {
    const built = world();
    const nodes = nodeIndex(built);
    for (const edge of built.edges) {
      const from = nodes.get(edge.from);
      const to = nodes.get(edge.to);
      if (from === undefined || to === undefined) continue;
      const leftToRight = near(edge.start.x, from.x + from.w) && near(edge.end.x, to.x);
      const rightToLeft = near(edge.start.x, from.x) && near(edge.end.x, to.x + to.w);
      const topToBottom = near(edge.start.y, from.y + from.h) && near(edge.end.y, to.y);
      const bottomToTop = near(edge.start.y, from.y) && near(edge.end.y, to.y + to.h);
      expect(
        leftToRight || rightToLeft || topToBottom || bottomToTop,
        `${edge.id} does not join two facing sides`,
      ).toBe(true);
    }
  });

  test("no two node boxes overlap", () => {
    const nodes = world().nodes;
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = nodes[i];
        const b = nodes[j];
        if (a === undefined || b === undefined) continue;
        expect(overlaps(a, b), `${a.id} overlaps ${b.id}`).toBe(false);
      }
    }
  });

  test("every node id is unique, and so is every edge id", () => {
    const built = world();
    expect(new Set(built.nodes.map((node) => node.id)).size).toBe(built.nodes.length);
    expect(new Set(built.edges.map((edge) => edge.id)).size).toBe(built.edges.length);
  });

  test("every node's box takes its size from the tokens", () => {
    const byKind: Record<string, readonly [number, number]> = {
      agent: [tokens.size["node-agent-w"], tokens.size["node-agent-h"]],
      memory: [tokens.size["node-memory-w"], tokens.size["node-memory-h"]],
      chip: [tokens.size["node-chip-w"], tokens.size["node-chip-h"]],
      tool: [tokens.size["node-tool-w"], tokens.size["node-tool-h"]],
      evaluator: [tokens.size["node-eval-w"], tokens.size["node-eval-h"]],
      check: [tokens.size["node-check-w"], tokens.size["node-check-h"]],
      output: [tokens.size["node-output-w"], tokens.size["node-output-h"]],
      registry: [tokens.size["node-registry-w"], tokens.size["node-registry-h"]],
      protocol: [tokens.size["node-protocol-w"], tokens.size["node-protocol-h"]],
    };
    for (const node of world().nodes) {
      const expected = byKind[node.kind];
      expect(expected, `no size token for kind ${node.kind}`).toBeDefined();
      if (expected === undefined) continue;
      expect([node.w, node.bodyH]).toEqual([expected[0], expected[1]]);
    }
  });

  test("the agent reserves its rail, and every tool its IN / OUT strip", () => {
    for (const node of world().nodes) {
      if (node.kind === "agent") {
        expect(node.h - node.bodyH).toBe(tokens.size["agent-rail-h"]);
      }
      if (node.kind === "tool" && node.tool !== CONTACT_TOOL) {
        expect(node.h - node.bodyH).toBe(tokens.size["tool-io-h"]);
      }
    }
  });

  test("the contact node reserves its approve and deny panel in every status", () => {
    const contact = world().nodes.find((node) => node.tool === CONTACT_TOOL);
    expect(contact).toBeDefined();
    expect(contact?.h).toBe(
      tokens.size["node-tool-h"] + tokens.size["tool-io-h"] + tokens.size["contact-panel-h"],
    );
  });

  test("a node's centre is the centre of its whole box, reserved space included", () => {
    for (const node of world().nodes) {
      expect(node.cx).toBeCloseTo(node.x + node.w / 2, 6);
      expect(node.cy).toBeCloseTo(node.y + node.h / 2, 6);
    }
  });

  // ---- The derived nodes -------------------------------------------------------------------

  test("one item chip per cluster membership of each ADR and case study", () => {
    const chips = world().nodes.filter((node) => node.kind === "chip");
    const expected = registry.items.flatMap((item) =>
      item.kind === "stack" ? [] : item.clusterIds.map((clusterId) => `${clusterId}:${item.id}`),
    );
    expect(chips.map((chip) => `${chip.cluster ?? ""}:${chip.itemId ?? ""}`).toSorted()).toEqual(
      expected.toSorted(),
    );
  });

  test("adding a content item adds its chips and needs no layout edit", () => {
    const before = world();
    const extra: ContentItem = {
      kind: "adr",
      id: "adr-999",
      title: "A decision added after the layout was written",
      date: "2026-11-28",
      status: "accepted",
      supersedes: [],
      context: "A new item must reach the world without an edit to layout.ts.",
      naive: { label: "Naive", summary: "Type it in", bullets: ["By hand"], cost: "Drift" },
      enterprise: {
        label: "Enterprise",
        summary: "Derive it",
        bullets: ["From the registry"],
        cost: "One function",
      },
      consequences: ["Adding an item needs no layout edit."],
      tags: ["layout"],
      clusterIds: ["ai-harnesses"],
      sample: true,
    };
    const after = layout(agentConfig, [...registry.items, extra]);
    const chipsBefore = before.nodes.filter((node) => node.kind === "chip").length;
    const chipsAfter = after.nodes.filter((node) => node.kind === "chip").length;
    expect(chipsAfter).toBe(chipsBefore + 1);
    expect(after.nodes.some((node) => node.itemId === "adr-999")).toBe(true);
    // And the new chip is joined to its cluster by an edge, also without an edit.
    const chip = after.nodes.find((node) => node.itemId === "adr-999");
    expect(after.edges.some((edge) => edge.to === chip?.id)).toBe(true);
  });

  test("one check node per evaluator check name, with the name on the node", () => {
    const checks = world().nodes.filter((node) => node.kind === "check");
    expect(checks.map((node) => node.checkName)).toEqual([...EVAL_CHECK_NAMES]);
  });

  test("one protocol node per config protocol, carrying its address and snippet", () => {
    const protocols = world().nodes.filter((node) => node.kind === "protocol");
    expect(protocols.map((node) => node.uri)).toEqual(
      agentConfig.protocols.map((protocol) => protocol.address),
    );
    expect(protocols.every((node) => node.snippet !== null)).toBe(true);
  });

  test("adding a protocol to the config adds a node and needs no layout edit", () => {
    const extended: AgentConfig = {
      ...agentConfig,
      protocols: [
        ...agentConfig.protocols,
        {
          id: "openapi",
          label: "OpenAPI",
          address: "/openapi.json",
          caption: "A fourth way in",
          snippet: "curl <origin>/openapi.json",
        },
      ],
    };
    const after = layout(extended, registry.items);
    expect(after.nodes.filter((node) => node.kind === "protocol")).toHaveLength(
      agentConfig.protocols.length + 1,
    );
  });

  test("the output node carries the id the reducer frames", () => {
    expect(world().nodes.find((node) => node.kind === "output")?.id).toBe(OUTPUT_ID);
  });

  // ---- Zones and the content box -------------------------------------------------------------

  test("every zone contains every one of its own member boxes", () => {
    const built = world();
    expect(built.zones.length).toBeGreaterThan(0);
    for (const zone of built.zones) {
      const members = built.nodes.filter((node) => node.zone === zone.key);
      expect(members.length).toBeGreaterThan(0);
      for (const node of members) {
        expect(node.x).toBeGreaterThanOrEqual(zone.x0);
        expect(node.y).toBeGreaterThanOrEqual(zone.y0);
        expect(node.x + node.w).toBeLessThanOrEqual(zone.x1);
        expect(node.y + node.h).toBeLessThanOrEqual(zone.y1);
      }
    }
  });

  test("every node is in exactly one zone, and every zone is labelled", () => {
    const built = world();
    const keys = new Set(built.zones.map((zone) => zone.key));
    for (const node of built.nodes) {
      expect(keys.has(node.zone), `${node.id} is in no zone`).toBe(true);
    }
    for (const zone of built.zones) {
      expect(zone.label.length).toBeGreaterThan(0);
      expect(zone.d.startsWith("M ")).toBe(true);
    }
  });

  test("a zone's label is read off one of its own nodes, not typed", () => {
    const built = world();
    const labelOf = (key: string): string | undefined =>
      built.zones.find((zone) => zone.key === key)?.label;
    const schemeOf = (uri: string): string => uri.slice(0, uri.indexOf("//") + 2);
    const agentUri = built.nodes.find((node) => node.kind === "agent")?.uri ?? "";
    expect(labelOf("agent")).toBe(schemeOf(agentUri));
    const memoryUri = built.nodes.find((node) => node.kind === "memory")?.uri ?? "";
    expect(labelOf("memory")).toBe(schemeOf(memoryUri));
  });

  test("the content box holds every zone bracket and leaves room for its label", () => {
    const built = world();
    for (const zone of built.zones) {
      expect(zone.x0).toBeGreaterThanOrEqual(built.bounds.x0);
      expect(zone.x1).toBeLessThanOrEqual(built.bounds.x1);
      expect(zone.y1).toBeLessThanOrEqual(built.bounds.y1);
      expect(zone.labelY).toBeGreaterThanOrEqual(built.bounds.y0);
    }
    expect(built.bounds.w).toBe(built.bounds.x1 - built.bounds.x0);
    expect(built.bounds.h).toBe(built.bounds.y1 - built.bounds.y0);
  });

  test("every node is inside the world's coordinate space", () => {
    const built = world();
    for (const node of built.nodes) {
      expect(node.x).toBeGreaterThanOrEqual(0);
      expect(node.y).toBeGreaterThanOrEqual(0);
      expect(node.x + node.w).toBeLessThanOrEqual(built.world.w);
      expect(node.y + node.h).toBeLessThanOrEqual(built.world.h);
    }
  });

  // ---- The camera's index --------------------------------------------------------------------

  test("a focus id resolves to the boxes it names: a slug, a content id or a check name", () => {
    const built = world();
    const index = focusIndex(built);
    expect(index.get(agentConfig.graph.nodes[0]?.slug ?? "")).toHaveLength(1);
    for (const name of EVAL_CHECK_NAMES) {
      expect(index.get(name)).toHaveLength(1);
    }
    // adr-001 is in two clusters, so the content id names two chips.
    const twoClusters = registry.items.find(
      (item) => item.kind !== "stack" && item.clusterIds.length > 1,
    );
    expect(twoClusters).toBeDefined();
    if (twoClusters !== undefined) {
      expect((index.get(twoClusters.id) ?? []).length).toBeGreaterThan(1);
    }
  });

  test("the module reaches for no browser API, no clock and no randomness", async () => {
    const fs = await import("node:fs/promises");
    const file = await fs.readFile(
      new URL("../../src/lib/graph/layout.ts", import.meta.url),
      "utf8",
    );
    // The comments name what the module must not do, so they are removed before the match.
    const code = file.replaceAll(/\/\*[\s\S]*?\*\//g, "").replaceAll(/\/\/[^\n]*/g, "");
    expect(code).not.toMatch(/from "react/);
    expect(code).not.toMatch(/\bdocument\b/);
    expect(code).not.toMatch(/\bwindow\.|\bglobalThis\b/);
    expect(code).not.toMatch(/Math\.random|Date\.now|new Date/);
  });
});
