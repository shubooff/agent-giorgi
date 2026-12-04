import { type AgentEvent, RunStartEventSchema, type Trace } from "@/lib/schema";
import { costTable, createPacer, type Pacer, type Release, viewportPacing } from "./pacer";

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
  // Handed to the pacer each play builds: told of each wait as it is decided, so the stage clock
  // can run the timeline toward the next event (D-053, D-056). A caller's own pacer carries its own.
  readonly onSchedule?: (release: Release) => void;
};

export type Player = {
  readonly play: (trace: Trace) => Promise<PlayOutcome>;
  readonly cancel: () => void;
};

// setTimeout, not requestAnimationFrame: the pacing is in event time rather than frame time, and a
// background tab keeps playing, so a test that switches focus does not stall. `hold` receives the
// wait's release, so `cancel()` can end it at once rather than leave the timer pending (spec 02
// section 10.1: "Cancel aborts the pending release").
function wait(
  ms: number,
  signal: AbortSignal | undefined,
  hold: (release: () => void) => void,
): Promise<void> {
  return new Promise((resolve) => {
    if (ms <= 0 || signal?.aborted === true) {
      resolve();
      return;
    }
    const timer = setTimeout(release, ms);
    function release(): void {
      clearTimeout(timer);
      signal?.removeEventListener("abort", release);
      resolve();
    }
    signal?.addEventListener("abort", release, { once: true });
    hold(release);
  });
}

// Each play is its own run (spec 03 section 2, D-043): the player stamps a play number on the
// `run-start`'s runId, so the reducer, which ignores a `run-start` with the current runId (spec 02
// section 6), starts afresh when the same trace is played twice or restarted mid-run. The count is
// shared by every player on the page, so two players cannot hand the store the same runId, and it
// starts at 1 on each page load, so a state under the route renders the same every time. The
// runId is the only field that changes: every other field, `atMs` included, is the recorded one.
let plays = 0;
const RUN_ID_MAX = RunStartEventSchema.shape.runId.maxLength ?? 64;

function takePlay(): number {
  plays += 1;
  return plays;
}

function withPlay(runId: string, play: number): string {
  const suffix = `#${play}`;
  return `${runId.slice(0, RUN_ID_MAX - suffix.length)}${suffix}`;
}

function stamp(event: AgentEvent, play: number): AgentEvent {
  if (event.type !== "run-start") return event;
  return { ...event, runId: withPlay(event.runId, play) };
}

// A query whose trace cannot be loaded is a run of its own (D-049): its run-error carries a runId
// from the same count, so it can never repeat a play's, and the reducer takes it even after a run
// has ended. `base` is the query's id.
export function ownRunId(base: string): string {
  return withPlay(base, takePlay());
}

export function createPlayer(options: PlayerOptions): Player {
  // One token per play. A second `play`, or a `cancel`, moves the token and ends the pending wait,
  // so the run holding the old token stops at once without emitting anything further: the restart
  // path of spec 03 section 2. No timer of a cancelled run is left pending.
  let token = 0;
  let pending: (() => void) | null = null;

  function cancel(): void {
    token += 1;
    const release = pending;
    pending = null;
    release?.();
  }

  async function play(trace: Trace): Promise<PlayOutcome> {
    cancel();
    const mine = token;
    const number = takePlay();
    const superseded = (): boolean => token !== mine || options.signal?.aborted === true;

    const { events } = trace;
    const lastIndex = events.length - 1;
    const pauseAt = options.pauseAt ?? "last";
    const stopAfter = pauseAt === "last" ? lastIndex : Math.min(pauseAt, lastIndex);
    if (stopAfter < 0) return "paused";

    const pacer =
      options.pacer ??
      createPacer({
        costs: costTable(viewportPacing()),
        ...(options.onSchedule === undefined ? {} : { onSchedule: options.onSchedule }),
      });
    pacer.reset();

    for (let index = 0; index <= stopAfter; index += 1) {
      const event = events[index];
      if (event === undefined) break;
      // Asked for every event, the first included, so the pacer knows the previous one.
      await wait(pacer.next(event), options.signal, (release) => {
        pending = release;
      });
      if (superseded()) return "cancelled";
      pending = null;
      options.apply(stamp(event, number));
    }

    return stopAfter >= lastIndex ? "finished" : "paused";
  }

  return { play, cancel };
}
