"use client";

import { useEffect } from "react";
import { useApply } from "@/lib/graph/store";
import { startFixtureRun } from "@/lib/replay/fixture-hook";
import { traceMetaOf, useSetTraceMeta } from "./trace-meta";

// The page-level mount of the fixture hook (spec 03, section 7.2). It renders nothing and it has no
// state of its own: it starts the player on mount and aborts it on unmount.
//
// It reads `window.location.search` in an effect rather than `useSearchParams`, because that hook
// opts the route into dynamic rendering and `/` must prerender (rule 9). A test-only hook is not a
// reason to make the page dynamic.
export function FixtureRunner(): null {
  const apply = useApply();
  const setMeta = useSetTraceMeta();

  useEffect(() => {
    const controller = new AbortController();
    void startFixtureRun({
      apply,
      search: window.location.search,
      signal: controller.signal,
      // The badge names the fixture rather than a recording date: a fixture is neither recorded
      // nor a sample of the real thing, and saying which one is playing is what a test needs.
      onTrace: (trace, fixture) => {
        setMeta(traceMetaOf(trace, fixture));
      },
    });
    return () => {
      controller.abort();
    };
  }, [apply, setMeta]);

  return null;
}
