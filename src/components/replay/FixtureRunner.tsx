"use client";

import { useEffect } from "react";
import { startStateRun, type StatePresets } from "@/lib/replay/fixture-states";
import { useApply } from "@/lib/run/store";
import { useSetUi } from "@/lib/ui/store";
import { useSetTraceMeta } from "@/components/shell/trace-meta";

// The page-level mount of the state route (spec 03 section 9.4). It renders nothing and holds no
// state of its own: it brings the page to the requested state on mount and aborts on unmount.
//
// It reads `window.location.search` in an effect rather than `useSearchParams`, because that hook
// opts the route into dynamic rendering and `/` must prerender (rule 9). The presets arrive as a
// prop from the server, and only in a build made with the flag; without them it does nothing.
export function FixtureRunner(props: { presets: StatePresets | null }): null {
  const { presets } = props;
  const apply = useApply();
  const setUi = useSetUi();
  const setMeta = useSetTraceMeta();

  useEffect(() => {
    if (presets === null) return;
    const controller = new AbortController();
    void startStateRun({
      search: window.location.search,
      presets,
      apply,
      setUi,
      setMeta,
      signal: controller.signal,
    });
    return () => {
      controller.abort();
    };
  }, [presets, apply, setUi, setMeta]);

  return null;
}
