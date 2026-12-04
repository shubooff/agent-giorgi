import type { AgentEvent, AgentEventType, ToolCallEvent } from "@/lib/schema";

// Spec 02 §8. The run timeline, from the events alone: every start and end is an event's recorded
// atMs, so the axis is measured run time (D-028) and a paced replay or reduced motion changes no
// number on it (rule 3). The rows read only the run's own events; the events row ticks every event
// it is given, so a caller that merges the answer channel in (`bySeq`, D-044) ticks the text and
// the cards too, as the boards draw them, while every segment stays the same.

export type SegmentKind = "gate" | "context" | "plan" | "read" | "compose" | "tool" | "hitl";
export type RowKey = "gate" | "context" | "agent" | `tools-${number}`;

export type Segment = {
  readonly kind: SegmentKind;
  readonly startMs: number;
  // Null while open: nothing has ended it yet.
  readonly endMs: number | null;
  readonly label: string;
  readonly callId: string | null;
  // True when a tool-error closed the segment; an open segment of a finished run is marked by its
  // null end, not here.
  readonly error: boolean;
};

export type Row = {
  readonly key: RowKey;
  readonly label: string;
  readonly segments: readonly Segment[];
};

export type Tick = { readonly atMs: number; readonly type: AgentEventType; readonly seq: number };

export type Timeline = {
  readonly rows: readonly Row[];
  readonly ticks: readonly Tick[];
  readonly nowMs: number;
  readonly axisMs: number;
  readonly live: boolean;
  readonly calls: number;
  // run-finish's totalMs, as carried; null before it and after a run-error.
  readonly totalMs: number | null;
};

// v18's axis constants: layout values, not timings.
const LIVE_AXIS_MIN_MS = 1500;
const LIVE_AXIS_HEADROOM = 1.12;
const DONE_AXIS_MIN_MS = 1000;

// The live axis's end for a time on it: the last event's `atMs` in `lanes()`, and the stage clock's
// display time while it runs between two released events (D-053, `atStage` in timeline.ts).
export function liveAxisMs(nowMs: number): number {
  return Math.max(LIVE_AXIS_MIN_MS, nowMs * LIVE_AXIS_HEADROOM);
}

function isTerminal(event: AgentEvent): boolean {
  return event.type === "run-finish" || event.type === "run-error";
}

// The axis ends at the run's own last event; the contact run's approval and send come after it and
// belong to the Trace tab.
function runEvents(events: readonly AgentEvent[]): readonly AgentEvent[] {
  const end = events.findIndex(isTerminal);
  return end === -1 ? events : events.slice(0, end + 1);
}

function gateRow(events: readonly AgentEvent[]): Row | null {
  const start = events.find((event) => event.type === "run-start");
  if (start?.type !== "run-start" || start.source !== "web") return null;
  const gate = events.find((event) => event.type === "gate-result");
  return {
    key: "gate",
    label: "gate",
    segments: [
      {
        kind: "gate",
        startMs: start.atMs,
        endMs: gate?.atMs ?? null,
        label: gate?.type === "gate-result" ? gate.verdict : "gate",
        callId: null,
        error: false,
      },
    ],
  };
}

function contextRow(events: readonly AgentEvent[]): Row | null {
  const gate = events.find((event) => event.type === "gate-result");
  if (gate?.type !== "gate-result" || gate.verdict !== "pass") return null;
  const ready = events.find((event) => event.type === "context-ready");
  return {
    key: "context",
    label: "context",
    segments: [
      {
        kind: "context",
        startMs: gate.atMs,
        endMs: ready?.atMs ?? null,
        label: "context",
        callId: null,
        error: false,
      },
    ],
  };
}

type StepSpan = {
  readonly step: number;
  readonly startMs: number;
  readonly finishMs: number | null;
  readonly finishReason: string | null;
  readonly firstCallMs: number | null;
};

function stepSpans(events: readonly AgentEvent[]): readonly StepSpan[] {
  const spans: StepSpan[] = [];
  for (const event of events) {
    if (event.type === "step-start") {
      spans.push({
        step: event.step,
        startMs: event.atMs,
        finishMs: null,
        finishReason: null,
        firstCallMs: null,
      });
      continue;
    }
    const index = spans.length - 1;
    const span = spans[index];
    if (span === undefined) continue;
    if (event.type === "tool-call" && event.step === span.step && span.firstCallMs === null) {
      spans[index] = { ...span, firstCallMs: event.atMs };
    } else if (event.type === "step-finish" && event.step === span.step) {
      spans[index] = { ...span, finishMs: event.atMs, finishReason: event.finishReason };
    }
  }
  return spans;
}

