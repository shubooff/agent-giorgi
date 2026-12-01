// Deliberately wrong (rule 2): a component writing run state past the one mutator. It typechecks
// on purpose — the fixture has to be code the compiler accepts, so that what rejects it is the rule.
import type { RunState } from "../../lib/run/state";

declare const runStore: { setState(update: (previous: RunState) => RunState): void };

export function Chip(): null {
  runStore.setState((previous) => previous);
  return null;
}
