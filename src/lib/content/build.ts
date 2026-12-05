import {
  toolSchemas,
  type About,
  type AgentConfig,
  type Command,
  type ContactBlock,
  type ContentItem,
  type FeaturedQuery,
  type Lab,
  type Principle,
  type Project,
  type Role,
  type Skill,
  type ToolConfig,
  type ToolName,
} from "@/lib/schema";
import type { ContentFile } from "@/lib/content/load";
import { normalise, words } from "@/lib/normalise";

const CONFIG_PATH = "agent.config.ts";
const KIND_ORDER: readonly ContentItem["kind"][] = ["about", "skill", "project", "role", "lab"];

// What `byId` finds. A top-level item is itself; a principle and the contact block live inside the
// about item but have ids of their own, because the answer cards cite them separately and the
// grounding check reads ids (spec 01 section 1.4, D-019).
export type ContentEntry =
  | { readonly kind: "item"; readonly id: string; readonly item: ContentItem }
  | {
      readonly kind: "principle";
      readonly id: string;
      readonly principle: Principle;
      readonly about: About;
    }
  | {
      readonly kind: "contact";
      readonly id: string;
      readonly contact: ContactBlock;
      readonly about: About;
    };

export interface Registry {
  readonly config: AgentConfig;
  readonly about: About;
  readonly skills: readonly Skill[];
  readonly projects: readonly Project[];
  readonly roles: readonly Role[];
  readonly lab: readonly Lab[];
  readonly items: readonly ContentItem[];
  readonly byId: (id: string) => ContentEntry | undefined;
  readonly tools: readonly ToolConfig[];
  readonly modelTools: readonly ToolName[];
  readonly mcpTools: readonly ToolName[];
  readonly featured: readonly FeaturedQuery[];
  readonly commands: readonly Command[];
  readonly topicKeywords: readonly string[];
  readonly hasSamples: boolean;
}

// Projects by year and roles by their first year, newest first; everything else by id alone.
function yearOf(item: ContentItem): string | undefined {
  if (item.kind === "project") return item.year;
  if (item.kind === "role") return item.period.from;
  return undefined;
}

// Stable, so /llms.txt, /resume and the Markdown view are byte-identical across builds (spec 05).
function compare(a: ContentItem, b: ContentItem): number {
  const byKind = KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind);
  if (byKind !== 0) return byKind;
  const [left, right] = [yearOf(a), yearOf(b)];
  if (left !== undefined && right !== undefined && left !== right) return left < right ? 1 : -1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

// Every id a citation can name, with the file that holds it. The ids are unique across every kind,
// the principles and the contact block included.
function indexEntries(files: readonly ContentFile[]): Map<string, ContentEntry> {
  const entries = new Map<string, ContentEntry>();
  const pathById = new Map<string, string>();
  const add = (path: string, entry: ContentEntry): void => {
    const seen = pathById.get(entry.id);
    if (seen !== undefined) {
      throw new Error(`${path}: id '${entry.id}' is already used by ${seen}`);
    }
    pathById.set(entry.id, path);
    entries.set(entry.id, entry);
  };
  for (const { path, item } of files) {
    add(path, { kind: "item", id: item.id, item });
    if (item.kind === "about") {
      for (const principle of item.principles) {
        add(path, { kind: "principle", id: principle.id, principle, about: item });
      }
      add(path, { kind: "contact", id: item.contact.id, contact: item.contact, about: item });
    }
  }
  return entries;
}

function theAbout(files: readonly ContentFile[]): About {
  const abouts = files.filter((file) => file.item.kind === "about");
  const [first, second] = abouts;
  if (second !== undefined) {
    throw new Error(
      `${second.path}: a second about item; there is exactly one, and ${first?.path ?? "?"} holds it`,
    );
  }
  if (first === undefined || first.item.kind !== "about") {
    throw new Error("content/: no about item; there must be exactly one (content/about.ts)");
  }
  return first.item;
}

