import type { AgentConfig, FeaturedQuery } from "@/lib/schema";

// Which featured query is the contact one, from the config alone. Apart from
// `contact-sequence.ts`, which is server-only, so that `pnpm trace:record` can use it under plain
// Node to leave that query out (spec 04 section 9, D-074) instead of restating the rule (rule 12).

/** The contact chip's query: the featured query the `draft_contact` tool names in the config. */
export function contactQuery(config: AgentConfig): FeaturedQuery {
  const id = config.tools.find((tool) => tool.name === "draft_contact")?.query ?? null;
  const query = config.featuredQueries.find((candidate) => candidate.id === id);
  if (query === undefined) throw new Error("the config names no featured query for draft_contact");
  return query;
}
