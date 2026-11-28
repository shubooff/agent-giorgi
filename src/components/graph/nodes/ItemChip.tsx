import type { ReactNode } from "react";
import type { LayoutNode } from "@/lib/graph/layout";
import { ItemChipState } from "../state/ItemChipState";
import { nodeAttributes } from "./node-shell";

/**
 * One content item, beside the memory cluster that holds it. An item two clusters hold has a chip
 * beside each of them, because both clusters do hold it.
 *
 * **It is an `<article role="group">`, not a `<button>`, and that is a departure from spec 11
 * section 6** — reported back rather than taken quietly. Spec 11 asks for a plain `<button>`
 * because a chip exists to be inspected, and `button` would be the honest role for a control. Two
 * things are true today and both point the other way:
 *
 * 1. The inspector is spec 11's and is not built, so a `<button>` here opens nothing. A control
 *    that does nothing is the less honest of the two roles, not the more.
 * 2. Built as a `<button>` it **fails WCAG 2.5.3** and axe reports it as serious:
 *    `label-content-name-mismatch`, because a control's accessible name must contain its visible
 *    text and the name is the URI exactly (`adr://adr-002`), which does not contain the item's
 *    title. Measured on the idle page with six chips flagged.
 *
 * So the role changes when the inspector lands, and the accessible-name contract — spec 02
 * section 6's and `docs/design/BRIEF.md` section 7.3's "the URI, exactly" — has to be revisited
 * in the same breath, because the two cannot both hold for a control.
 */
export function ItemChip({ node }: { node: LayoutNode }): ReactNode {
  return (
    <article {...nodeAttributes(node)} className="ag-itemchip" data-lit="idle">
      <ItemChipState itemId={node.itemId ?? ""} />
      <span className="ag-itemchip__id" data-part="item-id">
        {node.itemId}
      </span>
      <span className="ag-itemchip__title">{node.label}</span>
    </article>
  );
}
