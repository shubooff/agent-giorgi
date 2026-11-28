import type { CallState } from "@/lib/graph/state";

// The run waterfall's geometry (spec 11 §7). It is **not** a block: it is a view of the run's own
// calls, so there is no tool output behind it and nothing to build.
//
// Rule 3 is what shapes this file. A bar's position is the call's recorded start offset and its
// width is the call's recorded duration; neither is a clock read here, and nothing is summed. The
// percentages are layout — where to put a box in a track — and the numbers the row prints beside
// the bar are the two event fields themselves.

export type WaterfallBar = {
  readonly callId: string;
  readonly nodeSlug: string;
  readonly tool: string;
  readonly state: CallState["state"];
  /** The `tool-call`'s own `atMs`. */
  readonly startMs: number;
  /** The `tool-result`'s own `durationMs`, or null when the call never returned one. */
  readonly durationMs: number | null;
  /** Percentages of `totalMs`, for the track. */
  readonly leftPercent: number;
  readonly widthPercent: number;
};

// A call that is still open at `run-finish`, or that errored without a duration, gets a bar wide
// enough to be seen at its start offset rather than none at all (spec 11 §7).
const MIN_WIDTH_PERCENT = 0.6;

export function waterfallBars(
  calls: readonly CallState[],
  totalMs: number | null,
): readonly WaterfallBar[] {
  if (totalMs === null || totalMs <= 0) return [];
  return calls.map((call) => {
    const left = clamp((call.startMs / totalMs) * 100);
    const width =
      call.durationMs === null
        ? MIN_WIDTH_PERCENT
        : Math.max(MIN_WIDTH_PERCENT, clamp((call.durationMs / totalMs) * 100));
    return {
      callId: call.callId,
      nodeSlug: call.nodeSlug,
      tool: call.tool,
      state: call.state,
      startMs: call.startMs,
      durationMs: call.durationMs,
      leftPercent: left,
      widthPercent: Math.min(width, 100 - left),
    };
  });
}

function clamp(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

/** The row's words, from the call's two recorded numbers and nothing else. */
export function waterfallLabel(bar: WaterfallBar): string {
  const start = `call +${bar.startMs}ms`;
  return bar.durationMs === null
    ? `${bar.tool} · ${start}`
    : `${bar.tool} · ${start} · ${bar.durationMs}ms measured`;
}

/** The axis's two ends: the run's own origin, and `run-finish`'s own `totalMs`. */
export function waterfallAxis(totalMs: number): { readonly start: string; readonly end: string } {
  return { start: `${0}ms`, end: `${totalMs}ms` };
}
