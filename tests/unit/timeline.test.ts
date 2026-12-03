import { describe, expect, it } from "vitest";
import { bySeq, lanes } from "@/lib/run/lanes";
import { reduceAll } from "@/lib/run/reducer";
import { initialState } from "@/lib/run/state";
import { type DrawnSegment, drawTimeline } from "@/lib/run/timeline";
import type { AgentEvent, ToolCallEvent } from "@/lib/schema";
import agentConfig from "../../agent.config";
import { TimelineView } from "@/components/board/TimelineView";
import { fitRun, indexOf, mcpRun, sequence, toolErrorRun } from "./helpers/runs";

// Spec 02 §8 and spec 07 §3.6: the timeline as drawn. Every left, width and name is checked against
// the recorded atMs and durationMs of the fixture it came from, and the words against the v19 boards
// (Desktop-running, Desktop-trace, Desktop-mcp), which were drawn from the same runs.

const IDLE = "no run yet";

function accepted(events: readonly AgentEvent[]): readonly AgentEvent[] {
  return reduceAll(initialState(), events).events;
}

// The board's way: the run's own events and the answer channel's, in seq order (D-044).
function drawn(events: readonly AgentEvent[]): ReturnType<typeof drawTimeline> {
  const answer = events.filter((event) => event.type === "text-delta" || event.type === "block");
  return drawTimeline(lanes(bySeq(accepted(events), answer)), IDLE);
}

function names(view: ReturnType<typeof drawTimeline>): readonly string[] {
  return view.rows.flatMap((row) => row.segments.map((segment) => segment.name));
}

function segment(view: ReturnType<typeof drawTimeline>, prefix: string): DrawnSegment | undefined {
  return view.rows.flatMap((row) => row.segments).find((entry) => entry.text.startsWith(prefix));
}

// The running board: the main run paused at its third call (the state route's `running`).
const RUNNING = fitRun().slice(0, indexOf(fitRun(), "tool-call", 2) + 1);

describe("drawTimeline()", () => {
  it("with no run: the idle meta, no rows and the axis at zero", () => {
    expect(drawTimeline(lanes([]), IDLE)).toEqual({
      empty: true,
      live: false,
      meta: IDLE,
      rows: [],
      eventsLabel: "events",
      ticks: [],
      now: 0,
      axis: ["0 ms", "", ""],
    });
  });

  it("while live: the running board's meta, axis, names and the open bars", () => {
    const view = drawn(RUNNING);
    expect(view).toMatchObject({
      empty: false,
      live: true,
      meta: "running · 2.4 s",
      axis: ["0 ms", "1.4 s", "2.7 s"],
    });
    expect(names(view)).toEqual([
      "pass · 840 ms (t 0–840 ms)",
      "context · 340 ms (t 840–1180 ms)",
      "plan · 1.2 s (t 1200–2400 ms)",
      "#1 get_roles · open (t 2400–2420 ms)",
      "#2 get_skills · open (t 2410–2420 ms)",
      "#3 get_projects · open (t 2420–2420 ms)",
    ]);
    const open = view.rows.flatMap((row) => row.segments).filter((entry) => entry.open);
    expect(open.map((entry) => entry.text)).toEqual([
      "#1 get_roles",
      "#2 get_skills",
      "#3 get_projects",
    ]);
    expect(view.ticks.map((tick) => tick.open)).toEqual([
      ...Array.from({ length: view.ticks.length - 1 }, () => false),
      true,
    ]);
    // The now line is at the last event, 2420 ms, on an axis of 2420 × 1.12.
    expect(view.now).toBeCloseTo(1 / 1.12, 10);
  });

  it("places every segment and tick at its recorded atMs, in percent of the axis", () => {
    for (const events of [RUNNING, fitRun(), mcpRun(), toolErrorRun()]) {
      const timeline = lanes(bySeq(accepted(events), []));
      const view = drawTimeline(timeline, IDLE);
      const flat = timeline.rows.flatMap((row) => row.segments);
      view.rows
        .flatMap((row) => row.segments)
        .forEach((entry, index) => {
          const source = flat[index];
          expect(source).toBeDefined();
          if (source === undefined) return;
          const endMs = source.endMs ?? timeline.nowMs;
          expect(entry.left).toBeCloseTo((source.startMs / timeline.axisMs) * 100, 10);
          expect(entry.width).toBeCloseTo(((endMs - source.startMs) / timeline.axisMs) * 100, 10);
        });
      expect(view.ticks.map((tick) => tick.left)).toEqual(
        timeline.ticks.map((tick) => (tick.atMs / timeline.axisMs) * 100),
      );
    }
  });

  it("a tool bar spans its call's atMs to its result's, and its name carries the durationMs", () => {
    const run = fitRun();
    const view = drawn(run);
    const axisMs = 6080;
    const calls = run.filter((event): event is ToolCallEvent => event.type === "tool-call");
    calls.forEach((call, index) => {
      const result = run.find(
        (event) => event.type === "tool-result" && event.callId === call.callId,
      );
      expect(result?.type).toBe("tool-result");
      if (result?.type !== "tool-result") return;
      const bar = segment(view, `#${index + 1} `);
      expect(bar?.left).toBeCloseTo((call.atMs / axisMs) * 100, 10);
      expect(bar?.width).toBeCloseTo((result.durationMs / axisMs) * 100, 10);
      expect(bar?.name).toBe(
        `#${index + 1} ${call.tool} · ${result.durationMs} ms (t ${call.atMs}–${result.atMs} ms)`,
      );
    });
  });

  it("once done: the trace board's meta, axis and names, nothing open", () => {
    const view = drawn(fitRun());
    expect(view).toMatchObject({
      live: false,
      meta: "4 calls · 6.1 s",
      axis: ["0 ms", "3.0 s", "6.1 s"],
      now: 1,
    });
    expect(names(view)).toEqual([
      "pass · 840 ms (t 0–840 ms)",
      "context · 340 ms (t 840–1180 ms)",
      "plan · 1.2 s (t 1200–2400 ms)",
      "read · 950 ms (t 2950–3900 ms)",
      "compose · 1.8 s (t 4180–6020 ms)",
      "#1 get_roles · 380 ms (t 2400–2780 ms)",
      "#4 get_projects · 260 ms (t 3900–4160 ms)",
      "#2 get_skills · 520 ms (t 2410–2930 ms)",
      "#3 get_projects · 410 ms (t 2420–2830 ms)",
    ]);
    expect(view.rows.flatMap((row) => row.segments).some((entry) => entry.open)).toBe(false);
    expect(view.ticks.some((tick) => tick.open)).toBe(false);
    // The boards tick the answer channel too: all 25 events.
    expect(view.ticks).toHaveLength(fitRun().length);
  });

  it("an MCP run: the MCP board's meta, axis and single bar", () => {
    const view = drawn(mcpRun());
    expect(view).toMatchObject({ meta: "1 call · 46 ms", axis: ["0 ms", "500 ms", "1.0 s"] });
    expect(view.rows.map((row) => row.key)).toEqual(["tools-1"]);
    expect(names(view)).toEqual(["#1 get_skills · 41 ms (t 3–44 ms)"]);
  });

  it("a tool error marks its bar; an open bar of a finished run has no result and is marked", () => {
    const errored = drawn(toolErrorRun());
    const marked = errored.rows.flatMap((row) => row.segments).filter((entry) => entry.error);
    expect(marked).toHaveLength(1);
    expect(marked[0]?.name).toMatch(/ · error \(t \d+–\d+ ms\)$/);

    const head = fitRun().slice(0, indexOf(fitRun(), "tool-call") + 1);
    const failed: AgentEvent[] = [
      ...head,
      { type: "run-error", seq: head.length, atMs: 2500, message: "stream ended" },
    ];
    const view = drawn(failed);
    expect(view.live).toBe(false);
    expect(segment(view, "#1 ")).toMatchObject({
      open: false,
      error: true,
      name: "#1 get_roles · no result (t 2400–2500 ms)",
    });
    expect(view.meta).toBe("1 call · 2.5 s");
  });

  it("ticks take their signal from the event type", () => {
    const view = drawn(toolErrorRun());
    const signals = new Map(view.ticks.map((tick) => [tick.title.split(" · ")[1], tick.signal]));
    expect(signals.get("run-start")).toBe("eval");
    expect(signals.get("gate-result")).toBe("eval");
    expect(signals.get("context-ready")).toBe("context");
    expect(signals.get("tool-call")).toBe("tool");
    expect(signals.get("tool-error")).toBe("hitl");
    expect(signals.get("step-start")).toBe("agent");
  });
});

