import { spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { describe, expect, it } from "vitest";
import { registry } from "../../src/lib/content/registry";

const repoRoot = path.resolve(import.meta.dirname, "../..");
const script = path.join(repoRoot, "scripts/check-content.mjs");

function run(...args: readonly string[]) {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  return { status: result.status, out: `${result.stdout}${result.stderr}` };
}

// The launch gate of D-016 and spec 01 section 5. It is meant to fail for the whole of M1 to M5,
// so this suite asserts that it does — a gate nobody has seen fail is not a gate.
describe("pnpm check:content as the launch gate", () => {
  it("exits non-zero while any sample content exists", () => {
    expect(registry.hasSamples).toBe(true);
    const { status, out } = run();
    expect(status).toBe(1);
    expect(out).toContain("remain (D-016)");
  });

  it("names every sample item by id, and the sample identity", () => {
    const { out } = run();
    for (const item of registry.items.filter((entry) => entry.sample)) {
      expect(out, item.id).toContain(`${item.id} carries sample: true`);
    }
    if (registry.config.identity.sample) {
      expect(out).toContain("identity.sample is true");
    }
  });

  it("validates and passes under --allow-samples, which is the pull request level's form", () => {
    const { status, out } = run("--allow-samples");
    expect(status).toBe(0);
    expect(out).toContain("cross-references resolve");
    expect(out).toContain("the launch gate did not run");
  });

  it("still validates the content when the gate is skipped, so the flag is not a way past rule 20", () => {
    const { out } = run("--allow-samples");
    expect(out).toContain(`${registry.items.length} content item(s)`);
  });

  it("rejects an unknown argument rather than ignoring it", () => {
    const { status, out } = run("--no-gate");
    expect(status).toBe(2);
    expect(out).toContain("unknown argument(s): --no-gate");
  });
}, 60_000);

describe("the gate is not wired into anything that runs per push", () => {
  it("is absent from pnpm check", async () => {
    const manifest: { scripts: Record<string, string> } = await import("../../package.json");
    expect(manifest.scripts.check).not.toContain("check:content");
    expect(manifest.scripts["check:content"]).toBe("node scripts/check-content.mjs");
  });
});
