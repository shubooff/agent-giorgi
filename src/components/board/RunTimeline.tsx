"use client";

import type { ReactNode } from "react";
import { useLanes } from "@/lib/run/store";
import { drawTimeline } from "@/lib/run/timeline";
import type { AgentConfig } from "@/lib/schema";
import { TimelineView } from "./TimelineView";

// Spec 02 section 8, spec 07 section 3.6: the run timeline's island. It reads `lanes()` over the run
// store's events and draws them through TimelineView; with no run it renders the same markup the
// server prerenders (the idle meta, the empty sentence and the axis at zero), so hydration changes
// nothing. The answer channel's ticks (D-044) join through `useLanes(answer)` once the answer
// accumulator exists in this branch (#157).
export function RunTimeline(props: { readonly ui: AgentConfig["ui"]["timeline"] }): ReactNode {
  return <TimelineView ui={props.ui} view={drawTimeline(useLanes(), props.ui.idle)} />;
}
