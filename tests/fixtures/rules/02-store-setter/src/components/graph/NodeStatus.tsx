// Deliberately wrong (rule 2): a component running its own transitions instead of apply(event).
import { reduce } from "@/lib/graph/reducer";
import type { RunState } from "@/lib/graph/state";
import type { AgentEvent } from "@/lib/schema";

export function nodeStatus(state: RunState, event: AgentEvent): RunState {
  return reduce(state, event);
}
