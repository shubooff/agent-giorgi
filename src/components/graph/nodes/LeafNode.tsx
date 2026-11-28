import type { ReactNode } from "react";
import type { LayoutNode } from "@/lib/graph/layout";
import { nodeAttributes, NODE_VARIANT } from "./node-shell";

/**
 * A memory, evaluator or output node, and — with `telemetry: false` — the two static kinds, the
 * content registry and a machine protocol. The anatomy is spec 02 section 6's: an accent bar, a
 * heading, the URI, and one line below.
 *
 * On a node a run can touch, that line is the telemetry line: the server renders the node's own
 * caption in it, and G-5's client part replaces the text when an event supplies one. On a static
 * node there is no run to report, so the line is a `caption` and carries no `data-telemetry` —
 * a caption marked as telemetry would be a number nobody measured (rule 3).
 */
export function LeafNode({
  node,
  telemetry = true,
  status = "idle",
}: {
  node: LayoutNode;
  telemetry?: boolean;
  status?: string;
}): ReactNode {
  const variant = NODE_VARIANT[node.kind] ?? "";
  return (
    <article {...nodeAttributes(node)} className={`ag-node ${variant}`} data-status={status}>
      <span className="ag-node__accent" data-part="accent" />
      <div className="ag-node__head">
        <h3 className="ag-node__title">{node.label}</h3>
      </div>
      <span className="ag-mono-uri" data-part="uri">
        {node.uri}
      </span>
      {telemetry ? (
        <p className="ag-node__telemetry" data-part="telemetry" data-telemetry>
          <span>{node.caption}</span>
        </p>
      ) : (
        <p className="ag-node__telemetry" data-part="caption">
          <span>{node.caption}</span>
        </p>
      )}
    </article>
  );
}
