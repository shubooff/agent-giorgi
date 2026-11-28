"use client";

import { type ReactNode, useRef } from "react";
import type { EvalCheckName } from "@/lib/graph/state";
import { useCheck } from "@/lib/graph/store";
import { NODE_SELECTOR, useAncestorAttribute } from "./node-attribute";
import { iconFor, StatusIcon } from "./StatusIcon";

// A check has run or it has not. The resting mark is a middle dot, not a tick, a cross or an empty
// box: it says the check has no result rather than claiming one (rule 3).
export const CHECK_MARKS: Readonly<Record<"idle" | "pass" | "fail", string>> = Object.freeze({
  idle: "·",
  pass: "✓",
  fail: "✗",
});

/**
 * One of the evaluator's four checks: its name and its mark, from `useCheck(name)`.
 *
 * **One line, and it fits** (ruling P15). The prototype puts the check's `detail` under the name,
 * clamped to two lines inside a box that holds one, and cuts it mid-line: 16 of padding leaves 40
 * of a `size.node-check-h` of 56, and the name, a gap and two clamped lines come to 44. The detail
 * is not dropped — it is the evaluator's own words and it is already in the verdict node's
 * telemetry line beside this one, and the inspector will show it in full (spec 11 section 6).
 *
 * A failed check is coral **and** carries the triangle, because coral alone is never the signal
 * (ruling P16, spec 07 section 3.7).
 */
export function CheckState({ name, label }: { name: EvalCheckName; label: string }): ReactNode {
  const ref = useRef<HTMLHeadingElement | null>(null);
  const check = useCheck(name);
  useAncestorAttribute(ref, NODE_SELECTOR, "data-status", check.status);
  const icon = iconFor(check.status);

  return (
    <div className="ag-check__head">
      <h3 ref={ref} className="ag-check__name">
        {label}
      </h3>
      <span className="ag-check__mark" data-part="mark">
        {icon === null ? null : <StatusIcon kind={icon} />}
        {CHECK_MARKS[check.status]}
      </span>
    </div>
  );
}
