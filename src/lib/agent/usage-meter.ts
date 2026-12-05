// What a live run is charged against the daily budget (spec 06 section 5, D-076 as amended by the
// review of batch b-24, finding 1): the output tokens its finished steps reported, plus, when the
// run did not end with `finish` (an abort, a provider error) or ended with a step still open, one
// step's maximum for the step that was running, never the whole run's worst case. A step whose
// usage is unknown counts as its maximum. The meter only reads the parts the adapter already reads
// (`start-step`, `finish-step`, `finish`; D-028), so it never changes what the stream carries.

import type { AdapterStreamPart } from "./live-adapter";

export type UsageMeter = {
  readonly observe: (part: AdapterStreamPart) => void;
  /** Output tokens to charge for what has been seen: a whole number, never below zero. */
  readonly spent: () => number;
};

function stepTokens(tokens: number | undefined, stepMax: number): number {
  return tokens === undefined || !Number.isFinite(tokens) || tokens < 0
    ? stepMax
    : Math.ceil(tokens);
}

export function createUsageMeter(maxOutputTokensPerStep: number): UsageMeter {
  let finished = 0;
  let stepOpen = false;
  let ended = false;
  return {
    observe: (part) => {
      if (part.type === "start-step") {
        stepOpen = true;
      } else if (part.type === "finish-step") {
        stepOpen = false;
        finished += stepTokens(part.usage.outputTokens, maxOutputTokensPerStep);
      } else if (part.type === "finish") {
        ended = true;
      }
    },
    // Without `finish`, a step may be running even when its `start-step` has not arrived: the
    // model call for the next step goes out as soon as the last tool returns.
    spent: () => finished + (stepOpen || !ended ? maxOutputTokensPerStep : 0),
  };
}
