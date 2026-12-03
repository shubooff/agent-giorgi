import type { AgentEvent, Trace } from "@/lib/schema";
import { costTable, createPacer, viewportPacing, type Pacer } from "./pacer";

// The replay player of spec 03 section 2, ported from `archive/batch-m1`
// `src/lib/replay/player.ts`. The pacing moved out of it into the pacer (spec 02 section 10): the
// player only walks a trace in order, asks the pacer how long to wait before each event, and hands
// the event to `apply`. It never looks inside an event.

export type PlayOutcome = "finished" | "cancelled" | "paused";

export type PlayerOptions = {
  readonly apply: (event: AgentEvent) => void;
  readonly signal?: AbortSignal;
  // Stop after emitting this event index, or play to the end with 'last' (spec 03 section 9).
  // A negative index stops before the first event.
  readonly pauseAt?: number | "last";
  // The caller's pacer: the state route's instant one, or a test's. Absent, each `play` builds
  // the table for the width and motion setting at the moment the run starts (spec 02 section 10.2).
  readonly pacer?: Pacer;
};

export type Player = {
  readonly play: (trace: Trace) => Promise<PlayOutcome>;
  readonly cancel: () => void;
};

// setTimeout, not requestAnimationFrame: the pacing is in event time rather than frame time, and a
// background tab keeps playing, so a test that switches focus does not stall.
function wait(ms: number, signal: AbortSignal | undefined): Promise<void> {
  return new Promise((resolve) => {
    if (ms <= 0 || signal?.aborted === true) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, ms);
    function abort(): void {
      clearTimeout(timer);
      resolve();
    }
    signal?.addEventListener("abort", abort, { once: true });
  });
}

export function createPlayer(options: PlayerOptions): Player {
  // One token per play. A second `play`, or a `cancel`, moves the token, and the run holding the
  // old one stops at its next check without emitting anything further: the restart path of spec 03
  // section 2. A superseded wait is not cut short; it simply applies nothing when it ends.
  let token = 0;

  function cancel(): void {
    token += 1;
  }

  async function play(trace: Trace): Promise<PlayOutcome> {
    cancel();
    const mine = token;
    const superseded = (): boolean => token !== mine || options.signal?.aborted === true;

    const { events } = trace;
    const lastIndex = events.length - 1;
    const pauseAt = options.pauseAt ?? "last";
    const stopAfter = pauseAt === "last" ? lastIndex : Math.min(pauseAt, lastIndex);
    if (stopAfter < 0) return "paused";

    const pacer = options.pacer ?? createPacer({ costs: costTable(viewportPacing()) });
    pacer.reset();

    for (let index = 0; index <= stopAfter; index += 1) {
      const event = events[index];
      if (event === undefined) break;
      // Asked for every event, the first included, so the pacer knows the previous one.
      await wait(pacer.next(event), options.signal);
      if (superseded()) return "cancelled";
      options.apply(event);
    }

    return stopAfter >= lastIndex ? "finished" : "paused";
  }

  return { play, cancel };
}
