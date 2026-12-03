import { describe, expect, it } from "vitest";
import { bySeq, lanes, type Segment } from "@/lib/run/lanes";
import { reduceAll } from "@/lib/run/reducer";
import { initialState } from "@/lib/run/state";
import type { AgentEvent } from "@/lib/schema";
import {
  contactApproved,
  contactDenied,
  contactRun,
  FIXTURE_NAMES,
  fitRun,
  fixture,
  indexOf,
  mcpRun,
  refusedRun,
  toolErrorRun,
} from "./helpers/runs";

// Spec 02 §8. lanes() reads RunState.events, which is what the reducer accepted, so each case
// builds the timeline from the reduced run rather than from the raw sequence.

function timeline(events: readonly AgentEvent[]): ReturnType<typeof lanes> {
  return lanes(reduceAll(initialState(), events).events);
}

function atMs(events: readonly AgentEvent[], type: AgentEvent["type"], nth = 0): number {
  return events[indexOf(events, type, nth)]?.atMs ?? -1;
}

function segments(events: readonly AgentEvent[], key: string): readonly Segment[] {
  return timeline(events).rows.find((row) => row.key === key)?.segments ?? [];
}

// The main run cut after its first call, ended by a run-error: what a live run that failed looks like.
function erroredRun(): AgentEvent[] {
  const head = fitRun().slice(0, indexOf(fitRun(), "tool-call") + 1);
  return [...head, { type: "run-error", seq: head.length, atMs: 2000, message: "stream ended" }];
}

const RUNS = {
  fit: fitRun(),
  "fit-live-after-step-1": fitRun().slice(0, indexOf(fitRun(), "step-finish") + 1),
  "fit-live-in-step-3": fitRun().slice(0, indexOf(fitRun(), "step-start", 2) + 1),
  refused: refusedRun(),
  "tool-error": toolErrorRun(),
  mcp: mcpRun(),
  contact: contactRun(),
  "contact-approved": contactApproved(),
  "contact-denied": contactDenied(),
};

// Every named fixture of spec 03 section 9.1, two live prefixes of the main run, and the contact
// runs, which stay in code (spec 03 section 8.1).
const SNAPSHOTS: Readonly<Record<string, readonly AgentEvent[]>> = {
  ...Object.fromEntries(FIXTURE_NAMES.map((name) => [name, fixture(name).events])),
  "fit-run-live-after-step-1": RUNS["fit-live-after-step-1"],
  "fit-run-live-in-step-3": RUNS["fit-live-in-step-3"],
  contact: RUNS.contact,
  "contact-approved": RUNS["contact-approved"],
  "contact-denied": RUNS["contact-denied"],
};

