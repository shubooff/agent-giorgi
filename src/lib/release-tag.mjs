// What counts as a release tag (D-035 as amended by D-048 and D-050), in one place for both sides of
// the version module: `scripts/write-version.mjs`, which picks the tag at build time, and
// `src/lib/release.ts`, whose `ReleaseTagSchema` parses what the script wrote. Plain JavaScript with
// no imports, so Node runs it in the script without a build step and the page imports it as any
// module. A tag the script keeps therefore always parses, and a tag that would fail the page's
// schema falls back in the script instead of failing `next build` (review of batch b-9, finding 5).

// `v` and a number, optionally dotted and with a pre-release or build suffix (`v1`, `v1.2.0`,
// `v2.0.0-rc.1`).
export const RELEASE_TAG = /^v\d+(?:\.\d+){0,2}(?:[-+][0-9A-Za-z.-]+)?$/;

// The longest tag the page shows, as `run-start`'s `runId` is capped: a cap on what reaches the
// top bar, the boot's `release` line and the Colophon.
export const RELEASE_TAG_MAX = 64;

/**
 * Whether `tag` is a release tag the page accepts.
 * @param {string} tag
 * @returns {boolean}
 */
export function isReleaseTag(tag) {
  return tag.length <= RELEASE_TAG_MAX && RELEASE_TAG.test(tag);
}
