import { tokens } from "@/lib/motion/tokens";
import type { AgentEvent } from "@/lib/schema";

// The pacer sits between any event source and the reducer: the replay player uses it now and the
// live adapter will use it later. It decides **when** an event is applied and never what it says —
// every duration and offset on screen stays the recorded one (rule 3).
//
// An event is released no sooner than the previous event's choreography has finished, so a run
// reads as a sequence of finished movements rather than a rush. The minimum step is therefore a
// property of the event just applied, and every value below is a motion token (rule 8): after a
// `tool-call` its packet must reach the node before the result comes back, after a `tool-result`
// the return packet must land, and each returned item adds one stagger.
//
// These are first values. The owner tunes them against the prototype, so the table is one exported
// constant and the tests cover the mechanism rather than the numbers.

export type StepTable = {
  readonly after: Readonly<Record<AgentEvent["type"], number>>;
  readonly perReturnedItem: number;
};

export const MIN_STEPS: StepTable = Object.freeze({
  after: Object.freeze({
    "run-start": tokens.duration.dim,
    "tool-call": tokens.duration.packet,
    "tool-result": tokens.duration.packet,
    "tool-error": tokens.duration.status,
    "approval-request": tokens.duration.status,
    "approval-response": tokens.duration.status,
    "synthesis-start": tokens.duration.pill,
    // Prose is the stage's channel and animates nothing in the graph, so it holds nothing back.
    "text-delta": tokens.delay.none,
    block: tokens.duration.packet,
    "eval-result": tokens.duration["eval-flash"],
    "run-finish": tokens.duration["graph-shift"],
    "run-error": tokens.duration.status,
  }),
  perReturnedItem: tokens.duration.fast,
});

export function minStepAfter(event: AgentEvent, steps: StepTable = MIN_STEPS): number {
  const base = steps.after[event.type];
  if (event.type !== "tool-result") return base;
  return base + event.sourceIds.length * steps.perReturnedItem;
}

export type PacerOptions = {
  gapCapMs?: number;
  speed?: number;
  // No choreography to wait for: reduced motion removes the packets and the spring (spec 02,
  // section 7), and the fixture hook wants a state in milliseconds (spec 03, section 7.2).
  reducedMotion?: boolean;
  steps?: StepTable;
};

export type Pacer = {
  // The real milliseconds to wait before applying this event. The first event waits nothing.
  next: (event: AgentEvent) => number;
  reset: () => void;
};

export function createPacer(options: PacerOptions = {}): Pacer {
  const gapCapMs = options.gapCapMs ?? 1200;
  const speed = options.speed ?? 1;
  const steps = options.steps ?? MIN_STEPS;
  const reducedMotion = options.reducedMotion ?? false;

  let previous: AgentEvent | null = null;

  return {
    next: (event: AgentEvent): number => {
      const last = previous;
      previous = event;
      if (last === null) return 0;
      // The recorded gap still applies when it is longer than the minimum, capped as before.
      const recorded = Math.max(0, Math.min(event.atMs - last.atMs, gapCapMs));
      const minimum = reducedMotion ? 0 : minStepAfter(last, steps);
      return Math.max(recorded, minimum) / speed;
    },
    reset: (): void => {
      previous = null;
    },
  };
}
