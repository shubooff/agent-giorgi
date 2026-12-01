// Support for this fixture, not a report: a reducer the wrong component imports.
import type { RunState } from "./state";

export function reduce(state: RunState, event: { readonly type: string }): RunState {
  return { events: [...state.events, event] };
}
