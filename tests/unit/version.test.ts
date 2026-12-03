import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  RELEASE_TAG,
  RELEASE_TAG_MAX,
  VERSION_FILE,
  describeRelease,
  isReleaseTag,
  main,
  releaseTag,
  renderVersion,
} from "../../scripts/write-version.mjs";
import { ReleaseTagSchema, releaseOf } from "@/lib/release";

// D-035 as amended by D-048: `scripts/write-version.mjs` writes src/lib/version.ts from the latest
// release tag (`v…`) reachable from HEAD, never from the repository's `archive/*` tags or the
// owner's `milestone/<letter>` tags, and `untagged` (null) when there is none. Each case runs the
// script against a throwaway repository, so what it reads is real git output.

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function git(cwd: string, ...args: string[]): void {
  const result = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: "t",
      GIT_AUTHOR_EMAIL: "t@example.com",
      GIT_COMMITTER_NAME: "t",
      GIT_COMMITTER_EMAIL: "t@example.com",
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_CONFIG_NOSYSTEM: "1",
    },
  });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
}

function repo(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "write-version-"));
  dirs.push(dir);
  git(dir, "init", "--quiet", "--initial-branch=main");
  return dir;
}

function shallow(dir: string): boolean {
  const result = spawnSync("git", ["rev-parse", "--is-shallow-repository"], {
    cwd: dir,
    encoding: "utf8",
  });
  return result.stdout.trim() === "true";
}

function commit(dir: string, name: string): void {
  writeFileSync(path.join(dir, name), name);
  git(dir, "add", name);
  git(dir, "commit", "--quiet", "--no-gpg-sign", "-m", name);
}

