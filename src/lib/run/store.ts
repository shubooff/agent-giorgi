"use client";

import { createContext, createElement, type ReactNode, useContext, useState } from "react";
import { useStore } from "zustand";
import { useShallow } from "zustand/react/shallow";
import type {
  AgentEvent,
  ContextCardId,
  ContextCardStatus,
  LoopStepStatus,
  ToolCardStatus,
  ToolName,
} from "@/lib/schema";
import { bySeq, lanes, type Timeline } from "./lanes";
import {
  createRunStore,
  type RunStore,
  type RunStoreOptions,
  type RunStoreState,
} from "./run-store";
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
import type { RunState } from "./state";

export {
  type AnswerEvent,
  createRunStore,
  type RunStore,
  type RunStoreOptions,
  type RunStoreState,
} from "./run-store";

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
// them; a selector that built the timeline would return a fresh object on every store change. The
// answer channel's `text-delta` and `block` events, which never enter the run state (rule 2), are
// ticked on the events row when a caller passes them (D-044); no segment reads them.
export function useLanes(answer: readonly AgentEvent[] = []): Timeline {
  return lanes(bySeq(useEvents(), answer));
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