describe("lanes()", () => {
  it.each(Object.keys(SNAPSHOTS))("the lanes of %s match the committed snapshot", (name) => {
    expect(timeline(SNAPSHOTS[name] ?? [])).toMatchSnapshot();
  });

  it("gate and context segments start and end at the recorded atMs", () => {
    const run = RUNS.fit;
    expect(segments(run, "gate")).toEqual([
      {
        kind: "gate",
        startMs: 0,
        endMs: atMs(run, "gate-result"),
        label: "pass",
        callId: null,
        error: false,
      },
    ]);
    expect(segments(run, "context")).toEqual([
      {
        kind: "context",
        startMs: atMs(run, "gate-result"),
        endMs: atMs(run, "context-ready"),
        label: "context",
        callId: null,
        error: false,
      },
    ]);
  });

  it("the agent lane: plan to the first call, read from a finish to the next call, compose", () => {
    const run = RUNS.fit;
    expect(segments(run, "agent").map((s) => [s.kind, s.startMs, s.endMs])).toEqual([
      ["plan", atMs(run, "step-start"), atMs(run, "tool-call")],
      ["read", atMs(run, "step-finish"), atMs(run, "tool-call", 3)],
      ["compose", atMs(run, "step-finish", 1), atMs(run, "step-finish", 2)],
    ]);
  });

  it("while live, the read after a finished step is open", () => {
    const agent = segments(RUNS["fit-live-after-step-1"], "agent");
    expect(agent.at(-1)).toMatchObject({ kind: "read", endMs: null });
  });

  it("three concurrent calls pack into three lanes; a later call reuses the first free one", () => {
    const rows = timeline(RUNS.fit).rows.filter((row) => row.key.startsWith("tools-"));
    expect(rows.map((row) => [row.key, row.label, row.segments.map((s) => s.label)])).toEqual([
      ["tools-1", "tools", ["#1 get_roles", "#4 get_projects"]],
      ["tools-2", "", ["#2 get_skills"]],
      ["tools-3", "", ["#3 get_projects"]],
    ]);
    const run = RUNS.fit;
    expect(rows[1]?.segments[0]).toMatchObject({
      startMs: atMs(run, "tool-call", 1),
      endMs: atMs(run, "tool-result", 2),
      callId: "c2",
    });
  });

  it("a tool error ends its bar at the error's atMs and marks it", () => {
    const run = RUNS["tool-error"];
    expect(segments(run, "tools-1")[0]).toMatchObject({
      kind: "tool",
      startMs: atMs(run, "tool-call"),
      endMs: atMs(run, "tool-error"),
      error: true,
    });
    expect(
      timeline(RUNS.fit)
        .rows.flatMap((row) => row.segments)
        .some((segment) => segment.error),
    ).toBe(false);
  });

  it("an open bar never ends, and a call in flight opens a new lane beside it", () => {
    const run = RUNS.fit.slice(0, indexOf(RUNS.fit, "tool-call", 1) + 1);
    const rows = timeline(run).rows.filter((row) => row.key.startsWith("tools-"));
    expect(rows.map((row) => row.segments.map((s) => s.endMs))).toEqual([[null], [null]]);
  });

  it("a draft_contact bar is hitl and ends at its approval-request", () => {
    const run = RUNS.contact;
    expect(segments(run, "tools-1")).toEqual([
      {
        kind: "hitl",
        startMs: atMs(run, "tool-call"),
        endMs: atMs(run, "approval-request"),
        label: "#1 draft_contact",
        callId: "k1",
        error: false,
      },
    ]);
  });

  it("events after run-finish are not on the timeline", () => {
    const approved = timeline(RUNS["contact-approved"]);
    expect(approved).toEqual(timeline(RUNS.contact));
    expect(approved.ticks.map((tick) => tick.type)).not.toContain("approval-response");
  });

  it("a refused run shows the gate row alone; an MCP run has no gate or context row", () => {
    expect(timeline(RUNS.refused).rows.map((row) => row.key)).toEqual(["gate"]);
    expect(timeline(RUNS.mcp).rows.map((row) => row.key)).toEqual(["tools-1"]);
  });

  it("the axis: max(1500, now × 1.12) while live, max(1000, totalMs) once done", () => {
    const early = timeline(RUNS.fit.slice(0, 3));
    expect(early).toMatchObject({ live: true, nowMs: 1180, axisMs: 1500 });
    const late = timeline(RUNS["fit-live-in-step-3"]);
    expect(late).toMatchObject({ live: true, nowMs: 4190, axisMs: 4190 * 1.12 });
    expect(timeline(RUNS.fit)).toMatchObject({ live: false, nowMs: 6080, axisMs: 6080, calls: 4 });
    expect(timeline(RUNS.mcp)).toMatchObject({ live: false, nowMs: 46, axisMs: 1000 });
  });

  it("one tick per accepted event, at its atMs; the run state never holds the answer channel", () => {
    const run = RUNS.fit;
    const ticks = timeline(run).ticks;
    const accepted = run.filter((event) => event.type !== "text-delta" && event.type !== "block");
    expect(ticks).toEqual(accepted.map((e) => ({ atMs: e.atMs, type: e.type, seq: e.seq })));
  });

  it("bySeq ticks the answer channel in seq order and changes no segment (D-044)", () => {
    const run = RUNS.fit;
    const accepted = reduceAll(initialState(), run).events;
    const answer = run.filter((event) => event.type === "text-delta" || event.type === "block");
    const merged = lanes(bySeq(accepted, answer));
    expect(merged.ticks).toEqual(run.map((e) => ({ atMs: e.atMs, type: e.type, seq: e.seq })));
    expect(merged.rows).toEqual(lanes(accepted).rows);
    expect(merged).toMatchObject({ nowMs: 6080, axisMs: 6080, totalMs: 6080, live: false });
    expect(bySeq(accepted, [])).toBe(accepted);
  });

  it("carries run-finish's totalMs, and none before it or after a run-error", () => {
    expect(timeline(RUNS.fit).totalMs).toBe(6080);
    expect(timeline(RUNS.mcp).totalMs).toBe(46);
    expect(timeline(RUNS["fit-live-in-step-3"]).totalMs).toBeNull();
    expect(timeline(erroredRun()).totalMs).toBeNull();
    expect(timeline(erroredRun())).toMatchObject({ live: false, nowMs: 2000, axisMs: 2000 });
  });

  it("is a function of the events alone: the same events give the same timeline", () => {
    // The pacer (U-4) changes when events are applied, never their atMs; applying the same events
    // one at a time or all at once gives the same accepted events and so the same numbers.
    let state = initialState();
    for (const event of RUNS.fit) state = reduceAll(state, [event]);
    expect(lanes(state.events)).toEqual(timeline(RUNS.fit));
    expect(lanes([])).toEqual({
      rows: [],
      ticks: [],
      nowMs: 0,
      axisMs: 1000,
      live: false,
      calls: 0,
      totalMs: null,
    });
  });
});
