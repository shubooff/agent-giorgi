import { z } from "zod";
import { releaseTag } from "./version";

// The release the page was built from (D-035 as amended by D-048). `src/lib/version.ts` is written
// by `scripts/write-version.mjs` at build time and git-ignored; this module is its boundary: the
// tag is parsed here, so a hand-edited or stale file fails the build rather than reaching the page.
//
// A release tag is `v` and a number (`v1`, `v1.2.0`, `v2.0.0-rc.1`); the script's RELEASE_TAG is
// the same pattern. The repository's `archive/*` tags and the owner's `milestone/<letter>` tags are
// not releases, so they never reach here.

export const ReleaseTagSchema = z
  .string()
  .max(64)
  .regex(/^v\d+(?:\.\d+){0,2}(?:[-+][0-9A-Za-z.-]+)?$/);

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
