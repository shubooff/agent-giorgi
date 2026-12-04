// node scripts/write-version.mjs — D-035 as amended by D-048 and D-050. Writes
// src/lib/version.ts, the generated module that holds the release tag the top bar, the boot's
// `release` line and the Colophon show. The file is git-ignored, so `build`, `dev`, `typecheck` and
// `test` run this first and a fresh clone needs no other step (spec 00 section 2).
//
// The tag is the latest **release** tag reachable from HEAD: `git describe --tags --abbrev=0
// --match 'v[0-9]*'`, checked against `isReleaseTag` (the pattern and the page's length cap), and
// asked again past each nearer `v…` tag that fails it. A plain `git describe --tags` would name
// the repository's `archive/*` tags (D-033) or the owner's later `milestone/<letter>` tags as the
// release, and neither is one. With no release tag, or no git at all, the module holds `null` and
// the page reads `untagged`.
//
// Vercel's build clones shallowly (D-035), and a shallow clone holds neither the tags nor the
// history `git describe` walks. So when the repository is shallow and no release tag is found, the
// build first asks `origin` whether it has one at all (`git ls-remote`, which transfers only the
// matching refs); only then does it fetch the history and the tags once and ask again. Until the
// first release, a build therefore never unshallows for nothing (review of batch b-9, finding 4).
// If the remote cannot be asked or the fetch fails, the answer is `null`: the build never fails on
// the network. `--offline` never touches it: `dev`, `typecheck` and `test` pass it, so only `build`
// may reach the network.
//
// The module also holds the build facts the Colophon shows (spec 03 section 5.5, D-052): the major
// version of each package in `STACK_PACKAGES` as installed under `node_modules/` (null for one that
// is not), and whether the MCP server's route exists. They are read from the tree, never from the
// network, so `--offline` changes nothing about them.
//
// The file is rewritten only when its text changes, so `next dev` does not rebuild for nothing.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { RELEASE_TAG, RELEASE_TAG_MAX, isReleaseTag } from "../src/lib/release-tag.mjs";
import { MCP_ROUTE, STACK_PACKAGES, majorOf } from "../src/lib/stack-packages.mjs";

export const VERSION_FILE = "src/lib/version.ts";

// What counts as a release tag, pattern and length, is src/lib/release-tag.mjs: the same rule
// `ReleaseTagSchema` in src/lib/release.ts parses the module with (review of batch b-9, finding 5).
export { RELEASE_TAG, RELEASE_TAG_MAX, isReleaseTag };

// The glob `git describe` filters with; isReleaseTag then checks the whole name.
export const RELEASE_GLOB = "v[0-9]*";

// The remote a shallow build asks and fetches from.
const REMOTE = "origin";

// How long asking the remote, and the one fetch of a shallow build, may take before the answer is
// `untagged`.
const ASK_TIMEOUT_MS = 20_000;
const FETCH_TIMEOUT_MS = 60_000;

/**
 * Run git in `cwd`; null when git is missing or the command fails.
 * @param {string} cwd
 * @param {readonly string[]} args
 * @param {number} [timeout]
 * @returns {string | null}
 */
function git(cwd, args, timeout = 10_000) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8", timeout });
  if (result.error !== undefined || result.status !== 0) return null;
  return result.stdout.trim();
}

// How many malformed `v…` tags `describeRelease` steps past before it gives up: far more than a
// repository holds, and a bound on the loop.
const MAX_REJECTED = 100;

/**
 * The latest release tag reachable from HEAD in `cwd`, or null. `git describe` names the nearest
 * `v…` tag; when that one is not a release tag, it is excluded and git asks again, so a malformed
 * nearer tag never hides an older release (review of batch b-9, finding 6).
 * @param {string} cwd
 * @returns {string | null}
 */
export function describeRelease(cwd) {
  /** @type {string[]} */
  const rejected = [];
  while (rejected.length <= MAX_REJECTED) {
    // A tag name cannot hold `*`, `?`, `[` or a backslash (git check-ref-format): it is its own
    // glob.
    const exclude = rejected.flatMap((tag) => ["--exclude", tag]);
    const tag = git(cwd, ["describe", "--tags", "--abbrev=0", "--match", RELEASE_GLOB, ...exclude]);
    if (tag === null) return null;
    if (isReleaseTag(tag)) return tag;
    rejected.push(tag);
  }
  return null;
}

/**
 * Whether the remote has a release tag, from its refs alone; false when it cannot be asked.
 * @param {string} cwd
 * @returns {boolean}
 */