// Step 1 is `plan` up to its first call. Every later step is measured from the previous step's
// finish: `read` up to its first call, or `compose` when it calls nothing.
function agentRow(events: readonly AgentEvent[], live: boolean): Row | null {
  const spans = stepSpans(events);
  if (spans.length === 0) return null;
  const segments: Segment[] = [];
  spans.forEach((span, index) => {
    if (index === 0) {
      segments.push({
        kind: "plan",
        startMs: span.startMs,
        endMs: span.firstCallMs ?? span.finishMs,
        label: "plan",
        callId: null,
        error: false,
      });
      return;
    }
    const previous = spans[index - 1];
    const startMs = previous?.finishMs ?? span.startMs;
    if (span.firstCallMs !== null) {
      segments.push({
        kind: "read",
        startMs,
        endMs: span.firstCallMs,
        label: "read",
        callId: null,
        error: false,
      });
    } else {
      segments.push({
        kind: "compose",
        startMs,
        endMs: span.finishMs,
        label: "compose",
        callId: null,
        error: false,
      });
    }
  });
  // Between a step that finished on tool calls and the next step-start the model is reading.
  const last = spans.at(-1);
  if (live && last !== undefined && last.finishMs !== null && last.finishReason === "tool-calls") {
    segments.push({
      kind: "read",
      startMs: last.finishMs,
      endMs: null,
      label: "read",
      callId: null,
      error: false,
    });
  }
  return { key: "agent", label: "agent", segments };
}

function toolRows(events: readonly AgentEvent[]): readonly Row[] {
  const calls = events.filter((event): event is ToolCallEvent => event.type === "tool-call");
  const lanes: Segment[][] = [];
  calls.forEach((call, index) => {
    const hitl = call.tool === "draft_contact";
    // A draft's bar ends at its approval request: the human's time deciding is not run time.
    const end = events.find(
      (event) =>
        (event.type === "tool-result" ||
          event.type === "tool-error" ||
          (hitl && event.type === "approval-request")) &&
        event.callId === call.callId,
    );
    const segment: Segment = {
      kind: hitl ? "hitl" : "tool",
      startMs: call.atMs,
      endMs: end?.atMs ?? null,
      label: `#${index + 1} ${call.tool}`,
      callId: call.callId,
      error: end?.type === "tool-error",
    };
    // Greedy packing: the first lane whose last bar ended at or before this start; an open bar
    // never ends.
    const free = lanes.find((lane) => {
      const lastEnd = lane.at(-1)?.endMs;
      return lastEnd !== null && lastEnd !== undefined && lastEnd <= call.atMs;
    });
    if (free === undefined) lanes.push([segment]);
    else free.push(segment);
  });
  return lanes.map((segments, index) => ({
    key: `tools-${index + 1}` as const,
    label: index === 0 ? "tools" : "",
    segments,
  }));
}

export function lanes(all: readonly AgentEvent[]): Timeline {
  const events = runEvents(all);
  const finish = events.find((event) => event.type === "run-finish");
  const live = events.length > 0 && !events.some(isTerminal);
  const nowMs = events.at(-1)?.atMs ?? 0;
  const totalMs = finish?.type === "run-finish" ? finish.totalMs : null;
  const axisMs = live ? liveAxisMs(nowMs) : Math.max(DONE_AXIS_MIN_MS, totalMs ?? nowMs);

  const rows: Row[] = [];
  const gate = gateRow(events);
  if (gate !== null) rows.push(gate);
  const context = contextRow(events);
  if (context !== null) rows.push(context);
  const agent = agentRow(events, live);
  if (agent !== null) rows.push(agent);
  rows.push(...toolRows(events));

  return {
    rows,
    ticks: events.map((event) => ({ atMs: event.atMs, type: event.type, seq: event.seq })),
    nowMs,
    axisMs,
    live,
    calls: events.filter((event) => event.type === "tool-call").length,
    totalMs,
  };
}

// The run store's events and the answer accumulator's `text-delta` and `block` events are two lists
// (rule 2); the timeline takes them as one, in `seq` order, as the Trace tab does (spec 03 §7).
export function bySeq(
  run: readonly AgentEvent[],
  answer: readonly AgentEvent[],
): readonly AgentEvent[] {
  if (answer.length === 0) return run;
  return [...run, ...answer].sort((a, b) => a.seq - b.seq);
}
