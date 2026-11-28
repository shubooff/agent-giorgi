"use client";

import { useCallback, useSyncExternalStore } from "react";

// The two media queries the stage behaves differently under. Both are read through
// `useSyncExternalStore`, which is what a media query is: an external source with a subscription
// and a snapshot. The server snapshot is `false`, so the server renders the desktop, animated shape
// and the browser corrects it on its first commit without a second render pass.

const SHEET_QUERY = "(max-width: 767px)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => {
        list.removeEventListener("change", onChange);
      };
    },
    [query],
  );
  const snapshot = useCallback(() => window.matchMedia(query).matches, [query]);
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

function serverSnapshot(): boolean {
  return false;
}

/** Below 768px the stage is a bottom sheet: a modal `dialog` that traps focus (spec 07 §3.10). */
export function useMobileSheet(): boolean {
  return useMediaQuery(SHEET_QUERY);
}

/** Under reduced motion the drawer appears at once and no animation object is created (rule 8). */
export function useReducedMotion(): boolean {
  return useMediaQuery(REDUCED_MOTION_QUERY);
}