export function remoteHasRelease(cwd) {
  const refs = git(cwd, ["ls-remote", "--tags", REMOTE, RELEASE_GLOB], ASK_TIMEOUT_MS);
  if (refs === null) return false;
  return refs
    .split("\n")
    .map((line) => line.split("\t")[1] ?? "")
    .map((ref) => ref.replace(/^refs\/tags\//, "").replace(/\^\{\}$/, ""))
    .some((tag) => isReleaseTag(tag));
}

/**
 * The release tag, fetching the history and tags of a shallow clone once unless `offline`, and
 * only when the remote has a release tag to find.
 * @param {string} cwd
 * @param {{ offline: boolean }} options
 * @returns {{ tag: string | null, fetched: boolean }}
 */
export function releaseTag(cwd, options) {
  const tag = describeRelease(cwd);
  if (tag !== null || options.offline) return { tag, fetched: false };
  if (git(cwd, ["rev-parse", "--is-shallow-repository"]) !== "true" || !remoteHasRelease(cwd)) {
    return { tag: null, fetched: false };
  }
  const fetched = git(cwd, ["fetch", "--quiet", "--unshallow", "--tags", REMOTE], FETCH_TIMEOUT_MS);
  return { tag: fetched === null ? null : describeRelease(cwd), fetched: fetched !== null };
}

/**
 * @typedef {{ stack: Readonly<Record<string, number | null>>, mcpRoute: boolean }} BuildFacts
 */

/** What a tree with nothing installed and no MCP route gives. @type {BuildFacts} */
export const NO_BUILD = Object.freeze({
  stack: Object.freeze(Object.fromEntries(STACK_PACKAGES.map((name) => [name, null]))),
  mcpRoute: false,
});

/**
 * The installed major version of `name` under `root`, or null when it is not installed.
 * @param {string} root
 * @param {string} name
 * @returns {number | null}
 */
export function installedMajor(root, name) {
  try {
    const manifest = JSON.parse(
      readFileSync(path.join(root, "node_modules", name, "package.json"), "utf8"),
    );
    return majorOf(manifest?.version);
  } catch {
    return null;
  }
}

/**
 * The build facts of the tree at `root`.
 * @param {string} root
 * @returns {BuildFacts}
 */
export function readBuild(root) {
  return {
    stack: Object.fromEntries(STACK_PACKAGES.map((name) => [name, installedMajor(root, name)])),
    mcpRoute: existsSync(path.join(root, MCP_ROUTE)),
  };
}

/**
 * The module's text, formatted as `oxfmt` would leave it.
 * @param {string | null} tag
 * @param {BuildFacts} [build]
 * @returns {string}
 */
export function renderVersion(tag, build = NO_BUILD) {
  if (tag !== null && !isReleaseTag(tag)) throw new Error(`'${tag}' is not a release tag`);
  const majors = STACK_PACKAGES.map((name) => {
    const major = build.stack[name] ?? null;
    if (major !== null && !Number.isInteger(major)) throw new Error(`'${name}' has no major`);
    const key = /^[a-z]+$/.test(name) ? name : JSON.stringify(name);
    return `  ${key}: ${major === null ? "null" : String(major)},`;
  });
  return [
    "// Generated by scripts/write-version.mjs (D-035, D-048, D-052). Git-ignored; never edit it by",
    "// hand. The latest release tag (`v…`) reachable from the commit that was built, or null for none.",
    `export const releaseTag: string | null = ${tag === null ? "null" : JSON.stringify(tag)};`,
    "",
    "// The installed major version of each package the Colophon may name, or null (D-052).",
    "export const stackMajors: Readonly<Record<string, number | null>> = {",
    ...majors,
    "};",
    "",
    "// Whether the MCP server's route exists in the tree that was built (D-052).",
    `export const mcpRoute: boolean = ${build.mcpRoute ? "true" : "false"};`,
    "",
  ].join("\n");
}

/**
 * @param {readonly string[]} argv
 * @param {string} [root]
 * @returns {number}
 */
export function main(argv, root = path.resolve(import.meta.dirname, "..")) {
  const unknown = argv.filter((arg) => arg !== "--offline");
  if (unknown.length > 0) {
    console.error(`write-version: unknown argument ${unknown.join(" ")}; only --offline exists.`);
    return 2;
  }
  const { tag, fetched } = releaseTag(root, { offline: argv.includes("--offline") });
  const text = renderVersion(tag, readBuild(root));
  const file = path.join(root, VERSION_FILE);
  if (existsSync(file) && readFileSync(file, "utf8") === text) return 0;
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
  console.log(
    `write-version: ${VERSION_FILE} holds ${tag ?? "no release tag (untagged)"}${fetched ? ", after fetching the tags of a shallow clone" : ""}.`,
  );
  return 0;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}
