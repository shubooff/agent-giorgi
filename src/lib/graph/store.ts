"use client";

import { createContext, createElement, type ReactNode, useContext, useMemo, useState } from "react";
import { useStore } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { createStore, type StoreApi } from "zustand/vanilla";
import type {
  AgentConfig,
  AgentEvent,
  AgentPhase,
  ContactDraft,
  EvalCheck,
  EvalVerdict,
  Usage,
} from "@/lib/schema";
import { reduce } from "./reducer";
import {
  type CallState,
  callList,
  type CheckState,
  type EdgeState,
  type EvalCheckName,
  type Focus,
  initialState,
  type NodeStatus,
  type OutputState,
  pendingApprovalCall,
  type RunAttr,
  runAttr,
  type RunState,
  type StepRow,
} from "./state";

export type GraphState = {
  readonly run: RunState;
  // The one mutator (rule 2). Nothing else writes graph state, and the only thing it takes is an
  // event of the union, so streaming text cannot reach the graph.
  readonly apply: (event: AgentEvent) => void;
};

export type GraphStore = StoreApi<GraphState>;

export function createGraphStore(config: AgentConfig): GraphStore {
  return createStore<GraphState>()((set, get) => ({
    run: initialState(config),
    apply: (event: AgentEvent) => {
      const next = reduce(get().run, event);
      if (next === get().run) return;
      set({ run: next });
    },
  }));
}

const GraphStoreContext = createContext<GraphStore | null>(null);

// The store is created once per page, so two runs cannot share state across a navigation (spec 02,
// section 4.3). It is a `.ts` file and the provider is one `createElement` call, because the store
// and its selectors belong together in the file rule 2 names.
export function GraphStoreProvider(props: { config: AgentConfig; children: ReactNode }): ReactNode {
  const [store] = useState(() => createGraphStore(props.config));
  return createElement(GraphStoreContext.Provider, { value: store }, props.children);
}

export function useGraphStoreApi(): GraphStore {
  const store = useContext(GraphStoreContext);
  if (store === null) {
    throw new Error("useGraphStore must be used within GraphStoreProvider");
  }
  return store;
}

export function useGraphStore<T>(selector: (state: GraphState) => T): T {
  return useStore(useGraphStoreApi(), selector);
}

export function useApply(): (event: AgentEvent) => void {
  return useGraphStore((state) => state.apply);
}

export function useAgentPhase(): AgentPhase {
  return useGraphStore((state) => state.run.phase);
}

export function useRunAttr(): RunAttr {
  return useGraphStore((state) => runAttr(state.run.phase));
}

export function useNodeStatus(slug: string): NodeStatus {
  return useGraphStore((state) => state.run.nodes[slug]?.status ?? "idle");
}

export function useNodeTelemetry(slug: string): string | null {
  return useGraphStore((state) => state.run.nodes[slug]?.telemetry ?? null);
}

export function useEdgePackets(edgeId: string): EdgeState {
  return useGraphStore(
    useShallow((state) => state.run.edges[edgeId] ?? { outbound: 0, inbound: 0 }),
  );
}

export function useItemLit(id: string): boolean {
  return useGraphStore((state) => state.run.items[id] === true);
}

export function useCheck(name: EvalCheckName): CheckState {
  return useGraphStore(useShallow((state) => state.run.checks[name]));
}

export function useFocus(): Focus {
  return useGraphStore((state) => state.run.focus);
}

export function useCalls(): readonly CallState[] {
  return useGraphStore(useShallow((state) => callList(state.run)));
}

export function useOutput(): OutputState {
  return useGraphStore(useShallow((state) => state.run.output));
}

export function useRunSource(): "replay" | "live" | null {
  return useGraphStore((state) => state.run.source);
}

export function useRunMeta(): {
  runId: string | null;
  queryId: string | null;
  prompt: string | null;
  totalMs: number | null;
  usage: Usage | null;
} {
  return useGraphStore(
    useShallow((state) => ({
      runId: state.run.runId,
      queryId: state.run.queryId,
      prompt: state.run.prompt,
      totalMs: state.run.totalMs,
      usage: state.run.usage,
    })),
  );
}

export function usePendingApproval(): {
  callId: string;
  approvalId: string;
  draft: ContactDraft | null;
} | null {
  return useGraphStore(
    useShallow((state) => {
      const call = pendingApprovalCall(state.run);
      if (call === null || call.approvalId === null) return null;
      return { callId: call.callId, approvalId: call.approvalId, draft: call.draft };
    }),
  );
}

export function useEvalChecks(): readonly EvalCheck[] | null {
  return useGraphStore((state) => state.run.evalChecks);
}

export function useVerdict(): EvalVerdict | null {
  return useGraphStore((state) => state.run.verdict);
}

export function useEvents(): readonly AgentEvent[] {
  return useGraphStore((state) => state.run.events);
}

export function useDropped(): number {
  return useGraphStore((state) => state.run.dropped);
}

export function useRunErrorMessage(): string | null {
  return useGraphStore((state) => state.run.errorMessage);
}

export function stepList(run: RunState): readonly StepRow[] {
  return rowsFor(run.events);
}

function rowsFor(events: readonly AgentEvent[]): readonly StepRow[] {
  return events.map((event, index) => ({
    index,
    seq: event.seq,
    atMs: event.atMs,
    type: event.type,
    nodeSlug: "nodeSlug" in event ? event.nodeSlug : null,
    detail: stepDetail(event),
  }));
}

function stepDetail(event: AgentEvent): string | null {
  if (event.type === "tool-result") return event.summary;
  if (event.type === "tool-error" || event.type === "run-error") return event.message;
  if (event.type === "tool-call") return event.tool;
  if (event.type === "eval-result") return event.verdict;
  if (event.type === "block") return event.block.block;
  return null;
}

// Derived from `events`, whose array identity changes once per accepted event, so the timeline
// re-renders once per event rather than once per field (spec 02, section 4.3). The rows are built
// in `useMemo` rather than in the selector, because a selector that builds fresh row objects would
// be unequal to its own previous result on every store change, however it was compared.
export function useStepList(): readonly StepRow[] {
  const events = useEvents();
  return useMemo(() => rowsFor(events), [events]);
}
