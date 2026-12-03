"use client";

import { createContext, createElement, type ReactNode, useContext, useState } from "react";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import type { DrawerTab } from "@/lib/schema";

// The UI store of spec 02 section 9.2: what is not telemetry. It holds the drawer, the tab, the
// ask box's text, whether the boot has been seen and the Trace tab's view, and nothing a run
// produced: no count, status or timing (rule 2). Components write it directly; it imports nothing
// from `src/lib/run/` and never names the event schema, which `pnpm check:rules` asserts.
//
// U-4 creates it because the state route (spec 03 section 9.2) sets the drawer and its tab. The
// drawer's tabs (U-7, DrawerTabs) read and write `drawerOpen` and `tab`; the ask box and the boot
// arrive with their own tasks and extend it there.

export type TraceView = "events" | "json";

export type UiFields = {
  readonly drawerOpen: boolean;
  readonly tab: DrawerTab;
  readonly askText: string;
  readonly bootSeen: boolean;
  readonly traceView: TraceView;
};

export type UiStoreState = UiFields & {
  // Set any subset of the fields at once: the state route sets a preset in one write, so no
  // island ever renders half of it.
  readonly set: (fields: Partial<UiFields>) => void;
};

export type UiStore = StoreApi<UiStoreState>;

export function initialUi(): UiFields {
  return { drawerOpen: false, tab: "answer", askText: "", bootSeen: false, traceView: "events" };
}

export function createUiStore(initial: Partial<UiFields> = {}): UiStore {
  return createStore<UiStoreState>()((setState) => ({
    ...initialUi(),
    ...initial,
    set: (fields) => {
      setState(fields);
    },
  }));
}

const UiStoreContext = createContext<UiStore | null>(null);

// One store per page, like the run store (spec 02 section 9).
export function UiStoreProvider(props: { children: ReactNode }): ReactNode {
  const [store] = useState(() => createUiStore());
  return createElement(UiStoreContext.Provider, { value: store }, props.children);
}

function useUiStore(): UiStore {
  const store = useContext(UiStoreContext);
  if (store === null) throw new Error("UI hooks must be used within UiStoreProvider");
  return store;
}

export function useUi<T>(selector: (state: UiFields) => T): T {
  return useStore(useUiStore(), selector);
}

export function useSetUi(): (fields: Partial<UiFields>) => void {
  return useStore(useUiStore(), (state) => state.set);
}

// The latest UI fields, read inside a handler or a store subscription without re-rendering: the
// drawer opens on a run's first card only if it is closed (spec 07 section 4.1).
export function useUiSnapshot(): () => UiFields {
  const store = useUiStore();
  return () => store.getState();
}
