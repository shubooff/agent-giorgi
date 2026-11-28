import { describe, expect, it } from "vitest";
import adrRun from "../fixtures/adr-run.json" with { type: "json" };
import type { CallState } from "../../src/lib/graph/state";
import { waterfallAxis, waterfallBars, waterfallLabel } from "../../src/lib/stage/waterfall";

// Rule 3 is the whole point of this suite: a bar's position is the call's recorded start offset
// and its width is the call's recorded duration. The fixture is the source of both, so the numbers
// below are read from the file rather than written here.

type FixtureEvent = {
  type: string;
  atMs: number;
  seq: number;
  callId?: string;
  nodeSlug?: string;
  tool?: string;
  durationMs?: number;
  totalMs?: number;
};

const events = adrRun.events as readonly FixtureEvent[];

function callsFromFixture(): readonly CallState[] {
  const byId = new Map<string, CallState>();
  for (const event of events) {
    if (event.type === "tool-call" && event.callId !== undefined) {
      byId.set(event.callId, {
        callId: event.callId,
        nodeSlug: event.nodeSlug ?? "",
        tool: event.tool ?? "",
        state: "open",
        approvalId: null,
        draft: null,
        seq: event.seq,
        startMs: event.atMs,
        durationMs: null,
      });
    }
    if (event.type === "tool-result" && event.callId !== undefined) {
      const call = byId.get(event.callId);
      if (call !== undefined) {
        byId.set(event.callId, { ...call, state: "done", durationMs: event.durationMs ?? null });
      }
    }
  }
  return [...byId.values()].toSorted((a, b) => a.seq - b.seq);
}

const totalMs = events.find((event) => event.type === "run-finish")?.totalMs ?? 0;

describe("waterfallBars", () => {
  it("places and sizes every bar from the fixture's own offsets", () => {
    const calls = callsFromFixture();
    const bars = waterfallBars(calls, totalMs);

    expect(bars).toHaveLength(calls.length);
    for (const [index, bar] of bars.entries()) {
      const call = calls[index];
      if (call === undefined) throw new Error("missing call");
      expect(bar.startMs).toBe(call.startMs);
      expect(bar.durationMs).toBe(call.durationMs);
      expect(bar.leftPercent).toBeCloseTo((call.startMs / totalMs) * 100, 6);
      expect(bar.widthPercent).toBeCloseTo(((call.durationMs ?? 0) / totalMs) * 100, 6);
    }
  });

  it("keeps every bar inside the track", () => {
    for (const bar of waterfallBars(callsFromFixture(), totalMs)) {
      expect(bar.leftPercent).toBeGreaterThanOrEqual(0);
      expect(bar.leftPercent + bar.widthPercent).toBeLessThanOrEqual(100);
    }
  });

  it("gives a call that never returned a minimum bar at its start offset", () => {
    const open: CallState = {
      callId: "call_open",
      nodeSlug: "tool_contact_dispatch",
      tool: "contact_dispatch",
      state: "awaiting-approval",
      approvalId: "a1",
      draft: null,
      seq: 1,
      startMs: 500,
      durationMs: null,
    };
    const [bar] = waterfallBars([open], 1000);
    expect(bar?.leftPercent).toBe(50);
    expect(bar?.widthPercent).toBeGreaterThan(0);
    expect(bar?.durationMs).toBeNull();
  });

  it("marks an errored call, so the bar can say so", () => {
    const errored: CallState = {
      callId: "call_bad",
      nodeSlug: "tool_adr_retriever",
      tool: "search_adrs",
      state: "error",
      approvalId: null,
      draft: null,
      seq: 1,
      startMs: 100,
      durationMs: null,
    };
    expect(waterfallBars([errored], 1000)[0]?.state).toBe("error");
  });

  it("renders nothing without a totalMs, and nothing for a run with no call", () => {
    expect(waterfallBars(callsFromFixture(), null)).toEqual([]);
    expect(waterfallBars(callsFromFixture(), 0)).toEqual([]);
    expect(waterfallBars([], totalMs)).toEqual([]);
  });
});

describe("waterfallLabel and waterfallAxis", () => {
  it("prints the call's own two numbers, and omits the duration it never had", () => {
    const [first] = waterfallBars(callsFromFixture(), totalMs);
    if (first === undefined) throw new Error("no bars");
    expect(waterfallLabel(first)).toBe(
      `${first.tool} · call +${first.startMs}ms · ${first.durationMs}ms measured`,
    );
    expect(waterfallLabel({ ...first, durationMs: null })).toBe(
      `${first.tool} · call +${first.startMs}ms`,
    );
  });

  it("ends the axis at run-finish's own totalMs", () => {
    expect(waterfallAxis(totalMs)).toEqual({ start: "0ms", end: `${totalMs}ms` });
  });
});
