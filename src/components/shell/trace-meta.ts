"use client";

import { createContext, createElement, type ReactNode, useContext, useState } from "react";
import type { Trace } from "@/lib/schema";

// What the REPLAY badge needs to know about the run being played and nothing else (spec 03
// section 2): which kind of source it is, and the date or name that kind carries. It is not run
// state. The run store holds a stream of events (rule 2), and a trace's envelope is not one of
// them: a recording date is a property of the file, not of anything that happened in the run. So
// it travels in this small context, which the player's caller writes and the badge reads.
// Ported from `archive/batch-m1` `src/components/replay/trace-meta.ts`, with the scripted kind.
export type TraceMeta =
  | { readonly kind: "recorded"; readonly recordedAt: string }
  | { readonly kind: "sample" }
  | { readonly kind: "scripted" }
  | { readonly kind: "fixture"; readonly name: string };

// A fixture names itself, whatever its envelope says: under the state route the badge says which
// fixture is playing, which is what a test needs. Otherwise a `sample: true` trace never claims a
// date (D-016 applied to runs).
export function traceMetaOf(trace: Trace, fixture: string | null = null): TraceMeta {
  if (fixture !== null) return { kind: "fixture", name: fixture };
  if (trace.sample === true) return { kind: "sample" };
  return { kind: "recorded", recordedAt: trace.recordedAt };
}

type TraceMetaContextValue = {
  readonly meta: TraceMeta | null;
  readonly setMeta: (next: TraceMeta | null) => void;
};

const TraceMetaContext = createContext<TraceMetaContextValue>({
  meta: null,
  setMeta: () => {},
});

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

// The badge's words (spec 03 section 2's table), after the config's `REPLAY`. Kept here, beside
// the envelope it reads, so the words are testable without rendering; the mode is a parameter, and
// only ReplayBadge passes it (rule 4).
export function badgeText(
  word: string,
  mode: "replay" | "live" | null,
  meta: TraceMeta | null,
): string {
  if (mode === "live") return "LIVE";
  if (mode === null || meta === null) return word;
  switch (meta.kind) {
    case "recorded":
      return `${word} · recorded ${meta.recordedAt}`;
    case "sample":
      return `${word} · sample run`;
    case "scripted":
      return `${word} · scripted`;
    case "fixture":
      return `${word} · fixture ${meta.name}`;
  }
}
