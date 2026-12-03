import { describe, expect, it } from "vitest";
import { reduceAll } from "@/lib/run/reducer";
import { type AnswerEvent, createRunStore, type RunStore } from "@/lib/run/store";
import { initialState } from "@/lib/run/state";
import type { AgentEvent } from "@/lib/schema";
import { contactDenied, fitRun, indexOf, mcpRun } from "./helpers/runs";

// Spec 02 §9.1. The hooks are thin selections over these selectors; what is tested here is the
// store's one mutator and where it sends each event.

function applyAll(store: RunStore, events: readonly AgentEvent[]): void {
  for (const event of events) store.getState().apply(event);
}

describe("the run store", () => {
  it("holds run state and exports exactly one mutator", () => {
    const state = createRunStore().getState();
    expect(Object.keys(state).toSorted()).toEqual(["apply", "run"]);
    expect(state.run).toEqual(initialState());
  });

  it("apply reduces: a whole run ends where the reducer ends it", () => {
    for (const run of [fitRun(), mcpRun(), contactDenied()]) {
      const store = createRunStore();
      applyAll(store, run);
      expect(store.getState().run).toEqual(reduceAll(initialState(), run));
    }
  });

  it("sets nothing, so notifies nobody, when the reducer returns the same state", () => {
    const store = createRunStore();
    const run = fitRun();
    applyAll(store, run.slice(0, 4));
    let notified = 0;
    const unsubscribe = store.subscribe(() => {
      notified += 1;
    });
    store.getState().apply(run[0] as AgentEvent);
    expect(notified).toBe(0);
    store.getState().apply(run[4] as AgentEvent);
    expect(notified).toBe(1);
    unsubscribe();
  });

  it("hands text-delta and block to the answer accumulator and not to the reducer", () => {
    const answered: AnswerEvent[] = [];
    const store = createRunStore({ onAnswer: (event) => answered.push(event) });
    const run = fitRun();
    applyAll(store, run.slice(0, indexOf(run, "block")));
    const before = store.getState().run;
    store.getState().apply(run[indexOf(run, "block")] as AgentEvent);
    store.getState().apply(run[indexOf(run, "text-delta")] as AgentEvent);
    expect(store.getState().run).toBe(before);
    expect(answered.map((event) => event.type)).toEqual(["block", "text-delta"]);
  });

  it("two stores share nothing", () => {
    const a = createRunStore();
    const b = createRunStore();
    applyAll(a, fitRun().slice(0, 1));
    expect(a.getState().run.runId).toBe("run-fit");
    expect(b.getState().run.runId).toBeNull();
  });
});