// Review of batch b-8, finding 6: two bars in one row can start at the same atMs (a call whose result
// returns in the same millisecond, then another call at that millisecond), so a segment's key cannot
// be its kind and its left. The view is rendered as a function and its rows' children read.
describe("TimelineView's keys", () => {
  type Node = { readonly key?: string | null; readonly props?: Readonly<Record<string, unknown>> };

  function rowsOf(node: unknown, found: (readonly Node[])[] = []): (readonly Node[])[] {
    if (Array.isArray(node)) {
      for (const child of node) rowsOf(child, found);
      return found;
    }
    if (typeof node !== "object" || node === null || !("props" in node)) return found;
    const { props } = node as Node;
    if (props?.className === "run__t") {
      const children = props.children;
      found.push(Array.isArray(children) ? (children as readonly Node[]) : []);
    }
    return rowsOf(props?.children, found);
  }

  it("are distinct in a row where two bars start at the same millisecond", () => {
    const opening = fitRun().slice(0, indexOf(fitRun(), "step-start") + 1);
    const at = opening.at(-1)?.atMs ?? 0;
    const events = [
      ...opening,
      ...sequence(
        [
          {
            type: "tool-call",
            atMs: at + 100,
            callId: "c1",
            step: 1,
            tool: "get_roles",
            input: {},
          },
          {
            type: "tool-result",
            atMs: at + 100,
            callId: "c1",
            tool: "get_roles",
            summary: "1 role",
            durationMs: 0,
            itemCount: 1,
            sourceIds: ["role-tech-lead"],
          },
          {
            type: "tool-call",
            atMs: at + 100,
            callId: "c2",
            step: 1,
            tool: "get_skills",
            input: {},
          },
        ],
        opening.length,
      ),
    ];
    const view = drawTimeline(lanes(accepted(events)), IDLE);
    const row = view.rows.find((entry) => entry.segments.length === 2);
    expect(row?.segments.map((entry) => entry.left)).toEqual([
      row?.segments[0]?.left,
      row?.segments[0]?.left,
    ]);

    const rendered = TimelineView({ ui: agentConfig.ui.timeline, view });
    const rows = rowsOf(rendered).filter((children) => children.length > 0);
    expect(rows.length).toBeGreaterThan(0);
    for (const children of rows) {
      const keys = children.map((child) => child.key);
      expect(keys.every((key) => typeof key === "string" && key.length > 0)).toBe(true);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});
