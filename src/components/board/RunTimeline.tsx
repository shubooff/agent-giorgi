"use client";

import type { ReactNode } from "react";
import { displayMs } from "@/lib/replay/stage";
import { useStageSnapshot } from "@/lib/replay/stage-store";
import { useLanes } from "@/lib/run/store";
import { atStage, drawTimeline } from "@/lib/run/timeline";
import type { AgentConfig } from "@/lib/schema";
import { TimelineView } from "./TimelineView";

// Spec 02 section 8, spec 07 section 3.6: the run timeline's island. It reads `lanes()` over the run
// store's events and draws them through TimelineView; with no run it renders the same markup the
// server prerenders (the idle meta, the empty sentence and the axis at zero), so hydration changes
// nothing. The answer channel's ticks (D-044) join through `useLanes()`, which reads the answer
// accumulator (#157).
//
// While a paced run plays, the stage clock (D-053, D-056) draws it at a time between the last
// released event and the next, never past the next: the open segments, the now line, the axis and
// the meta line follow it. The clock is the stage's, not the run's; `lanes()` never sees it.
export function RunTimeline(props: { readonly ui: AgentConfig["ui"]["timeline"] }): ReactNode {
  const timeline = useLanes();
  const stage = useStageSnapshot();
  const stageMs = stage.clock === null ? null : displayMs(timeline.nowMs, stage.clock, stage.ms);
  return (
    <TimelineView ui={props.ui} view={drawTimeline(atStage(timeline, stageMs), props.ui.idle)} />
  );
}
