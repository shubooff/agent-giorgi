import type { AgentEventType } from "@/lib/schema";
import { liveAxisMs, type RowKey, type Segment, type SegmentKind, type Timeline } from "./lanes";
import { formatMs } from "./selectors";

// Spec 02 §8 and spec 07 §3.6: the timeline as it is drawn — each segment and tick placed in
// percent of the axis, the axis labels, the meta line and each segment's accessible name. A pure
// function of `lanes()`, so every position and every number on it is a recorded `atMs`, or, while
// the stage clock runs, a time between the last released event and the next (rule 3, D-053): nothing
// here reads a clock or measures the page; the clock's time is passed in (`atStage`).

// The signal colour an event's tick takes (spec 07 §3.6, v18's map): the gate's events in the
// evaluator's colour, context in context's, the tools' in the tools', an error or the human's
// decision in hitl's, and everything else in the agent's.
export type TickSignal = "eval" | "context" | "tool" | "hitl" | "agent";

const EVENTS_LABEL = "events";

const TICK_SIGNAL: Readonly<Partial<Record<AgentEventType, TickSignal>>> = {
  "run-start": "eval",
  "gate-result": "eval",
  "context-ready": "context",
  "tool-call": "tool",
  "tool-result": "tool",
  "tool-error": "hitl",
  "approval-request": "hitl",
  "run-error": "hitl",
};

export type DrawnSegment = {
  // Unique in its row: the call id of a tool's bar, else the kind and the bar's place in the row. Two
  // bars may start at the same millisecond, so the left edge is not a key (review of batch b-8,
  // finding 6).
  readonly key: string;
  readonly kind: SegmentKind;
  // Percent of the axis.
  readonly left: number;
  readonly width: number;
  readonly text: string;
  // The label, the measured duration and the offsets: the title and the accessible name.
  readonly name: string;
  // Still open while the run is live: drawn to the last event, in its signal colour.
  readonly open: boolean;
  // Closed by a tool-error, or still open when the run ended (no result came).
  readonly error: boolean;
};

export type DrawnRow = {
  readonly key: RowKey;
  readonly label: string;
  readonly segments: readonly DrawnSegment[];
};

export type DrawnTick = {
  readonly seq: number;
  readonly left: number;
  readonly signal: TickSignal;
  readonly open: boolean;
  readonly title: string;
};

export type TimelineDrawing = {
  // No run yet: the empty sentence and the axis at zero.
  readonly empty: boolean;
  readonly live: boolean;
  readonly meta: string;
  readonly rows: readonly DrawnRow[];
  // The events row's label, beside the rows' own from lanes().
  readonly eventsLabel: string;
  readonly ticks: readonly DrawnTick[];
  // The now line, as a fraction of the track: at the last event, or the stage clock's time between
  // it and the next (D-053); never the wall clock.
  readonly now: number;
  readonly axis: readonly [start: string, half: string, end: string];
};

// The timeline drawn at the stage clock's display time (D-053 item 2): open segments, the now line,
// the axis and the meta line follow it; nothing else changes, because every closed segment and
// every tick is a released event's. Only while the run is live and the time is past the last
// released event; otherwise the timeline as `lanes()` gave it, at the last event's `atMs`.
export function atStage(timeline: Timeline, stageMs: number | null): Timeline {
  if (stageMs === null || !timeline.live || !(stageMs > timeline.nowMs)) return timeline;
  return { ...timeline, nowMs: stageMs, axisMs: liveAxisMs(stageMs) };
}

function percent(ms: number, axisMs: number): number {
  return (ms / axisMs) * 100;
}

function calls(count: number): string {
  return `${count} ${count === 1 ? "call" : "calls"}`;
}

function drawSegment(segment: Segment, index: number, timeline: Timeline): DrawnSegment {
  const endMs = segment.endMs ?? timeline.nowMs;
  const open = segment.endMs === null && timeline.live;
  const unanswered = segment.endMs === null && !timeline.live;
  const span = `(t ${Math.round(segment.startMs)}–${Math.round(endMs)} ms)`;
  const measured = open
    ? "open"
    : unanswered
      ? "no result"
      : `${formatMs(endMs - segment.startMs)}${segment.error ? " · error" : ""}`;
  return {
    key: segment.callId === null ? `${segment.kind}:${index}` : `call:${segment.callId}`,
    kind: segment.kind,
    left: percent(segment.startMs, timeline.axisMs),
    width: percent(endMs - segment.startMs, timeline.axisMs),
    text: segment.label,
    name: `${segment.label} · ${measured} ${span}`,
    open,
    error: segment.error || unanswered,
  };
}

export function drawTimeline(timeline: Timeline, idle: string): TimelineDrawing {
  const empty = timeline.ticks.length === 0;
  if (empty) {
    return {
      empty,
      live: false,
      meta: idle,
      rows: [],
      eventsLabel: EVENTS_LABEL,
      ticks: [],
      now: 0,
      axis: [formatMs(0), "", ""],
    };
  }
  const last = timeline.ticks.length - 1;
  return {
    empty,
    live: timeline.live,
    meta: timeline.live
      ? `running · ${formatMs(timeline.nowMs)}`
      : `${calls(timeline.calls)} · ${formatMs(timeline.totalMs ?? timeline.nowMs)}`,
    rows: timeline.rows.map((row) => ({
      key: row.key,
      label: row.label,
      segments: row.segments.map((segment, index) => drawSegment(segment, index, timeline)),
    })),
    eventsLabel: EVENTS_LABEL,
    ticks: timeline.ticks.map((tick, index) => ({
      seq: tick.seq,
      left: percent(tick.atMs, timeline.axisMs),
      signal: TICK_SIGNAL[tick.type] ?? "agent",
      open: timeline.live && index === last,
      title: `${Math.round(tick.atMs)} ms · ${tick.type}`,
    })),
    now: Math.min(1, timeline.nowMs / timeline.axisMs),
    axis: [formatMs(0), formatMs(timeline.axisMs / 2), formatMs(timeline.axisMs)],
  };
}
