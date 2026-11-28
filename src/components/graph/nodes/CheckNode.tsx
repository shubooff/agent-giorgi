import type { ReactNode } from "react";
import type { LayoutNode } from "@/lib/graph/layout";
import { CheckState } from "../state/CheckState";
import { EVAL_CHECK_NAMES } from "@/lib/graph/state";
import { nodeAttributes } from "./node-shell";

/**
 * One of the evaluator's four checks (spec 07 section 3.5, R10). Its three statuses are `idle`,
 * `pass` and `fail` — the `CheckState` of spec 02 section 4.1, not a node enum: a check is not a
 * node a tool call touches.
 *
 * Like an item chip it stays an `<article role="group">` rather than the `<button>` spec 11
 * section 6 asks for, for the two reasons `ItemChip` sets out: the inspector it would open does
 * not exist, and a control whose accessible name is the URI exactly fails WCAG 2.5.3.
 */
export function CheckNode({ node }: { node: LayoutNode }): ReactNode {
  // `layout.ts` sets `checkName` on every node of this kind, so the fallback cannot be reached;
  // it names the first check rather than widening the type to allow a node without one.
  const name = node.checkName ?? EVAL_CHECK_NAMES[0] ?? "schema";
  return (
    <article {...nodeAttributes(node)} className="ag-check" data-status="idle">
      <CheckState name={name} label={node.label} />
    </article>
  );
}
