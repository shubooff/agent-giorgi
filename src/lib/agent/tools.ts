import { registry } from "@/lib/content/registry";
import {
  GetStackOutputSchema,
  ReadMemoryOutputSchema,
  SearchAdrsOutputSchema,
  StackEntrySchema,
  type ContentItem,
  type GetStackInput,
  type GetStackOutput,
  type ReadMemoryInput,
  type ReadMemoryOutput,
  type SearchAdrsInput,
  type SearchAdrsOutput,
} from "@/lib/schema";

// The read tools of spec 01 section 4: pure functions over the registry, with no model and no
// network. Every output is parsed before it is returned, so a tool cannot leak an unvalidated
// shape even if the code above it changes (rule 1). inspect_github is A-7 (it has the only network
// call) and contact_dispatch is A-5; both have their schemas in src/lib/schema/tool.ts already.

function titleOf(item: ContentItem): string {
  return item.kind === "stack" ? item.name : item.title;
}

export async function readMemory(input: ReadMemoryInput): Promise<ReadMemoryOutput> {
  const cluster = registry.clusters.find((entry) => entry.id === input.cluster);
  const items = cluster === undefined ? [] : registry.byCluster(cluster.id);

  return ReadMemoryOutputSchema.parse({
    cluster:
      cluster === undefined
        ? null
        : { id: cluster.id, label: cluster.label, caption: cluster.caption },
    items: items.map((item) => ({
      id: item.id,
      kind: item.kind,
      title: titleOf(item),
      sample: item.sample,
    })),
    itemCount: items.length,
  });
}

export async function getStack(input: GetStackInput): Promise<GetStackOutput> {
  const rows = registry.stack.filter(
    (entry) =>
      (input.category === undefined || entry.category === input.category) &&
      (input.depth === undefined || entry.depth === input.depth),
  );
  const present = new Set(rows.map((row) => row.category));

  return GetStackOutputSchema.parse({
    rows: rows.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      depth: row.depth,
      since: row.since,
      note: row.note,
      sample: row.sample,
    })),
    itemCount: rows.length,
    // The schema's enum order, not the order the rows happen to arrive in, so the matrix's columns
    // are the same on every call.
    categories: StackEntrySchema.shape.category.options.filter((category) => present.has(category)),
  });
}

export async function searchAdrs(input: SearchAdrsInput): Promise<SearchAdrsOutput> {
  // Case-insensitive substring over title, context and tags. There is no ranking model and this
  // spec does not claim one (spec 01, section 4).
  const query = input.query?.toLowerCase();
  const tag = input.tag?.toLowerCase();

  const matches = registry.adrs.filter((adr) => {
    const byQuery =
      query === undefined ||
      [adr.title, adr.context, ...adr.tags].some((field) => field.toLowerCase().includes(query));
    const byTag = tag === undefined || adr.tags.some((value) => value.toLowerCase() === tag);
    return byQuery && byTag;
  });

  // registry.items is already ordered by date descending within a kind, so the most recent survive
  // the slice.
  const adrs = matches.slice(0, input.limit);

  return SearchAdrsOutputSchema.parse({
    adrs: adrs.map((adr) => ({
      id: adr.id,
      title: adr.title,
      date: adr.date,
      status: adr.status,
      context: adr.context,
      naive: adr.naive,
      enterprise: adr.enterprise,
      consequences: adr.consequences,
      sample: adr.sample,
    })),
    itemCount: adrs.length,
  });
}
