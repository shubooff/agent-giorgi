import type { ReactNode } from "react";
import type { LayoutNode } from "@/lib/graph/layout";
import { nodeAttributes } from "./node-shell";

// The mark before a check has run: not a tick, not a cross, and not an empty box either — a middle
// dot, which says the check has no result rather than claiming one.
export const CHECK_IDLE_MARK = "·";

/**
 * One of the evaluator's four checks (spec 07 section 3.5, R10). Its three statuses are `idle`,
 * `pass` and `fail`, which are the `CheckState` of spec 02 section 4.1 and not a node enum: a check
 * is not a node a tool call touches.
 *
 * The detail line is the check's own `detail` from the `eval-result` event, so it is empty until
 * one arrives (rule 3). G-5's client part fills the mark and the detail.
 */
export function CheckNode({ node }: { node: LayoutNode }): ReactNode {
  return (
    <article {...nodeAttributes(node)} className="ag-check" data-status="idle">
      <div className="ag-check__head">
        <h3 className="ag-check__name">{node.label}</h3>
        <span className="ag-check__mark" data-part="mark">
          {CHECK_IDLE_MARK}
        </span>
      </div>
      <p className="ag-check__detail" data-part="telemetry" data-telemetry />
    </article>
  );
}