function checkProof(files: readonly ContentFile[], entries: Map<string, ContentEntry>): void {
  for (const { path, item } of files) {
    if (item.kind !== "skill" && item.kind !== "role") continue;
    for (const id of item.proof) {
      const entry = entries.get(id);
      if (entry?.kind !== "item" || entry.item.kind !== "project") {
        throw new Error(`${path}: proof names '${id}', which is not a project`);
      }
    }
  }
}

// An MCP query's input is re-parsed by its tool's own input schema here, so a query the tool would
// refuse fails the build rather than the recording (spec 01 section 1.3).
function checkMcpQueries(config: AgentConfig): void {
  config.featuredQueries.forEach((query, index) => {
    if (query.mcp === undefined) return;
    const parsed = toolSchemas[query.mcp.tool].input.safeParse(query.mcp.input);
    if (!parsed.success) {
      throw new Error(
        `${CONFIG_PATH}: featuredQueries[${index}] ('${query.id}') has an mcp.input that ${query.mcp.tool} refuses: ${parsed.error.issues.map((issue) => issue.message).join("; ")}`,
      );
    }
  });
}

// Function words carry no topic: "and" in "Claude and tool use" would let "the capital of France
// and Spain" through the on-topic check (review of batch b-3). Spec 01 section 2 lists them.
const STOP_WORDS: ReadonlySet<string> = new Set([
  "and",
  "the",
  "for",
  "with",
  "use",
  "using",
  "from",
  "into",
  "onto",
  "via",
  "per",
  "are",
  "was",
  "has",
  "had",
  "its",
  "our",
  "your",
  "you",
  "all",
  "any",
  "not",
  "but",
  "how",
  "what",
  "who",
  "why",
  "when",
  "where",
  "can",
  "out",
  "off",
  "one",
  "new",
]);

// Words of three characters or more from the content's own vocabulary, minus STOP_WORDS, so a
// content edit widens the gate's on-topic check without a config change (spec 01 section 2,
// spec 04 section 7.3).
function contentWords(items: readonly ContentItem[]): string[] {
  const phrases = items.flatMap((item) => {
    switch (item.kind) {
      case "skill":
        return [item.area, ...item.items.map((entry) => entry.name)];
      case "project":
        return [item.title, ...item.tags];
      case "role":
        return [item.title];
      default:
        return [];
    }
  });
  // Normalised as the gate normalises a question (NFKC, invisible characters dropped, lower case),
  // so a word in a compatibility form still matches (correctness 7 of the review of batch b-20).
  return phrases.flatMap((phrase) =>
    words(normalise(phrase)).filter((word) => word.length >= 3 && !STOP_WORDS.has(word)),
  );
}

function ofKind<K extends ContentItem["kind"]>(
  items: readonly ContentItem[],
  kind: K,
): Extract<ContentItem, { kind: K }>[] {
  return items.filter((item): item is Extract<ContentItem, { kind: K }> => item.kind === kind);
}

export function buildRegistry(config: AgentConfig, files: readonly ContentFile[]): Registry {
  const entries = indexEntries(files);
  const about = theAbout(files);
  checkProof(files, entries);
  checkMcpQueries(config);

  const items = files.map(({ item }) => item).sort(compare);
  const built = config.tools.filter((tool) => tool.status === "built");

  return {
    config,
    about,
    skills: ofKind(items, "skill"),
    projects: ofKind(items, "project"),
    roles: ofKind(items, "role"),
    lab: ofKind(items, "lab"),
    items,
    byId: (id) => entries.get(id),
    tools: config.tools,
    modelTools: built.map((tool) => tool.name),
    mcpTools: config.features.mcp
      ? built.filter((tool) => tool.mcp === "exposed").map((tool) => tool.name)
      : [],
    featured: config.featuredQueries,
    commands: config.commands,
    topicKeywords: [...new Set([...config.gate.topicKeywords, ...contentWords(items)])],
    hasSamples: config.identity.sample || items.some((item) => item.sample),
  };
}
