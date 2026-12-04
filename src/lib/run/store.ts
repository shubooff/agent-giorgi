"use client";

import {
  createContext,
  createElement,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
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
import { type AnswerState, type AnswerStore, answerOf, createAnswerStore } from "./answer";
import { type Announcements, type AnnounceWords, runAnnouncements } from "./announce";
import { bySeq, lanes, type Timeline } from "./lanes";
import {
  createRunStore,
  type RunStore,
  type RunStoreOptions,
  type RunStoreState,
} from "./run-store";
import {
  type AnswerPaneView,
  answerPane,
  type CardView,
  contextCard,
  drawerStatus,
  drawerStatusParts,
  type GateCard,
  gateCard,
  loopPhase,
  loopSteps,
  mcpCall,
  meter,
  type RunConfig,
  type RunLabel,
  runStateLabel,
  type StatusPart,
  stepCounter,
  thinkLine,
  toolCard,
  traceCount,
} from "./selectors";
import type { CallState, RunState } from "./state";
import { acceptedSince } from "./wires";

export {
  type AnswerEvent,
  createRunStore,
  type RunStore,
  type RunStoreOptions,
  type RunStoreState,
} from "./run-store";

type RunContext = {
  readonly store: RunStore;
  // The answer accumulator (spec 02 §9.3), fed by the run store's `onAnswer` and read by the think
  // line, the Answer tab and the trace count; the run store itself never reads it.
  readonly answers: AnswerStore;
  readonly config: RunConfig;
};

const RunStoreContext = createContext<RunContext | null>(null);

// One store per page, so nothing is shared across navigations (spec 02 §9). The config slice comes
// from the server-rendered page; the selectors read the limits and the cards' idle lines from it.
export function RunStoreProvider(props: {
  config: RunConfig;
  options?: RunStoreOptions;
  children: ReactNode;
}): ReactNode {
  const [stores] = useState(() => {
    const answers = createAnswerStore();
    const onAnswer = props.options?.onAnswer;
    const store = createRunStore({
      onAnswer: (event, run) => {
        answers.getState().add(event, run);
        onAnswer?.(event, run);
      },
    });
    return { store, answers };
  });
  return createElement(
    RunStoreContext.Provider,
    { value: { ...stores, config: props.config } },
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
export function useGate(askText = "", askUnknown = false): GateCard {
  return useRunShallow((run) => gateCard(run, askText, askUnknown));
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

function useAnswerState(): AnswerState {
  return useStore(useRunContext().answers, (state) => state.answer);
}

// The whole run state, for the islands whose view is built from the run and the accumulator
// together; the selectors run in render, so no selector returns a fresh object to the store.
function useRunState(): RunState {
  return useRun((run) => run);
}

export function useThinkLine(idle: string): string {
  return thinkLine(useRunState(), idle, useAnswerState());
}

export function useAnswerPane(): AnswerPaneView {
  return answerPane(useRunState(), useAnswerState());
}

export function useDrawerStatusParts(): readonly StatusPart[] | null {
  return drawerStatusParts(useRunState());
}

export function useTraceCount(): number {
  return traceCount(useRunState(), useAnswerState());
}

// The latest run state, read inside an event handler (the drawer's Esc reads whether an approval is
// pending) without re-rendering on every event.
export function useRunSnapshot(): () => RunState {
  const { store } = useRunContext();
  return () => store.getState().run;
}

// Calls `listener` on every change of run state, synchronously inside `apply`, with the state
// before and after. The drawer opens and closes on run transitions this way (spec 03 section 5.1),
// in event order, so the state route's own drawer setting, written after its run, comes last.
export function useRunTransition(listener: (next: RunState, previous: RunState) => void): void {
  const { store } = useRunContext();
  useEffect(
    () => store.subscribe((next, previous) => listener(next.run, previous.run)),
    [store, listener],
  );
}

// The same for the answer channel: the drawer opens on the first card of a run (spec 07 §4.1).
export function useAnswerTransition(
  listener: (next: AnswerState, previous: AnswerState) => void,
): void {
  const { answers } = useRunContext();
  useEffect(
    () => answers.subscribe((next, previous) => listener(next.answer, previous.answer)),
    [answers, listener],
  );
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
// answer channel's `text-delta` and `block` events, which never enter the run state (rule 2), come
// from the answer accumulator, the current run's only, and are ticked on the events row (D-044,
// #157); no segment reads them.
export function useLanes(): Timeline {
  const answer = answerOf(
    useAnswerState(),
    useRun((run) => run.runId),
  );
  return lanes(bySeq(useEvents(), answer.events));
}

export function useDrawerStatus(): string | null {
  return useRun(drawerStatus);
}

export function useApproval(): RunState["approval"] {
  return useRun((run) => run.approval);
}

// The MCP tab's recorded call (U-12): the reducer's own call object, so the reference is stable.
export function useMcpCall(): CallState | null {
  return useRun(mcpCall);
}

export function useEvents(): RunState["events"] {
  return useRun((run) => run.events);
}

export function useDropped(): number {
  return useRun((run) => run.dropped);
}

// The Trace tab's list: every event of the current run in `seq` order, the run store's accepted
// events with the answer accumulator's `text-delta` and `block` of the same run (spec 03 §7.1).
export function useTraceEvents(): readonly AgentEvent[] {
  const answer = answerOf(
    useAnswerState(),
    useRun((run) => run.runId),
  );
  return bySeq(useEvents(), answer.events);
}

// What the live region says, built from the accepted events in the island's render (spec 03 §7.2).
// The fold re-runs once per accepted event; the React Compiler memoises it on the events.
export function useAnnouncements(words: AnnounceWords): Announcements {
  return runAnnouncements(useEvents(), words);
}

// The events that start tickets (spec 02 section 11.2). A ticket starts once per accepted event, so
// the island needs every event the reducer accepted, in order, even when a source applies several
// within one render (the state route's instant pacer does): the listener runs synchronously inside
// `apply`, like `useRunTransition`, with only the newly accepted events (`acceptedSince`).
// `restarted` is true for a new run, whose whole log it then gets.
export type TicketListener = (
  accepted: readonly AgentEvent[],
  run: RunState,
  restarted: boolean,
) => void;

export function useTicketEvents(listener: TicketListener): void {
  const { store } = useRunContext();
  useEffect(
    () =>
      store.subscribe((next, previous) => {
        const change = acceptedSince(next.run, previous.run);
        if (change !== null) listener(change.accepted, next.run, change.restarted);
      }),
    [store, listener],
  );
}
