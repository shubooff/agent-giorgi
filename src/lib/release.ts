import { z } from "zod";
import { RELEASE_TAG, RELEASE_TAG_MAX } from "./release-tag.mjs";
import { releaseTag } from "./version";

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
