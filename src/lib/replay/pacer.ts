import { EVAL_CHECK_NAMES } from "@/lib/graph/state";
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
// The numbers are the final prototype's, read from it on 2026-11-28 and recorded in spec 11
// section 5.1: each step is the sum of the motion tokens of the choreography it waits for, so the
// table is derived rather than chosen. With them a featured run reads in about 9 to 11 seconds at
// 1x. The table is one exported constant, and the tests cover the mechanism — that a step is a sum
// of tokens, that the longer of the two waits wins, that reduced motion removes the minimum — so
// retuning a token moves the pacing without touching a test.

export type StepTable = {
  readonly after: Readonly<Record<AgentEvent["type"], number>>;
  readonly perReturnedItem: number;
};

export const MIN_STEPS: StepTable = Object.freeze({
  after: Object.freeze({
    // The dim.
    "run-start": tokens.duration.dim,
    // The pill, then the packet out, then the called node's status change.
    "tool-call": tokens.delay["after-pill"] + tokens.duration.packet + tokens.duration.status,
    // The beat, the packet back, the status change — plus one stagger per returned item, below.
    "tool-result": tokens.duration.hold + tokens.duration.packet + tokens.duration.status,
    // The status change and the message fading in.
    "tool-error": tokens.duration.status + tokens.duration.fast,
    // The coral, the panel fading into its reserved space, and focus moving to APPROVE.
    "approval-request": tokens.duration.hold,
    "approval-response": tokens.duration.status,
    "synthesis-start": tokens.duration.pill,
    // Prose animates nothing in the graph; it holds back only its own line.
    "text-delta": tokens.duration.fast,
    // The agent → output packet, then the block's own fade on the stage.
    block: tokens.duration.packet + tokens.duration.fast,
    // One stagger per check, then the last one's status change.
    "eval-result": EVAL_CHECK_NAMES.length * tokens.duration.stagger + tokens.duration.status,
    // The evaluator's verdict flash, then the stage and the camera.
    "run-finish": tokens.duration["eval-flash"] + tokens.duration["graph-shift"],
    "run-error": tokens.duration.pill + tokens.duration.dim,
  }),
  perReturnedItem: tokens.duration.stagger,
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
