"use client";

import type { ReactNode } from "react";
import { useCalls, useGraphStore, useRunMeta } from "@/lib/graph/store";
import { waterfallAxis, waterfallBars, waterfallLabel } from "@/lib/stage/waterfall";

const EXPLANATION = "One bar per tool call, placed and sized by the events' own offsets.";

/**
 * The run waterfall (spec 11 §7). **Not a block**: it is the run's own calls, read from
 * `useCalls()`, so there is no tool output behind it and no `block` event.
 *
 * It renders at the foot of the stage once the run has a `totalMs`, and only when the run made at
 * least one tool call. A run with none renders nothing at all.
 */
export function RunWaterfall(): ReactNode {
  const calls = useCalls();
  const { totalMs } = useRunMeta();
  // Built once by `initialState` and carried through every transition, so this is one stable
  // object and the selector needs no comparison of its own.
  const kindBySlug = useGraphStore((state) => state.run.graph.kindBySlug);
  const bars = waterfallBars(calls, totalMs);

  if (bars.length === 0 || totalMs === null) return null;
  const axis = waterfallAxis(totalMs);

  return (
    <div className="ag-card" data-region="block-waterfall">
      <h3 className="ag-title">Run waterfall</h3>
      <span className="ag-mono-telemetry">{EXPLANATION}</span>
      <div className="ag-wf">
        {bars.map((bar) => (
          <div key={bar.callId}>
            <div className="ag-wf__row">
              <span className="ag-mono-telemetry">{bar.nodeSlug}</span>
              <div className="ag-wf__track">
                <div
                  className="ag-wf__bar"
                  data-kind={kindBySlug[bar.nodeSlug] ?? "tool"}
                  data-state={bar.state}
                  style={{ left: `${bar.leftPercent}%`, width: `${bar.widthPercent}%` }}
                />
              </div>
            </div>
            <div className="ag-wf__row">
              <span />
              <span className="ag-mono-telemetry">{waterfallLabel(bar)}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="ag-wf__axis">
        <span>{axis.start}</span>
        <span>{axis.end}</span>
      </div>
    </div>
  );
}
