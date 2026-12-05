import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readRecordedTrace } from "../../src/lib/replay/trace-file";

// What `/traces/<queryId>` reads at build time (spec 03 section 1, D-074). A file that is there
// and is not a trace fails `next build`, and rule 20 asks that the error name the file and the
// failing field, so a bad merge is found from the build's output alone.

const RECORDED = readFileSync(new URL("../../traces/fit.json", import.meta.url), "utf8");

function dirWith(name: string, text: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), "trace-file-"));
  writeFileSync(path.join(dir, name), text);
  return dir;
}

describe("readRecordedTrace", () => {
  it("returns the recorded trace, and null when there is no file", async () => {
    const dir = dirWith("fit.json", RECORDED);
    expect((await readRecordedTrace("fit", dir))?.queryId).toBe("fit");
    expect(await readRecordedTrace("roles", dir)).toBeNull();
    expect(await readRecordedTrace("../fit", dir)).toBeNull();
  });

  it("names the file when it is not JSON", async () => {
    const dir = dirWith("roles.json", RECORDED.slice(0, 40));
    await expect(readRecordedTrace("roles", dir)).rejects.toThrow(
      /^traces\/roles\.json is not JSON: /,
    );
  });

  it("names the file and the failing field when it is not a trace", async () => {
    const broken = { ...JSON.parse(RECORDED), queryId: "roles", recordedAt: 5 };
    const dir = dirWith("roles.json", JSON.stringify(broken));
    const error = await readRecordedTrace("roles", dir).then(
      () => null,
      (thrown: unknown) => thrown,
    );
    expect(error).toBeInstanceOf(Error);
    const { message } = error as Error;
    expect(message).toMatch(/^traces\/roles\.json is not a valid trace:\n/);
    expect(message).toContain("→ at recordedAt");
  });

  it("names the file when it holds another query", async () => {
    const dir = dirWith("roles.json", RECORDED);
    await expect(readRecordedTrace("roles", dir)).rejects.toThrow(
      "traces/roles.json holds query 'fit'",
    );
  });
});
