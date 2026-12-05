import { describe, expect, it } from "vitest";
import { checkRowStyle } from "@/components/board/card-views";
import { registry } from "@/lib/content/registry";

// #213, D-072: the gate's check row tells board.css how many checks it holds and how many
// characters their labels are, so the row's gaps can narrow by exactly what the chips overflow.
// tests/e2e/gate-row.spec.ts measures the row itself in the browser.

describe("checkRowStyle", () => {
  it("counts the config's checks and their labels' characters", () => {
    const { checks } = registry.config.gate;
    expect(checkRowStyle(checks)).toEqual({
      "--check-count": checks.length,
      "--check-chars": checks.map((check) => check.label).join("").length,
    });
    // length, injection, on topic, personal data: the four of D-030.
    expect(checkRowStyle(checks)).toEqual({ "--check-count": 4, "--check-chars": 36 });
  });

  it("counts a character outside the basic plane once, as it is drawn", () => {
    expect(
      checkRowStyle([
        { name: "length", label: "ab" },
        { name: "injection", label: "\u{1F600}" },
      ]),
    ).toEqual({ "--check-count": 2, "--check-chars": 3 });
  });
});
