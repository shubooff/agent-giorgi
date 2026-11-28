import { describe, expect, it } from "vitest";
import agentConfig from "../../agent.config";
import { buildRegistry } from "../../src/lib/content/build";
import { parseContentEntries } from "../../src/lib/content/load";
import { registry } from "../../src/lib/content/registry";
import type { ContentItem } from "../../src/lib/schema";

const adr = {
  kind: "adr",
  id: "adr-cache-invalidation",
  title: "Invalidate the storefront cache by tag",
  date: "2025-06-02",
  status: "accepted",
  context: "A full purge on every price change emptied the cache.",
  naive: {
    label: "Naive",
    summary: "Purge everything when anything changes.",
    bullets: ["One call", "No tags to keep"],
    cost: "Every change costs a cold cache.",
  },
  enterprise: {
    label: "Enterprise",
    summary: "Tag each response and purge by tag.",
    bullets: ["Tags travel with the response", "A price change touches one tag"],
    cost: "Tags have to be assigned and kept honest.",
  },
  consequences: ["Tagging is part of every new route's definition of done."],
  clusterIds: ["enterprise-ecommerce"],
  sample: true,
};

const stack = {
  kind: "stack",
  id: "nextjs",
  name: "Next.js",
  category: "framework",
  depth: "production",
  since: "2019",
  note: "App Router, server components, the edge where it earns it.",
  clusterIds: ["ai-harnesses"],
  sample: true,
};

const caseStudy = {
  kind: "case-study",
  id: "case-headless-storefront",
  title: "A headless storefront for three markets",
  period: { from: "2023-04-01", to: "2025-02-28" },
  role: "Solutions Architect",
  client: null,
  problem: "One storefront had to serve three markets with different tax rules.",
  approach: ["Split catalogue reads from the write path."],
  stackIds: ["nextjs"],
  clusterIds: ["enterprise-ecommerce", "solutions-architecture"],
  sample: true,
};

