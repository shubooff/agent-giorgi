import { spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { describe, expect, it } from "vitest";
import manifest from "../../package.json";
import { registry } from "../../src/lib/content/registry";

const repoRoot = path.resolve(import.meta.dirname, "../..");
const script = path.join(repoRoot, "scripts/check-content.mjs");

function run(...args: readonly string[]): { status: number | null; out: string } {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  return { status: result.status, out: `${result.stdout}${result.stderr}` };
}

// The release gate of D-016 and spec 01 section 5. It is meant to fail until W-6 replaces the
// samples, so this suite asserts that it does: a gate nobody has seen fail is not a gate.
describe("pnpm check:content as the release gate", () => {
  it("exits non-zero while any sample content exists, naming every sample", () => {
    expect(registry.hasSamples).toBe(true);
    const { status, out } = run();
    expect(status).toBe(1);
    expect(out).toContain("remain (D-016)");
    for (const item of registry.items.filter((entry) => entry.sample)) {
      expect(out, item.id).toContain(`${item.id} carries sample: true`);
    }
    expect(out).toContain("identity.sample is true");
  });

  it("validates and passes under --allow-samples, which still runs the validation", () => {
    const { status, out } = run("--allow-samples");
    expect(status).toBe(0);
    expect(out).toContain(`${registry.items.length} content item(s)`);
    expect(out).toContain("cross-references resolve");
    expect(out).toContain("the release gate did not run");
  });

  it("rejects an unknown argument rather than ignoring it", () => {
    const { status, out } = run("--no-gate");
    expect(status).toBe(2);
    expect(out).toContain("unknown argument(s): --no-gate");
  });
}, 60_000);

describe("the gate is not wired into anything that runs per push", () => {
  it("is absent from pnpm check", () => {
    expect(manifest.scripts.check).not.toContain("check:content");
    expect(manifest.scripts["check:content"]).toBe("node scripts/check-content.mjs");
  });
});
