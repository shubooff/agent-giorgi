// The build facts the Colophon shows beside the release tag (spec 03 section 5.5, D-052), in one
// place for both sides of the version module: `scripts/write-version.mjs`, which reads them from
// the tree at build time, and `src/lib/release.ts`, which parses what it wrote. Plain JavaScript
// with no imports, as `release-tag.mjs` is, so Node runs it in the script without a build step.

// The packages whose installed major version a Colophon row may name. The config's stack rows name
// one of these or none; a package that is not installed has no version, and its row is not shown
// (rule 3).
/** @type {readonly ["next", "ai", "mcp-handler", "zod", "zustand"]} */
export const STACK_PACKAGES = Object.freeze(["next", "ai", "mcp-handler", "zod", "zustand"]);

// The MCP server's route (spec 05 section 1). Until W-1 builds it, the MCP tab says the server is
// not served yet rather than let its snippet and its rows read as a live endpoint.
export const MCP_ROUTE = "src/app/api/mcp/route.ts";

/**
 * The major version in a package.json `version`, or null.
 * @param {unknown} version
 * @returns {number | null}
 */
export function majorOf(version) {
  if (typeof version !== "string") return null;
  const match = /^(\d+)\.\d+\.\d+/.exec(version);
  return match === null ? null : Number(match[1]);
}
