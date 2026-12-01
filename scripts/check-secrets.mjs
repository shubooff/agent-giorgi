// pnpm check:secrets — rule 23 of docs/specs/00-conventions.md section 4.
//
// gitleaks is pinned by version and by the sha256 of its release archive, downloaded once into
// .cache/gitleaks/<version>/ and reused. The checksum is verified before the archive is unpacked,
// so a replaced release does not become a trusted binary.
//
// Two modes, as the spec describes them:
//   --range <a>..<b>   one range only, for when the full scan gets slow; nothing passes it today
//   (default)          `gitleaks git` over the full history, which CI's static job and the
//                      pre-push hook both run (lefthook.yml says why the hook takes it all)
//
// Checksums: github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_checksums.txt

import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";

const VERSION = "8.30.1";

const ARCHIVES = {
  "darwin-arm64": {
    name: `gitleaks_${VERSION}_darwin_arm64.tar.gz`,
    sha256: "b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5",
  },
  "darwin-x64": {
    name: `gitleaks_${VERSION}_darwin_x64.tar.gz`,
    sha256: "dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709",
  },
  "linux-x64": {
    name: `gitleaks_${VERSION}_linux_x64.tar.gz`,
    sha256: "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb",
  },
  "linux-arm64": {
    name: `gitleaks_${VERSION}_linux_arm64.tar.gz`,
    sha256: "e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080",
  },
};

const repoRoot = path.resolve(import.meta.dirname, "..");
const cacheDir = path.join(repoRoot, ".cache", "gitleaks", VERSION);
const binary = path.join(cacheDir, "gitleaks");

function fail(message) {
  console.error(`check:secrets: ${message}`);
  process.exit(1);
}

async function ensureBinary() {
  if (existsSync(binary)) return binary;

  const key = `${process.platform}-${process.arch}`;
  const archive = ARCHIVES[key];
  if (archive === undefined) {
    fail(
      `no gitleaks ${VERSION} archive is pinned for ${key}. Add its name and sha256 from the release's checksums.txt to scripts/check-secrets.mjs.`,
    );
  }

  const url = `https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}/${archive.name}`;
  console.log(`check:secrets: fetching gitleaks ${VERSION} for ${key}`);

  const response = await fetch(url);
  if (!response.ok) fail(`downloading ${url} failed with ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());

  const actual = createHash("sha256").update(bytes).digest("hex");
  if (actual !== archive.sha256) {
    fail(
      `checksum mismatch for ${archive.name}\n  expected ${archive.sha256}\n  got      ${actual}`,
    );
  }

  const staging = mkdtempSync(path.join(tmpdir(), "gitleaks-"));
  try {
    const tarball = path.join(staging, archive.name);
    writeFileSync(tarball, bytes);
    mkdirSync(cacheDir, { recursive: true });
    const untar = spawnSync("tar", ["-xzf", tarball, "-C", cacheDir, "gitleaks"], {
      stdio: "inherit",
    });
    if (untar.status !== 0) fail("unpacking the gitleaks archive failed");
    chmodSync(binary, 0o755);
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }

  return binary;
}

function parseRange(argv) {
  const at = argv.indexOf("--range");
  if (at === -1) return undefined;
  const value = argv[at + 1];
  if (value === undefined || value.startsWith("--")) fail("--range needs a value, like a..b");
  return value;
}

const range = parseRange(process.argv.slice(2));
const exe = await ensureBinary();

const args = ["git", "--no-banner", "--redact", "--config", path.join(repoRoot, ".gitleaks.toml")];
if (range !== undefined) args.push("--log-opts", range);
args.push(repoRoot);

const run = spawnSync(exe, args, { stdio: "inherit" });
if (run.error !== undefined) fail(`running gitleaks failed: ${run.error.message}`);

if (run.status === 0) {
  const config = await readFile(path.join(repoRoot, ".gitleaks.toml"), "utf8");
  // The stanza, not the prose about it: `[allowlist]` is the deprecated singular form, and the word
  // appears in this file's own comment explaining why it is not used, so matching it reported on
  // the comment and would have kept saying so after both stanzas were deleted.
  const allowed = /^\s*\[\[allowlists]]/m.test(config);
  console.log(
    `check:secrets: gitleaks ${VERSION} found no leaks in ${
      range ?? "the full history"
    }${allowed ? " (repository allowlist applied)" : ""}`,
  );
}

process.exit(run.status ?? 1);
