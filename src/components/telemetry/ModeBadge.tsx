"use client";

import type { ReactNode } from "react";
import { useTraceMeta } from "@/components/replay/trace-meta";
import { useRunSource } from "@/lib/graph/store";

// The one component that reads `run.source` (rule 4). Everything else on the page behaves the
// same whether a run is replayed or live.
export const IDLE_BADGE = "Replay";

/**
 * The source tag (spec 03 section 2). Before a run it says `Replay` and nothing more: there is no
 * trace, so there is no date and no recording to describe.
 *
 * Once a trace is playing it says which kind it is, and **a hand-written run never claims a
 * date**. `traces/` holds sample runs until A-6 records real ones (D-016's rule for content,
 * applied to runs), and a date on one of those would say it happened.
 */
export function ModeBadge({ fallback = IDLE_BADGE }: { fallback?: string }): ReactNode {
  const source = useRunSource();
  const meta = useTraceMeta();

  const words =
    source === "live"
      ? "Live"
      : meta === null
        ? fallback
        : meta.fixture !== null
          ? `Replay · fixture ${meta.fixture}`
          : meta.sample
            ? "Replay · sample run"
            : `Replay · recorded ${meta.recordedAt}`;

  return (
    <span className="ag-tag" data-part="mode-badge">
      {words}
    </span>
  );
}
