import { createStore, type StoreApi } from "zustand/vanilla";
import type { AgentEvent } from "@/lib/schema";
import type { AnswerEvent } from "./answer";
import { reduce } from "./reducer";
import { initialState, type RunState } from "./state";

// The run store itself, with no client directive, so a server-rendered test sheet (/e2e/states,
// spec 03 section 9.3) can play a fixture through the same `apply` the page's islands use. The
// hooks and the provider stay in store.ts, which re-exports this.

export type RunStoreState = {
  readonly run: RunState;
  // The one mutator (rule 2): it takes an event of the union and nothing else.
  readonly apply: (event: AgentEvent) => void;
};

export type RunStore = StoreApi<RunStoreState>;

export type { AnswerEvent } from "./answer";

export type RunStoreOptions = {
  // The answer accumulator's way in (spec 02 §9.3): text and cards go there, never to the reducer,
  // with the run state as it stood when they arrived, so the accumulator knows the run and the open
  // step without seeing the events that set them (D-045).
  readonly onAnswer?: (event: AnswerEvent, run: RunState) => void;
};

export function createRunStore(options: RunStoreOptions = {}): RunStore {
  return createStore<RunStoreState>()((set, get) => ({
    run: initialState(),
    apply: (event: AgentEvent) => {
      if (event.type === "text-delta" || event.type === "block") {
        options.onAnswer?.(event, get().run);
        return;
      }
      const current = get().run;
      const next = reduce(current, event);
      if (next !== current) set({ run: next });
    },
  }));
}
