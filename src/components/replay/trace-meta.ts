"use client";

import { createContext, createElement, type ReactNode, useContext, useState } from "react";
import type { Trace } from "@/lib/schema";

/**
 * What the mode badge needs to know about the run being played, and nothing else: whether the
 * trace was recorded or written by hand, and the date it carries.
 *
 * It is **not** in the graph store. The store holds the run, which is a stream of `AgentEvent`s
 * (rule 2), and a trace's envelope is not one of them: a recording date is a property of the file,
 * not of anything that happened in the run. So it lives here, in one small context the player
 * writes and the badge reads.
 */
export type TraceMeta = {
  readonly sample: boolean;
  readonly recordedAt: string;
  // Set only on the test hook's path, where the badge names the fixture instead (spec 03 §2).
  readonly fixture: string | null;
};

export function traceMetaOf(trace: Trace, fixture: string | null = null): TraceMeta {
  return { sample: trace.sample === true, recordedAt: trace.recordedAt, fixture };
}

export type TraceMetaStore = {
  readonly meta: TraceMeta | null;
  readonly setMeta: (next: TraceMeta | null) => void;
};

const TraceMetaContext = createContext<TraceMetaStore>({ meta: null, setMeta: () => {} });

export function TraceMetaProvider(props: { children: ReactNode }): ReactNode {
  const [meta, setMeta] = useState<TraceMeta | null>(null);
  return createElement(TraceMetaContext.Provider, { value: { meta, setMeta } }, props.children);
}

export function useTraceMeta(): TraceMeta | null {
  return useContext(TraceMetaContext).meta;
}

export function useSetTraceMeta(): (next: TraceMeta | null) => void {
  return useContext(TraceMetaContext).setMeta;
}
