import {
  ContentKindSchema,
  ReadMemoryInputSchema,
  type Adr,
  type AgentConfig,
  type CaseStudy,
  type ContentItem,
  type FeaturedQuery,
  type GraphNode,
  type StackEntry,
} from "@/lib/schema";
import { type ContentEntry } from "@/lib/content/load";

export interface Cluster {
  readonly id: string;
  readonly label: string;
  readonly caption: string;
  readonly slug: string;
}

export interface Registry {
  readonly config: AgentConfig;
  readonly nodes: readonly GraphNode[];
  readonly nodeBySlug: (slug: string) => GraphNode | undefined;
  readonly nodeByUri: (uri: string) => GraphNode | undefined;
  readonly nodeForTool: (tool: string, input: unknown) => GraphNode | undefined;
  readonly items: readonly ContentItem[];
  readonly byId: (id: string) => ContentItem | undefined;
  readonly byCluster: (clusterId: string) => readonly ContentItem[];
  readonly adrs: readonly Adr[];
  readonly caseStudies: readonly CaseStudy[];
  readonly stack: readonly StackEntry[];
  readonly clusters: readonly Cluster[];
  readonly featured: readonly FeaturedQuery[];
  readonly hasSamples: boolean;
}

const READ_MEMORY = "read_memory";
const KIND_ORDER = ContentKindSchema.options;

function dateOf(item: ContentItem): string | undefined {
  if (item.kind === "adr") return item.date;
  if (item.kind === "case-study") return item.period.from;
  return undefined;
}

// Stable so /llms.txt, /resume and the Markdown view are byte-identical across builds.
function compare(a: ContentItem, b: ContentItem): number {
  const byKind = KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind);
  if (byKind !== 0) return byKind;
  const [left, right] = [dateOf(a), dateOf(b)];
  if (left !== right) {
    if (left === undefined) return 1;
    if (right === undefined) return -1;
    return left < right ? 1 : -1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function clustersOf(config: AgentConfig): readonly Cluster[] {
  return config.graph.nodes
    .filter((node) => node.kind === "memory")
    .map((node) => {
      if (node.cluster === undefined) {
        throw new Error(`agent.config.ts: memory node '${node.slug}' has no cluster`);
      }
      return { id: node.cluster, label: node.label, caption: node.caption, slug: node.slug };
    });
}

function checkReferences(entries: readonly ContentEntry[], clusters: readonly Cluster[]): void {
  const clusterIds = new Set(clusters.map((cluster) => cluster.id));
  const pathById = new Map<string, string>();
  const stackIds = new Set(
    entries.filter(({ item }) => item.kind === "stack").map(({ item }) => item.id),
  );

  for (const { path, item } of entries) {
    const seen = pathById.get(item.id);
    if (seen !== undefined) {
      throw new Error(`${path}: id '${item.id}' is already used by ${seen}`);
    }
    pathById.set(item.id, path);

    for (const clusterId of item.clusterIds) {
      if (!clusterIds.has(clusterId)) {
        throw new Error(
          `${path}: clusterIds names '${clusterId}', which is not a memory node's cluster in agent.config.ts (${[...clusterIds].join(", ")})`,
        );
      }
    }
    if (item.kind === "case-study") {
      for (const stackId of item.stackIds) {
        if (!stackIds.has(stackId)) {
          throw new Error(`${path}: stackIds names '${stackId}', which is not a stack item id`);
        }
      }
    }
  }
}

export function buildRegistry(config: AgentConfig, entries: readonly ContentEntry[]): Registry {
  const clusters = clustersOf(config);
  checkReferences(entries, clusters);

  const items = entries.map(({ item }) => item).sort(compare);
  const bySlug = new Map(config.graph.nodes.map((node) => [node.slug, node]));
  const byUri = new Map(config.graph.nodes.map((node) => [node.uri, node]));
  const byToolName = new Map(
    config.graph.nodes.flatMap((node) =>
      node.tool === undefined ? [] : [[node.tool, node] as const],
    ),
  );
  const byClusterSlug = new Map(
    config.graph.nodes.flatMap((node) =>
      node.cluster === undefined ? [] : [[node.cluster, node] as const],
    ),
  );
  const itemById = new Map(items.map((item) => [item.id, item]));
  const itemsByCluster = new Map<string, ContentItem[]>(
    clusters.map((cluster) => [cluster.id, []]),
  );
  for (const item of items) {
    for (const clusterId of item.clusterIds) {
      itemsByCluster.get(clusterId)?.push(item);
    }
  }

  return {
    config,
    nodes: config.graph.nodes,
    nodeBySlug: (slug) => bySlug.get(slug),
    nodeByUri: (uri) => byUri.get(uri),
    // The one place a tool call becomes a node (D-002): read_memory has no node of its own and
    // lights the memory node named by its cluster argument, so a duplicate cluster would make
    // this guess — AgentConfigSchema's check 3 is what stops that.
    nodeForTool: (tool, input) => {
      if (tool === READ_MEMORY) {
        const parsed = ReadMemoryInputSchema.safeParse(input);
        return parsed.success ? byClusterSlug.get(parsed.data.cluster) : undefined;
      }
      return byToolName.get(tool);
    },
    items,
    byId: (id) => itemById.get(id),
    byCluster: (clusterId) => itemsByCluster.get(clusterId) ?? [],
    adrs: items.filter((item): item is Adr => item.kind === "adr"),
    caseStudies: items.filter((item): item is CaseStudy => item.kind === "case-study"),
    stack: items.filter((item): item is StackEntry => item.kind === "stack"),
    clusters,
    featured: config.featuredQueries,
    hasSamples: config.identity.sample || items.some((item) => item.sample),
  };
}
