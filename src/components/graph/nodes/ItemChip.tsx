import type { ReactNode } from "react";
import type { LayoutNode } from "@/lib/graph/layout";
import { nodeAttributes } from "./node-shell";

/**
 * One content item, beside the memory cluster that holds it. An item two clusters hold has a chip
 * beside each of them, because both clusters do hold it.
 *
 * A chip has no status: it is lit or not, by `data-lit`, when a tool result of this run returned its
 * content id (`useItemLit(id)`, G-5). That is a different question from a node's status — a chip is
 * never active, never errors and makes no call — so it carries its own attribute rather than
 * borrowing the memory enum.
 */
export function ItemChip({ node }: { node: LayoutNode }): ReactNode {
  return (
    <article {...nodeAttributes(node)} className="ag-itemchip" data-lit="idle">
      <span className="ag-node__accent" data-part="accent" />
      <span className="ag-itemchip__id" data-part="item-id">
        {node.itemId}
      </span>
      <h3 className="ag-itemchip__title">{node.label}</h3>
    </article>
  );
}
