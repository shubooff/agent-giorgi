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
// drawer's tabs (U-7, DrawerTabs) read and write `drawerOpen` and `tab`; the ask box (U-9) writes
// `askText` and `askUnknown`, and asks the drawer and the boot for what its commands do through the
// two requests below; the boot (U-11) extends it with its own fields.

export type TraceView = "events" | "json";

// A command's request to open the drawer (spec 03 section 3.3): `/stack` and `/rules`. DrawerTabs
// acts on each new `n` as the visitor's own open, so focus moves to the tab, or to the element whose
// id is `anchor` inside the panel when there is one.
export type DrawerRequest = {
  readonly n: number;
  readonly tab: DrawerTab;
  readonly anchor: string | null;
};

export type UiFields = {
  readonly drawerOpen: boolean;
  readonly tab: DrawerTab;
  readonly askText: string;
  // A command that matched none, or several: the gate reads `unknown · try /help` until the box
  // changes (spec 03 section 3.3).
  readonly askUnknown: boolean;
  readonly bootSeen: boolean;
  readonly traceView: TraceView;
  // Incremented by `requestBoot()`; U-11's boot overlay replays when it changes (spec 02 section 12).
  readonly bootRequest: number;
  readonly drawerRequest: DrawerRequest | null;
};

export type UiStoreState = UiFields & {
  // Set any subset of the fields at once: the state route sets a preset in one write, so no
  // island ever renders half of it.
  readonly set: (fields: Partial<UiFields>) => void;
  // `/replay` and the top bar's mark: play the boot sequence again (U-11's overlay reads it).
  readonly requestBoot: () => void;
  readonly requestDrawer: (tab: DrawerTab, anchor: string | null) => void;
};

export type UiStore = StoreApi<UiStoreState>;

export function initialUi(): UiFields {
  return {
    drawerOpen: false,
    tab: "answer",
    askText: "",
    askUnknown: false,
    bootSeen: false,
    traceView: "events",
    bootRequest: 0,
    drawerRequest: null,
  };
}

export function createUiStore(initial: Partial<UiFields> = {}): UiStore {
  return createStore<UiStoreState>()((setState) => ({
    ...initialUi(),
    ...initial,
    set: (fields) => {
      setState(fields);
    },
    requestBoot: () => {
      setState((state) => ({ bootRequest: state.bootRequest + 1 }));
    },
    requestDrawer: (tab, anchor) => {
      setState((state) => ({
        drawerRequest: { n: (state.drawerRequest?.n ?? 0) + 1, tab, anchor },
      }));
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

export function useRequestBoot(): () => void {
  return useStore(useUiStore(), (state) => state.requestBoot);
}

export function useRequestDrawer(): (tab: DrawerTab, anchor: string | null) => void {
  return useStore(useUiStore(), (state) => state.requestDrawer);
}

// The latest UI fields, read inside a handler or a store subscription without re-rendering: the
// drawer opens on a run's first card only if it is closed (spec 07 section 4.1).
export function useUiSnapshot(): () => UiFields {
  const store = useUiStore();
  return () => store.getState();
}
