"use client";

import { type ReactNode, useRef } from "react";
import { useOutput } from "@/lib/graph/store";
import { NODE_SELECTOR, useAncestorAttribute } from "./node-attribute";

/**
 * The answer output node. It is a slice of the run state rather than a config node (spec 02
 * section 4.1), so its status is `useOutput()`'s — `idle`, `active` or `done` — and not a node
 * status derived from calls.
 *
 * Its line is the block count the reducer kept, which is the number of `block` events accepted, and
 * the caption until one has arrived.
 */
export function OutputState({ caption }: { caption: string }): ReactNode {
  const ref = useRef<HTMLParagraphElement | null>(null);
  const output = useOutput();
  useAncestorAttribute(ref, NODE_SELECTOR, "data-status", output.status);

  return (
    <p ref={ref} className="ag-node__telemetry" data-part="telemetry" data-telemetry>
      <span>{output.blocks === 0 ? caption : `${output.blocks} BLOCKS`}</span>
    </p>
  );
}
