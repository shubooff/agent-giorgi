"use client";

import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { displayMs } from "@/lib/replay/stage";
import { useStageSnapshot } from "@/lib/replay/stage-store";
import { useLanes } from "@/lib/run/store";
import { atStage, drawTimeline } from "@/lib/run/timeline";
import { scrollBoxOf, scrollsByKeyboard } from "@/lib/ui/scroll-region";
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
//
// The lanes take focus only while they scroll (#177, D-061). How tall their content is depends on
// the number of rows and the row height in CSS, and how tall their box is on the viewport, so they
// are measured when the rows change and whenever the box resizes, and the stop stays while the
// lanes hold focus and goes when focus leaves them. That is UI state about the box, never shown as
// telemetry; the server renders no tab stop, and with no run the lanes never scroll.
export function RunTimeline(props: { readonly ui: AgentConfig["ui"]["timeline"] }): ReactNode {
  const timeline = useLanes();
  const stage = useStageSnapshot();
  const stageMs = stage.clock === null ? null : displayMs(timeline.nowMs, stage.clock, stage.ms);
  const view = drawTimeline(atStage(timeline, stageMs), props.ui.idle);
  const rows = view.empty ? 0 : view.rows.length;
  const lanesRef = useRef<HTMLElement>(null);
  const [focusable, setFocusable] = useState(false);
  useLayoutEffect(() => {
    const lanes = lanesRef.current;
    if (lanes === null) return undefined;
    // With no run the lanes never scroll (the CSS sees to it); as a guard, the empty drawing is
    // never a tab stop whatever the box measures. Lanes that hold focus keep their stop until focus
    // leaves them, so a resize that stops them scrolling never drops focus to the body (D-061).
    const measure = (focused: boolean): void =>
      setFocusable(focused || (rows > 0 && scrollsByKeyboard(scrollBoxOf(lanes))));
    const remeasure = (): void => measure(document.activeElement === lanes);
    const blurred = (): void => measure(false);
    remeasure();
    const observer = new ResizeObserver(remeasure);
    observer.observe(lanes);
    lanes.addEventListener("blur", blurred);
    return () => {
      observer.disconnect();
      lanes.removeEventListener("blur", blurred);
    };
  }, [rows]);
  return <TimelineView ui={props.ui} view={view} focusable={focusable} lanesRef={lanesRef} />;
}
