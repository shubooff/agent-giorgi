import type { AgentEvent, Trace } from "@/lib/schema";
import { createPacer, type Pacer, type StepTable } from "./pacer";

export const GAP_CAP_MS = 1200;

export type PlayOutcome = "finished" | "cancelled" | "paused";

export type PlayerOptions = {
  apply: (event: AgentEvent) => void;
  signal?: AbortSignal;
  // Stop after emitting this event index, or 'last' to play to the end (spec 03, section 7).
  pauseAt?: number | "last";
  gapCapMs?: number;
  // A factor on the waiting, not on the trace: 2 plays twice as fast. The events keep their
  // recorded atMs, so the numbers on screen stay the recorded ones (rule 3).
  speed?: number;
  // Passed through to the pacer, which is what holds each event until the previous event's
  // choreography has finished.
  reducedMotion?: boolean;
  steps?: StepTable;
  // A pacer of the caller's own — the live adapter shares one across sources. When it is given,
  // gapCapMs, speed, reducedMotion and steps belong to it and are ignored here.
  pacer?: Pacer;
};

export type Player = {
  play: (trace: Trace) => Promise<PlayOutcome>;
  cancel: () => void;
};

// setTimeout, not requestAnimationFrame: the pacing is in event time rather than frame time, and
// the player must keep running in a background tab so a test that switches focus does not stall.
function wait(ms: number, signal: AbortSignal | undefined, onAbort: () => void): Promise<void> {
  return new Promise((resolve) => {
    if (ms <= 0) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, ms);
    function abort(): void {
      clearTimeout(timer);
      onAbort();
      resolve();
    }
    signal?.addEventListener("abort", abort, { once: true });
  });
}

export function createPlayer(options: PlayerOptions): Player {
  const gapCapMs = options.gapCapMs ?? GAP_CAP_MS;
  const speed = options.speed ?? 1;
  if (!(speed > 0) || !Number.isFinite(speed)) {
    throw new RangeError(`createPlayer: speed must be a positive number, got ${String(speed)}`);
  }
  if (gapCapMs < 0) {
    throw new RangeError(`createPlayer: gapCapMs must not be negative, got ${String(gapCapMs)}`);
  }

  const pacer =
    options.pacer ??
    createPacer({
      gapCapMs,
      speed,
      reducedMotion: options.reducedMotion ?? false,
      ...(options.steps === undefined ? {} : { steps: options.steps }),
    });

  // One token per play. A second `play` on the same player, or a `cancel`, moves the token, and the
  // run holding the old one stops at its next check: that is the restart path of spec 03 section 2.
  let token = 0;

  function stop(): void {
    token += 1;
  }

  async function play(trace: Trace): Promise<PlayOutcome> {
    stop();
    const mine = token;
    const { events } = trace;
    const lastIndex = events.length - 1;
    const stopAfter =
      options.pauseAt === "last" || options.pauseAt === undefined ? lastIndex : options.pauseAt;

    if (stopAfter < 0) return "paused";

    let cancelled = false;
    const superseded = (): boolean =>
      cancelled || token !== mine || options.signal?.aborted === true;

    pacer.reset();
    for (let index = 0; index <= Math.min(stopAfter, lastIndex); index += 1) {
      const event = events[index];
      if (event === undefined) break;
      // The pacer decides the wait: the recorded gap, or the previous event's choreography, which-
      // ever is longer. It is asked for every event, including the first, so it knows the order.
      const delay = pacer.next(event);
      if (delay > 0) {
        await wait(delay, options.signal, () => {
          cancelled = true;
        });
      }
      if (superseded()) return "cancelled";
      options.apply(event);
    }

    if (superseded()) return "cancelled";
    return stopAfter >= lastIndex ? "finished" : "paused";
  }

  return { play, cancel: stop };
}
