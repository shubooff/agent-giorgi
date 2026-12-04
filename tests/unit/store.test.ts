import { describe, expect, it } from "vitest";
import { reduceAll } from "@/lib/run/reducer";
import { type AnswerEvent, createRunStore, type RunStore } from "@/lib/run/store";
import { initialState } from "@/lib/run/state";
import { createUiStore } from "@/lib/ui/store";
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
    store.getState().apply(run[indexOf(run, "tool-call")] as AgentEvent);
    expect(notified).toBe(1);
    unsubscribe();
  });

  it("hands text-delta and block to the answer accumulator and not to the reducer", () => {
    const answered: AnswerEvent[] = [];
    const store = createRunStore({ onAnswer: (event) => answered.push(event) });
    const run = fitRun();
    applyAll(store, run.slice(0, indexOf(run, "block")));
    answered.length = 0;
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
    expect(a.getState().run.runId).toBe("fit-1");
    expect(b.getState().run.runId).toBeNull();
  });
});

describe("the UI store", () => {
  it("holds the drawer, the tab, the ask box, the boot and the trace view, and none of the run's fields", () => {
    const state = createUiStore().getState();
    expect(Object.keys(state).toSorted()).toEqual([
      "announce",
      "announcement",
      "answerArrival",
      "arriveAnswer",
      "askText",
      "askUnknown",
      "bootRequest",
      "bootSeen",
      "contactCarry",
      "drawerOpen",
      "drawerRequest",
      "requestBoot",
      "requestDrawer",
      "set",
      "tab",
      "traceView",
    ]);
    const runFields = Object.keys(initialState());
    for (const key of Object.keys(state)) expect(runFields).not.toContain(key);
  });

  it("counts each announcement asked for, so the live region adds each one once", () => {
    const store = createUiStore();
    expect(store.getState().announcement).toBeNull();
    store.getState().announce("Live questions are off.");
    expect(store.getState().announcement).toEqual({ n: 1, text: "Live questions are off." });
    store.getState().announce("Live questions are off.");
    expect(store.getState().announcement).toEqual({ n: 2, text: "Live questions are off." });
  });

  // Review of batch b-11, finding 1: the wires raise it when the answer ticket lands, and the drawer
  // opens on each new arrival of the run it shows.
  it("counts each answer arrival with the run it belongs to", () => {
    const store = createUiStore();
    expect(store.getState().answerArrival).toBeNull();
    store.getState().arriveAnswer("run-1");
    expect(store.getState().answerArrival).toEqual({ n: 1, runId: "run-1" });
    store.getState().arriveAnswer("run-1");
    expect(store.getState().answerArrival).toEqual({ n: 2, runId: "run-1" });
  });

  it("sets a preset in one write, so a subscriber sees it whole", () => {
    const store = createUiStore();
    const seen: unknown[] = [];
    const unsubscribe = store.subscribe((next) => {
      seen.push([next.drawerOpen, next.tab, next.traceView]);
    });
    store.getState().set({ drawerOpen: true, tab: "trace", traceView: "json" });
    expect(seen).toEqual([[true, "trace", "json"]]);
    unsubscribe();
  });

  it("counts each boot request, which the boot overlay replays on (spec 02 section 12)", () => {
    const store = createUiStore();
    expect(store.getState().bootRequest).toBe(0);
    store.getState().requestBoot();
    store.getState().requestBoot();
    expect(store.getState().bootRequest).toBe(2);
  });

  it("numbers each drawer request, so the same command twice is two requests (spec 03 section 3.3)", () => {
    const store = createUiStore();
    expect(store.getState().drawerRequest).toBeNull();
    store.getState().requestDrawer("colophon", null);
    expect(store.getState().drawerRequest).toEqual({ n: 1, tab: "colophon", anchor: null });
    store.getState().requestDrawer("colophon", "rules");
    expect(store.getState().drawerRequest).toEqual({ n: 2, tab: "colophon", anchor: "rules" });
  });

  it("two stores share nothing", () => {
    const a = createUiStore();
    const b = createUiStore();
    a.getState().set({ drawerOpen: true });
    expect(b.getState().drawerOpen).toBe(false);
  });
});
