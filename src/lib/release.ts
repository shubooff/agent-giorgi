import { z } from "zod";
import { RELEASE_TAG, RELEASE_TAG_MAX } from "./release-tag.mjs";
import { StackPackageSchema } from "@/lib/schema";
import { mcpRoute, releaseTag, stackMajors } from "./version";

// The release the page was built from (D-035 as amended by D-048). `src/lib/version.ts` is written
// by `scripts/write-version.mjs` at build time and git-ignored; this module is its boundary: the
// tag is parsed here, so a hand-edited or stale file fails the build rather than reaching the page.
//
// A release tag is `v` and a number (`v1`, `v1.2.0`, `v2.0.0-rc.1`), at most 64 characters: the
// rule is `src/lib/release-tag.mjs`, which the script that writes the module uses too, so a tag it
// keeps always parses here. The repository's `archive/*` tags and the owner's `milestone/<letter>`
// tags are not releases, so they never reach here.

export const ReleaseTagSchema = z.string().max(RELEASE_TAG_MAX).regex(RELEASE_TAG);

export type Release = {
  // The tag, or null when no release tag is reachable from the built commit (`untagged`).
  readonly tag: string | null;
  // The tag's release page, or null: with no tag there is no release to link to (D-048).
  readonly href: string | null;
};

export function releaseOf(tag: unknown, repository: string): Release {
  const parsed = ReleaseTagSchema.nullable().parse(tag);
  if (parsed === null) return { tag: null, href: null };
  const base = repository.replace(/\/+$/, "");
  return { tag: parsed, href: `${base}/releases/tag/${encodeURIComponent(parsed)}` };
}

export function currentRelease(repository: string): Release {
  return releaseOf(releaseTag, repository);
}

// The tag alone, for a surface that names the version without linking it: the MCP server's
// `serverInfo.version` (spec 05 section 1).
export function currentTag(): string | null {
  return ReleaseTagSchema.nullable().parse(releaseTag);
}

// The build facts the same module holds (D-052): each package's installed major version, or null
// when it is not installed, and whether the MCP server's route was in the tree. Parsed here like the
// tag, so a stale or hand-edited module fails the build rather than reaching the Colophon. A record
// keyed by an enum is exhaustive in Zod 4: every package once, and no other key.
export const BuildFactsSchema = z.strictObject({
  stack: z.record(StackPackageSchema, z.int().nonnegative().nullable()),
  mcpRoute: z.boolean(),
});

export type BuildFacts = z.infer<typeof BuildFactsSchema>;

export function buildFactsOf(stack: unknown, route: unknown): BuildFacts {
  return BuildFactsSchema.parse({ stack, mcpRoute: route });
}

export function currentBuild(): BuildFacts {
  return buildFactsOf(stackMajors, mcpRoute);
}
