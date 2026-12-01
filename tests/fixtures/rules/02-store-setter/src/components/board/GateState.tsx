// Deliberately wrong (rule 2): a component running its own transitions instead of apply(event).
import { reduce } from "../../lib/run/reducer";
import type { RunState } from "../../lib/run/state";

export function gateState(state: RunState): RunState {
  return reduce(state, { type: "run-start" });
}
