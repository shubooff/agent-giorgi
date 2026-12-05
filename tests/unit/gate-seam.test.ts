import { describe, expect, it } from "vitest";
import { lengthOnlyGate } from "../../src/lib/agent/gate";
import { GateResultEventSchema } from "../../src/lib/schema";

// S-1's gate seam (src/lib/agent/gate.ts): the length check runs for real, the other three say
// they were not run, and the result is always a valid gate-result. S-4 replaces it with spec 04
// section 7's gate and its own tests (tests/unit/gate.test.ts).
const limits = { maxPromptChars: 300 };

function asEvent(prompt: string): unknown {
  const { verdict, checks } = lengthOnlyGate(prompt, limits);
  return GateResultEventSchema.parse({ type: "gate-result", seq: 1, atMs: 0, verdict, checks });
}

describe("lengthOnlyGate", () => {
  it("passes a prompt within the limit and says how long it was", () => {
    const result = lengthOnlyGate("  What has he built?  ", limits);
    expect(result.verdict).toBe("pass");
    expect(result.checks[0]).toEqual({ name: "length", pass: true, detail: "18 / 300 characters" });
    expect(asEvent("What has he built?")).toBeTruthy();
  });

  it("refuses an empty or whitespace-only prompt (rule 24's length fixture)", () => {
    for (const prompt of ["", " \n\t "]) {
      const result = lengthOnlyGate(prompt, limits);
      expect(result.verdict).toBe("refuse");
      expect(result.checks[0]).toEqual({
        name: "length",
        pass: false,
        detail: "empty after trimming",
      });
      expect(asEvent(prompt)).toBeTruthy();
    }
  });

  it("refuses a prompt above a lower configured limit", () => {
    expect(lengthOnlyGate("x".repeat(50), { maxPromptChars: 40 }).verdict).toBe("refuse");
  });

  it("claims nothing for the checks it does not run", () => {
    const { checks } = lengthOnlyGate("anything", limits);
    for (const check of checks.slice(1)) expect(check.detail).toMatch(/not run yet/);
  });
});
