import type { ReactNode } from "react";
import { registry } from "@/lib/content/registry";
import { RunTimeline } from "./RunTimeline";

// Spec 02 section 1, spec 07 section 3.6: the run timeline. The page prerenders the island with no
// run — its head, the empty-state sentence and the axis at zero — and the island draws the lanes from
// lanes(events) while a run plays and after it.
export function TimelineCard(): ReactNode {
  return <RunTimeline ui={registry.config.ui.timeline} />;
}