// What the glob of src/lib/content/modules.ts hands the loader: path → module namespace.
function modules(entries: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> {
  return Object.fromEntries(
    Object.entries(entries).map(([path, item]) => [path, { default: item }]),
  );
}

function build(entries: Readonly<Record<string, unknown>>) {
  return buildRegistry(agentConfig, parseContentEntries(entries));
}

const threeItems = modules({
  "/content/adr/cache-invalidation.ts": adr,
  "/content/case-study/headless-storefront.ts": caseStudy,
  "/content/stack/nextjs.ts": stack,
});

describe("agent.config.ts", () => {
  it("validates against AgentConfigSchema at module load", () => {
    expect(agentConfig.identity.uri).toBe("agent://giorgi-shubitidze");
    expect(agentConfig.graph.nodes).toHaveLength(9);
    expect(agentConfig.graph.edges).toHaveLength(8);
    expect(agentConfig.model.maxSteps).toBeLessThanOrEqual(4);
    expect(agentConfig.model.maxPromptChars).toBeLessThanOrEqual(300);
  });

  it("gives every memory node a unique cluster and every tool node a unique tool", () => {
    const clusters = agentConfig.graph.nodes.flatMap((node) =>
      node.cluster === undefined ? [] : [node.cluster],
    );
    const tools = agentConfig.graph.nodes.flatMap((node) =>
      node.tool === undefined ? [] : [node.tool],
    );
    expect(new Set(clusters).size).toBe(clusters.length);
    expect(new Set(tools).size).toBe(tools.length);
  });
});

describe("the module-level registry", () => {
  it("loads the real config and the real content directory", () => {
    expect(registry.config).toBe(agentConfig);
    expect(registry.clusters.map((cluster) => cluster.id)).toEqual([
      "enterprise-ecommerce",
      "solutions-architecture",
      "ai-harnesses",
    ]);
    expect(registry.featured).toHaveLength(4);
    // identity.sample is true until P-7 (#42), so this holds with or without content items.
    expect(registry.hasSamples).toBe(true);
  });
});

describe("a bad content file fails the load with its path and its field", () => {
  it("names the file and the failing field", () => {
    const broken = { ...adr, date: "02-06-2025" };
    expect(() => build(modules({ "/content/adr/cache-invalidation.ts": broken }))).toThrow(
      /\/content\/adr\/cache-invalidation\.ts/,
    );
    expect(() => build(modules({ "/content/adr/cache-invalidation.ts": broken }))).toThrow(/date/);
  });

  it("rejects an unknown kind", () => {
    expect(() => build(modules({ "/content/x.ts": { ...adr, kind: "note" } }))).toThrow(
      /\/content\/x\.ts/,
    );
  });

  it("rejects an item that is not an object", () => {
    expect(() => build(modules({ "/content/x.ts": undefined }))).toThrow(/\/content\/x\.ts/);
  });

  it("rejects a file that default-exports nothing", () => {
    expect(() => build({ "/content/x.ts": { named: adr } })).toThrow(
      /\/content\/x\.ts: must default-export one content item/,
    );
  });
});

describe("cross-references", () => {
  it("accepts the three well-formed items", () => {
    expect(build(threeItems).items).toHaveLength(3);
  });

  it("rejects two items sharing an id, naming both files", () => {
    expect(() =>
      build(
        modules({
          "/content/adr/one.ts": adr,
          "/content/adr/two.ts": { ...adr, title: "A second record" },
        }),
      ),
    ).toThrow(
      /\/content\/adr\/two\.ts: id 'adr-cache-invalidation' is already used by \/content\/adr\/one\.ts/,
    );
  });

  it("rejects a clusterIds entry that is not a memory node's cluster", () => {
    expect(() =>
      build(modules({ "/content/adr/one.ts": { ...adr, clusterIds: ["nowhere"] } })),
    ).toThrow(/\/content\/adr\/one\.ts: clusterIds names 'nowhere'/);
  });

  it("rejects a stackIds entry that is not a stack item", () => {
    expect(() =>
      build(
        modules({
          "/content/case-study/one.ts": { ...caseStudy, stackIds: ["no-such-stack"] },
        }),
      ),
    ).toThrow(/stackIds names 'no-such-stack'/);
  });
});

describe("the slug and URI map", () => {
  const built = build(threeItems);

  it("finds a node by slug and by uri", () => {
    expect(built.nodeBySlug("tool_adr_retriever")?.tool).toBe("search_adrs");
    expect(built.nodeByUri("memory://ai-harnesses")?.slug).toBe("memory_ai_harnesses");
    expect(built.nodeBySlug("nope")).toBeUndefined();
    expect(built.nodeByUri("memory://nope")).toBeUndefined();
  });

  it("maps read_memory to the memory node named by its cluster argument (D-002)", () => {
    for (const cluster of built.clusters) {
      expect(built.nodeForTool("read_memory", { cluster: cluster.id })?.slug).toBe(cluster.slug);
    }
    expect(built.nodeForTool("read_memory", { cluster: "nope" })).toBeUndefined();
    expect(built.nodeForTool("read_memory", {})).toBeUndefined();
    expect(built.nodeForTool("read_memory", "enterprise-ecommerce")).toBeUndefined();
  });

  it("maps every other tool by its node's tool field", () => {
    expect(built.nodeForTool("get_stack", {})?.slug).toBe("tool_nextjs_stack");
    expect(built.nodeForTool("search_adrs", {})?.slug).toBe("tool_adr_retriever");
    expect(built.nodeForTool("inspect_github", {})?.slug).toBe("tool_github_inspector");
    expect(built.nodeForTool("contact_dispatch", {})?.slug).toBe("tool_contact_dispatch");
    expect(built.nodeForTool("no_such_tool", {})).toBeUndefined();
  });
});

describe("items, lookups and ordering", () => {
  const built = build(threeItems);

  it("sorts by kind, then date descending, then id", () => {
    expect(built.items.map((item) => item.id)).toEqual([
      "adr-cache-invalidation",
      "case-headless-storefront",
      "nextjs",
    ]);
  });

  it("puts a later date first within a kind", () => {
    const older = { ...adr, id: "adr-older", date: "2024-01-01" };
    const newer = { ...adr, id: "adr-newer", date: "2026-01-01" };
    const ids = build(
      modules({ "/content/adr/a.ts": older, "/content/adr/b.ts": newer }),
    ).items.map((item) => item.id);
    expect(ids).toEqual(["adr-newer", "adr-older"]);
  });

  it("breaks a tie on id", () => {
    const first = { ...adr, id: "adr-aaa" };
    const second = { ...adr, id: "adr-bbb" };
    const ids = build(
      modules({ "/content/adr/z.ts": second, "/content/adr/a.ts": first }),
    ).items.map((item) => item.id);
    expect(ids).toEqual(["adr-aaa", "adr-bbb"]);
  });

  it("is stable across two builds of the same input", () => {
    const once = build(threeItems).items.map((item) => item.id);
    const twice = build(threeItems).items.map((item) => item.id);
    expect(once).toEqual(twice);
  });

  it("looks an item up by id and returns undefined for an unknown one", () => {
    expect(built.byId("nextjs")?.kind).toBe("stack");
    expect(built.byId("nope")).toBeUndefined();
  });

  it("returns a cluster's items and an empty list for an unknown cluster", () => {
    expect(built.byCluster("enterprise-ecommerce").map((item: ContentItem) => item.id)).toEqual([
      "adr-cache-invalidation",
      "case-headless-storefront",
    ]);
    expect(built.byCluster("ai-harnesses").map((item: ContentItem) => item.id)).toEqual(["nextjs"]);
    expect(built.byCluster("nope")).toEqual([]);
  });

  it("splits the items by kind", () => {
    expect(built.adrs).toHaveLength(1);
    expect(built.caseStudies).toHaveLength(1);
    expect(built.stack).toHaveLength(1);
  });

  it("reports samples from the items as well as from the identity", () => {
    expect(built.hasSamples).toBe(true);
    const noSamples = build(
      modules({ "/content/stack/nextjs.ts": { ...stack, sample: false } }),
    ).hasSamples;
    // identity.sample is still true in agent.config.ts, so the registry still reports samples.
    expect(noSamples).toBe(true);
  });
});
