"use client";

import { createContext, createElement, type ReactNode, useContext, useState } from "react";
import { useStore } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { createStore, type StoreApi } from "zustand/vanilla";
import type {
  AgentEvent,
  BlockEvent,
  ContextCardId,
  ContextCardStatus,
  LoopStepStatus,
  TextDeltaEvent,
  ToolCardStatus,
  ToolName,
} from "@/lib/schema";
import { lanes, type Timeline } from "./lanes";
import { reduce } from "./reducer";
import {
  type CardView,
  contextCard,
  drawerStatus,
  type GateCard,
  gateCard,
  loopPhase,
  loopSteps,
  meter,
  type RunConfig,
  type RunLabel,
  runStateLabel,
  stepCounter,
  thinkLine,
  toolCard,
} from "./selectors";
import { initialState, type RunState } from "./state";

export type RunStoreState = {
  readonly run: RunState;
  // The one mutator (rule 2): it takes an event of the union and nothing else.
  readonly apply: (event: AgentEvent) => void;
};

export type RunStore = StoreApi<RunStoreState>;

export type AnswerEvent = TextDeltaEvent | BlockEvent;

export type RunStoreOptions = {
  // The answer accumulator's way in (spec 02 §9.3): text and cards go there, never to the reducer.
  readonly onAnswer?: (event: AnswerEvent) => void;
};

export function createRunStore(options: RunStoreOptions = {}): RunStore {
  return createStore<RunStoreState>()((set, get) => ({
    run: initialState(),
    apply: (event: AgentEvent) => {
      if (event.type === "text-delta" || event.type === "block") {
        options.onAnswer?.(event);
        return;
      }
      const current = get().run;
      const next = reduce(current, event);
      if (next !== current) set({ run: next });
    },
  }));
}

type RunContext = { readonly store: RunStore; readonly config: RunConfig };

const RunStoreContext = createContext<RunContext | null>(null);

// One store per page, so nothing is shared across navigations (spec 02 §9). The config slice comes
// from the server-rendered page; the selectors read the limits and the cards' idle lines from it.
export function RunStoreProvider(props: {
  config: RunConfig;
  options?: RunStoreOptions;
  children: ReactNode;
}): ReactNode {
  const [store] = useState(() => createRunStore(props.options));
  return createElement(
    RunStoreContext.Provider,
    { value: { store, config: props.config } },
    props.children,
  );
}

function useRunContext(): RunContext {
  const context = useContext(RunStoreContext);
  if (context === null) throw new Error("run hooks must be used within RunStoreProvider");
  return context;
}

function useRun<T>(selector: (run: RunState) => T): T {
  return useStore(useRunContext().store, (state) => selector(state.run));
}

function useRunShallow<T extends object>(selector: (run: RunState) => T): T {
  return useStore(
    useRunContext().store,
    useShallow((state: RunStoreState) => selector(state.run)),
  );
}

export function useApply(): (event: AgentEvent) => void {
  return useStore(useRunContext().store, (state) => state.apply);
}

export function useRunStatus(): RunState["status"] {
  return useRun((run) => run.status);
}

// Imported by the REPLAY badge only (rule 4).
export function useRunMode(): RunState["mode"] {
  return useRun((run) => run.mode);
}

export function useRunStateLabel(): RunLabel {
  return useRunShallow(runStateLabel);
}

// The gate's island passes the UI store's ask text (spec 02 §7.3); the run store never reads the UI
// store (rule 2).
export function useGate(askText = ""): GateCard {
  return useRunShallow((run) => gateCard(run, askText));
}

export function useLoop(): {
  phase: ReturnType<typeof loopPhase>;
  plan: LoopStepStatus;
  call: LoopStepStatus;
  read: LoopStepStatus;
  answer: LoopStepStatus;
} {
  return useRunShallow((run) => ({ phase: loopPhase(run), ...loopSteps(run) }));
}

export function useStepCounter(): string {
  return useRun(stepCounter);
}

export function useThinkLine(idle: string): string {
  return useRun((run) => thinkLine(run, idle));
}

export function useMeter(): string {
  return useRun(meter);
}

export function useContextCard(key: ContextCardId): CardView<ContextCardStatus> {
  const { config } = useRunContext();
  return useRunShallow((run) => contextCard(run, key, config));
}

export function useToolCard(tool: ToolName): CardView<ToolCardStatus> {
  const { config } = useRunContext();
  return useRunShallow((run) => toolCard(run, tool, config));
}

// Selects the events, whose identity changes once per accepted event, and builds the timeline from
// them; a selector that built the timeline would return a fresh object on every store change.
export function useLanes(): Timeline {
  return lanes(useEvents());
}

export function useDrawerStatus(): string | null {
  return useRun(drawerStatus);
}

export function useApproval(): RunState["approval"] {
  return useRun((run) => run.approval);
}

export function useEvents(): RunState["events"] {
  return useRun((run) => run.events);
}

export function useDropped(): number {
  return useRun((run) => run.dropped);
}

export function useTicketEvents(): { event: AgentEvent | null; index: number } {
  return useRunShallow((run) => ({
    event: run.events.at(-1) ?? null,
    index: run.events.length - 1,
  }));
}
