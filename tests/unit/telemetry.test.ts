import { describe, expect, it } from "vitest";
import type { Usage } from "../../src/lib/schema";
import { runFinishTelemetry, verdictTelemetry } from "../../src/lib/telemetry/events";

// Rule 3: every number in these strings is a field of the event that was handed in. The cases below
// are the ones where a plausible number could be invented instead — a missing token count, and a
// verdict whose reason is the evaluator's own sentence.

const usage = (over: Partial<Usage> = {}): Usage => ({
  inputTokens: 2411,
  outputTokens: 318,
  steps: 3,
  finishReason: "stop",
  ...over,
});

describe("runFinishTelemetry", () => {
  it("is the run's own totals, in the order the footer shows them", () => {
    expect(runFinishTelemetry(usage(), 2182)).toBe("2182ms · 2411/318 TOK · 3 STEPS · stop");
  });

  it("leaves a missing token count empty rather than writing a zero", () => {
    expect(runFinishTelemetry(usage({ outputTokens: null }), 2182)).toBe(
      "2182ms · 2411/ TOK · 3 STEPS · stop",
    );
    expect(runFinishTelemetry(usage({ inputTokens: null, outputTokens: null }), 2182)).toBe(
      "2182ms · / TOK · 3 STEPS · stop",
    );
  });

  it("shows a real zero as a zero", () => {
    // The contact run's `run-finish` carries zeros, and they are true: no model ran (spec 03 §5).
    expect(runFinishTelemetry(usage({ inputTokens: 0, outputTokens: 0, steps: 1 }), 460)).toBe(
      "460ms · 0/0 TOK · 1 STEPS · stop",
    );
  });
});

describe("verdictTelemetry", () => {
  it("names the first failing check with the evaluator's own detail", () => {
    const line = verdictTelemetry(
      [
        { name: "schema", pass: true, detail: "two blocks parsed" },
        { name: "grounding", pass: false, detail: "adr-009 was cited and never returned" },
        { name: "tool-use", pass: true, detail: "two tools ran" },
        { name: "completion", pass: true, detail: "finishReason stop" },
      ],
      "failed",
    );
    expect(line).toBe(
      "SCHEMA ✓ · GROUNDING ✗ · TOOL USE ✓ · COMPLETION ✓ · adr-009 was cited and never returned",
    );
  });
});