describe("the release tag", () => {
  it("is null when the only tags are archive and milestone tags, as in the repository today", () => {
    const dir = repo();
    commit(dir, "a");
    git(dir, "tag", "archive/batch-m1");
    git(dir, "tag", "-a", "milestone/u", "-m", "milestone");
    commit(dir, "b");
    expect(describeRelease(dir)).toBeNull();
    expect(releaseTag(dir, { offline: true })).toEqual({ tag: null, fetched: false });
  });

  it("is the latest v-tag reachable from HEAD, past a later milestone tag", () => {
    const dir = repo();
    commit(dir, "a");
    git(dir, "tag", "v1");
    commit(dir, "b");
    git(dir, "tag", "-a", "v1.2.0", "-m", "release");
    commit(dir, "c");
    git(dir, "tag", "milestone/w");
    expect(describeRelease(dir)).toBe("v1.2.0");
  });

  it("ignores a v-tag that is not reachable from HEAD", () => {
    const dir = repo();
    commit(dir, "a");
    git(dir, "checkout", "--quiet", "-b", "side");
    commit(dir, "side");
    git(dir, "tag", "v9");
    git(dir, "checkout", "--quiet", "main");
    commit(dir, "b");
    expect(describeRelease(dir)).toBeNull();
  });

  it("ignores a tag that starts like a release and is not one", () => {
    const dir = repo();
    commit(dir, "a");
    git(dir, "tag", "v1-is-not/a-release");
    expect(describeRelease(dir)).toBeNull();
  });

  it("is null outside a repository, and does not fetch for a clone that is not shallow", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "write-version-none-"));
    dirs.push(dir);
    expect(releaseTag(dir, { offline: false })).toEqual({ tag: null, fetched: false });
    const full = repo();
    commit(full, "a");
    expect(releaseTag(full, { offline: false })).toEqual({ tag: null, fetched: false });
  });

  it("fetches the history and tags of a shallow clone once, as Vercel's build clones, unless offline", () => {
    const origin = repo();
    commit(origin, "a");
    git(origin, "tag", "v1.0.0");
    commit(origin, "b");
    commit(origin, "c");
    const parent = mkdtempSync(path.join(tmpdir(), "write-version-shallow-"));
    dirs.push(parent);
    git(parent, "clone", "--quiet", "--depth", "1", `file://${origin}`, "clone");
    const clone = path.join(parent, "clone");
    expect(describeRelease(clone)).toBeNull();
    expect(releaseTag(clone, { offline: true })).toEqual({ tag: null, fetched: false });
    expect(releaseTag(clone, { offline: false })).toEqual({ tag: "v1.0.0", fetched: true });
  });

  // Review of batch b-9, finding 4: a shallow clone whose remote has no release tag yet asks the
  // remote first and fetches nothing, so it stays shallow.
  it("does not fetch a shallow clone whose remote has no release tag", () => {
    const origin = repo();
    commit(origin, "a");
    git(origin, "tag", "archive/batch-m1");
    git(origin, "tag", "v1-is-not/a-release");
    commit(origin, "b");
    const parent = mkdtempSync(path.join(tmpdir(), "write-version-shallow-"));
    dirs.push(parent);
    git(parent, "clone", "--quiet", "--depth", "1", `file://${origin}`, "clone");
    const clone = path.join(parent, "clone");
    expect(releaseTag(clone, { offline: false })).toEqual({ tag: null, fetched: false });
    expect(shallow(clone)).toBe(true);
  });

  it("does not fail when the remote cannot be reached", () => {
    const origin = repo();
    commit(origin, "a");
    git(origin, "tag", "v1.0.0");
    commit(origin, "b");
    const parent = mkdtempSync(path.join(tmpdir(), "write-version-shallow-"));
    dirs.push(parent);
    git(parent, "clone", "--quiet", "--depth", "1", `file://${origin}`, "clone");
    const clone = path.join(parent, "clone");
    rmSync(origin, { recursive: true, force: true });
    expect(releaseTag(clone, { offline: false })).toEqual({ tag: null, fetched: false });
  });

  // Review of batch b-9, finding 5: the page's schema caps a tag at 64 characters, and so does the
  // script, so a longer tag falls back instead of failing the build.
  it("ignores a release tag longer than the page's schema allows", () => {
    const long = `v1.0.0-${"a".repeat(RELEASE_TAG_MAX - 6)}`;
    expect(long.length).toBe(RELEASE_TAG_MAX + 1);
    expect(RELEASE_TAG.test(long)).toBe(true);
    expect(isReleaseTag(long)).toBe(false);
    expect(ReleaseTagSchema.safeParse(long).success).toBe(false);
    const edge = long.slice(0, -1);
    expect(isReleaseTag(edge)).toBe(true);
    expect(ReleaseTagSchema.safeParse(edge).success).toBe(true);

    const dir = repo();
    commit(dir, "a");
    git(dir, "tag", long);
    expect(describeRelease(dir)).toBeNull();
    expect(main(["--offline"], dir)).toBe(0);
    expect(readFileSync(path.join(dir, VERSION_FILE), "utf8")).toBe(renderVersion(null));
    expect(() => renderVersion(long)).toThrow(/not a release tag/);
  });

  // Review of batch b-9, finding 6: a malformed nearer `v…` tag does not hide an older release.
  it("is the newest valid release tag reachable from HEAD, past malformed nearer ones", () => {
    const dir = repo();
    commit(dir, "a");
    git(dir, "tag", "v1.0.0");
    commit(dir, "b");
    git(dir, "tag", "v2.0.0.0");
    commit(dir, "c");
    git(dir, "tag", "v2_wip");
    commit(dir, "d");
    git(dir, "tag", `v3.0.0-${"a".repeat(RELEASE_TAG_MAX)}`);
    commit(dir, "e");
    expect(describeRelease(dir)).toBe("v1.0.0");
    // The review's own example, `v2-wip`, is a well-formed pre-release, so it is the release.
    expect(isReleaseTag("v2-wip")).toBe(true);
    git(dir, "tag", "v2-wip");
    expect(describeRelease(dir)).toBe("v2-wip");
  });

  it("accepts v1, v1.2.0 and a pre-release, and nothing else", () => {
    for (const tag of ["v1", "v1.2", "v1.2.0", "v2.0.0-rc.1"]) {
      expect(RELEASE_TAG.test(tag)).toBe(true);
      expect(ReleaseTagSchema.safeParse(tag).success).toBe(true);
    }
    for (const tag of ["1.0.0", "archive/batch-m1", "milestone/u", "v", "vx", "v1.2.3.4"]) {
      expect(RELEASE_TAG.test(tag)).toBe(false);
      expect(ReleaseTagSchema.safeParse(tag).success).toBe(false);
    }
  });
});

describe("the version module", () => {
  it("holds null or the tag, and refuses anything that is not a release tag", () => {
    expect(renderVersion(null)).toContain("export const releaseTag: string | null = null;");
    expect(renderVersion("v1.2.0")).toContain('export const releaseTag: string | null = "v1.2.0";');
    expect(() => renderVersion("archive/batch-m1")).toThrow(/not a release tag/);
  });

  it("is written by main into src/lib/version.ts, offline, and only --offline is accepted", () => {
    const dir = repo();
    commit(dir, "a");
    git(dir, "tag", "v3");
    expect(main(["--offline"], dir)).toBe(0);
    expect(readFileSync(path.join(dir, VERSION_FILE), "utf8")).toBe(renderVersion("v3"));
    expect(main(["--fetch"], dir)).toBe(2);
  });

  it("is read through the schema: untagged has no link, a tag links to its release", () => {
    const repository = "https://github.com/shubooff/agent-giorgi";
    expect(releaseOf(null, repository)).toEqual({ tag: null, href: null });
    expect(releaseOf("v1.2.0", `${repository}/`)).toEqual({
      tag: "v1.2.0",
      href: `${repository}/releases/tag/v1.2.0`,
    });
    expect(() => releaseOf("milestone/u", repository)).toThrow();
  });
});
