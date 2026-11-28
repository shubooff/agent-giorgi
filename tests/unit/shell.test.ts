import { describe, expect, it } from "vitest";
import { MODES, moveTab } from "../../src/components/strip/modes";
import { runAttrForPhase } from "../../src/components/shell/run-store";
import { AgentPhaseSchema } from "../../src/lib/schema";

describe("moveTab — the tablist keyboard pattern (spec 07 section 5)", () => {
  it("moves right and wraps at the end", () => {
    expect(moveTab("ArrowRight", 0, 3)).toBe(1);
    expect(moveTab("ArrowRight", 1, 3)).toBe(2);
    expect(moveTab("ArrowRight", 2, 3)).toBe(0);
  });

  it("moves left and wraps at the start", () => {
    expect(moveTab("ArrowLeft", 2, 3)).toBe(1);
    expect(moveTab("ArrowLeft", 1, 3)).toBe(0);
    expect(moveTab("ArrowLeft", 0, 3)).toBe(2);
  });

  it("jumps to the ends", () => {
    expect(moveTab("Home", 2, 3)).toBe(0);
    expect(moveTab("End", 0, 3)).toBe(2);
  });

  it("returns null for a key the tablist does not handle, so the caller does not preventDefault", () => {
    for (const key of ["ArrowUp", "ArrowDown", "Tab", "Enter", " ", "k", "Escape"]) {
      expect(moveTab(key, 1, 3), key).toBeNull();
    }
  });

  it("handles a single tab and an empty tablist", () => {
    expect(moveTab("ArrowRight", 0, 1)).toBe(0);
    expect(moveTab("ArrowLeft", 0, 1)).toBe(0);
    expect(moveTab("ArrowRight", 0, 0)).toBeNull();
  });

  it("treats an index outside the list as the first tab rather than returning one", () => {
    expect(moveTab("ArrowRight", -1, 3)).toBe(1);
    expect(moveTab("ArrowLeft", 9, 3)).toBe(2);
  });

  it("has one id per value of data-mode (spec 02 section 2)", () => {
    expect(MODES.map((mode) => mode.id)).toEqual(["human", "trace", "mcp"]);
  });
});

describe("runAttrForPhase — data-run is derived from the phase (spec 02 section 2)", () => {
  it("maps each phase to its attribute value", () => {
    expect(runAttrForPhase("IDLE")).toBe("idle");
    expect(runAttrForPhase("PLANNING")).toBe("running");
    expect(runAttrForPhase("ROUTING")).toBe("running");
    expect(runAttrForPhase("SYNTHESIZING")).toBe("running");
    expect(runAttrForPhase("AWAITING_APPROVAL")).toBe("awaiting-approval");
    expect(runAttrForPhase("VERIFIED")).toBe("finished");
    expect(runAttrForPhase("FAILED")).toBe("finished");
    expect(runAttrForPhase("ERROR")).toBe("finished");
  });

  it("is total over the phase enum, so a new phase cannot fall through", () => {
    for (const phase of AgentPhaseSchema.options) {
      expect(["idle", "running", "awaiting-approval", "finished"]).toContain(
        runAttrForPhase(phase),
      );
    }
  });
});
