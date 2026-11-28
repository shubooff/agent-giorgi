import type { ReactNode } from "react";
import type { LayoutNode } from "@/lib/graph/layout";
import { NodeStatus } from "../state/NodeStatus";
import { OutputState } from "../state/OutputState";
import { nodeAttributes, NODE_VARIANT } from "./node-shell";

/**
 * A memory, evaluator or output node, and — with `line: "caption"` — the two static kinds, the
 * content registry and a machine protocol. The anatomy is spec 02 section 6's: an accent bar, a
 * heading, the URI, and one line below.
 *
 * That line differs by what the node can know:
 *
 * - `telemetry` — the node has a slice in the store, so the line is `NodeStatus`, which also sets
 *   the node's `data-status`. The server renders the node's caption in it, which is what a node
 *   says before a run has touched it.
 * - `output` — the answer node, whose status is `useOutput()`'s and not a node status (spec 02
 *   section 4.1).
 * - `none` — a static node, which is two lines tall and not three: `size.node-registry-h` and
 *   `size.node-protocol-h` are 72, which holds a title and a URI with its padding and no more.
 *   No run touches either, so there is nothing to report; its caption is the inspector's to show
 *   (spec 11 section 6). A third line here is squashed, which the text-line check catches.
 */
export function LeafNode({
  node,
  line = "telemetry",
}: {
  node: LayoutNode;
  line?: "telemetry" | "output" | "none";
}): ReactNode {
  const variant = NODE_VARIANT[node.kind] ?? "";
  const caption = node.caption ?? "";
  return (
    <article {...nodeAttributes(node)} className={`ag-node ${variant}`} data-status="idle">
      <span className="ag-node__accent" data-part="accent" />
      <div className="ag-node__head">
        <h3 className="ag-node__title">{node.label}</h3>
      </div>
      <span className="ag-mono-uri" data-part="uri">
        {node.uri}
      </span>
      {line === "telemetry" ? <NodeStatus slug={node.id} caption={caption} /> : null}
      {line === "output" ? <OutputState caption={caption} /> : null}
    </article>
  );
}
