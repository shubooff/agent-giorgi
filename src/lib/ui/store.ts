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
// two requests below.
//
// `bootRequest` is the one seam between the boot (U-11) and the slash commands (U-9): a counter
// that `requestBoot()` raises. The overlay replays the boot when it changes, unless a run is in
// progress (spec 02 section 12); the mark and `/replay` call it and know nothing else.

export type TraceView = "events" | "json";

// A command's request to open the drawer (spec 03 section 3.3): `/stack` and `/rules`. DrawerTabs
// acts on each new `n` as the visitor's own open, so focus moves to the tab, or to the element whose
// id is `anchor` inside the panel when there is one.
export type DrawerRequest = {
  readonly n: number;
  readonly tab: DrawerTab;
  readonly anchor: string | null;
};

// A sentence for the page's one live region that no run produced: the ask box's live-off hint, or
// `Copied` after the MCP tab's Copy (spec 03 sections 5.4 and 7.2). The region adds one paragraph per new `n`, so a sentence asked for once is
// announced once; the region clears it when a run starts.
export type Announcement = {
  readonly n: number;
  readonly text: string;
};

// The draft card's form, carried into the next contact run by `Start again` (spec 03 section 8.3):
// the visitor's own text, never anything a run produced.
export type ContactCarry = Readonly<Record<"name" | "email" | "message", string>>;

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
  readonly announcement: Announcement | null;
  // Set by `Start again`, taken by the next draft card that shows a pending approval.
  readonly contactCarry: ContactCarry | null;
};

export type UiStoreState = UiFields & {
  // Set any subset of the fields at once: the state route sets a preset in one write, so no
  // island ever renders half of it.
  readonly set: (fields: Partial<UiFields>) => void;
  // `/replay` and the top bar's mark: play the boot sequence again (U-11's overlay reads it).
  readonly requestBoot: () => void;
  readonly requestDrawer: (tab: DrawerTab, anchor: string | null) => void;
  readonly announce: (text: string) => void;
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
    announcement: null,
    contactCarry: null,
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
    announce: (text) => {
      setState((state) => ({ announcement: { n: (state.announcement?.n ?? 0) + 1, text } }));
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

export function useAnnounce(): (text: string) => void {
  return useStore(useUiStore(), (state) => state.announce);
}

// The latest UI fields, read inside a handler or a store subscription without re-rendering.
export function useUiSnapshot(): () => UiFields {
  const store = useUiStore();
  return () => store.getState();
}

// Call `listener` whenever `bootRequest` changes, outside React's render: the overlay replays from
// here, so a request is never lost to a render that batched two of them. Returns the unsubscribe.
export function useBootRequests(): (listener: () => void) => () => void {
  const store = useUiStore();
  return (listener) =>
    store.subscribe((state, previous) => {
      if (state.bootRequest !== previous.bootRequest) listener();
    });
}
