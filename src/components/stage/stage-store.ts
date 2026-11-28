"use client";

import { createContext, createElement, type ReactNode, useContext, useState } from "react";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import type { AgentEvent } from "@/lib/schema";

// The stage's own state, which is exactly one thing: the narrative the model streamed.
//
// `text-delta` never reaches the graph store (rule 2, and `reduce` returns the same state by
// reference for it), so the prose has to be accumulated somewhere else — spec 03 section 3 says
// "accumulated outside the graph store", and this is that place. Everything else the stage shows is
// read from the graph store's selectors, including the blocks, which arrive as `block` events and
// are therefore in `run.events`.
//
// It is a store rather than React state in the stage because the writer is the run source and the
// reader is the stage, and the two are siblings. It is created per provider, like the graph store,
// so nothing is shared between two renders of the page on the server (rule 18).

export type StageState = {
  readonly narrative: string;
  readonly runId: string | null;
  readonly applyToStage: (event: AgentEvent) => void;
};

export type StageStore = StoreApi<StageState>;

export function createStageStore(): StageStore {
  return createStore<StageState>()((set, get) => ({
    narrative: "",
    runId: null,
    applyToStage: (event: AgentEvent) => {
      if (event.type === "run-start") {
        if (get().runId === event.runId) return;
        set({ narrative: "", runId: event.runId });
        return;
      }
      if (event.type !== "text-delta") return;
      set({ narrative: get().narrative + event.text });
    },
  }));
}

const StageStoreContext = createContext<StageStore | null>(null);

export function StageStoreProvider(props: { children: ReactNode }): ReactNode {
  const [store] = useState(createStageStore);
  return createElement(StageStoreContext.Provider, { value: store }, props.children);
}

function useStageStoreApi(): StageStore {
  const store = useContext(StageStoreContext);
  if (store === null) {
    throw new Error("the stage's hooks must be used within StageStoreProvider");
  }
  return store;
}

export function useNarrative(): string {
  return useStore(useStageStoreApi(), (state) => state.narrative);
}

/**
 * The seam a run source uses beside the graph store's `apply`: the source hands every event to
 * both, so neither has to know about the other. Spec 03 section 1's "each one calls
 * `store.apply(event)` for every event in order" still holds — this is the stage's channel beside
 * that call. The returned function is the store's own method, so it is stable across renders and a
 * run started in an effect is not restarted by one.
 */
export function useApplyToStage(): (event: AgentEvent) => void {
  return useStore(useStageStoreApi(), (state) => state.applyToStage);
}
