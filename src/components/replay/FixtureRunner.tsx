"use client";

import { useEffect } from "react";
import { useApplyToStage } from "@/components/stage/stage-store";
import { useApply } from "@/lib/graph/store";
import { startFixtureRun } from "@/lib/replay/fixture-hook";

// The page-level mount of the fixture hook (spec 03, section 7.2). It renders nothing and it has no
// state of its own: it starts the player on mount and aborts it on unmount.
//
// It reads `window.location.search` in an effect rather than `useSearchParams`, because that hook
// opts the route into dynamic rendering and `/` must prerender (rule 9). A test-only hook is not a
// reason to make the page dynamic.
export function FixtureRunner(): null {
  const apply = useApply();
  // The stage's narrative channel beside the graph's (spec 03 section 3): `text-delta` never
  // reaches the graph store, so a source hands every event to both.
  const applyToStage = useApplyToStage();

  useEffect(() => {
    const controller = new AbortController();
    void startFixtureRun({
      apply: (event) => {
        apply(event);
        applyToStage(event);
      },
      search: window.location.search,
      signal: controller.signal,
    });
    return () => {
      controller.abort();
    };
  }, [apply, applyToStage]);

  return null;
}
