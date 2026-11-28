"use client";

import { type ReactNode, useRef } from "react";
import { useItemLit } from "@/lib/graph/store";
import { NODE_SELECTOR, useAncestorAttribute } from "./node-attribute";

/**
 * An item chip is lit when a `tool-result` of this run listed its content id in `sourceIds`, and
 * at no other time (spec 11 section 1). It has no status of its own: it is never active, never
 * errors and makes no call, so it carries `data-lit` rather than borrowing the memory enum.
 *
 * It renders the chip's accent bar, which is the element it reaches the chip through.
 */
export function ItemChipState({ itemId }: { itemId: string }): ReactNode {
  const ref = useRef<HTMLSpanElement | null>(null);
  const lit = useItemLit(itemId);
  useAncestorAttribute(ref, NODE_SELECTOR, "data-lit", lit ? "lit" : "idle");
  return <span ref={ref} className="ag-node__accent" data-part="accent" />;
}
