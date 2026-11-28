import type { ReactNode } from "react";
import { CONTACT_TOOL, type LayoutNode } from "@/lib/graph/layout";
import { nodeAttributes } from "./node-shell";

export const IO_EMPTY = "—";

/**
 * A tool node: the body, then the `IN / OUT` strip in space `layout.ts` always reserves, and under
 * the contact node the approve-and-deny panel in space it also always reserves (D-020, R13).
 *
 * The strip's two values are the call record's — the input of the `tool-call` and the summary of
 * the `tool-result` — so until a run has made one they are an em dash rather than a made-up
 * signature (rule 3). G-5's client part fills them.
 *
 * **The approval panel is inert here.** It is in the server HTML with both buttons disabled and out
 * of the tab order, which reserves its space and its markup; R-4 (#26) gives it the pending state,
 * the `APPROVE` action that `dispatchContact()` ends in, and its place in the tab order.
 */
export function ToolNode({ node }: { node: LayoutNode }): ReactNode {
  const isContact = node.tool === CONTACT_TOOL;
  return (
    // The strip's colour follows the tool's status, and the design system reads that from the
    // wrapper (`.ag-tool[data-status="active"] .ag-io__line`), so the attribute is here as well as
    // on the node element. The node element is still the one `data-node-id` names.
    <div className="ag-tool" data-status="idle">
      <article {...nodeAttributes(node)} className="ag-node ag-node--tool" data-status="idle">
        <span className="ag-node__accent" data-part="accent" />
        <div className="ag-node__head">
          <h3 className="ag-node__title">{node.label}</h3>
        </div>
        <span className="ag-mono-uri" data-part="uri">
          {node.uri}
        </span>
        <p className="ag-node__telemetry" data-part="telemetry" data-telemetry>
          <span>{node.caption}</span>
        </p>
      </article>
      <div className="ag-io" data-part="io" aria-hidden="true">
        <span className="ag-io__line" data-io="in">
          <span className="ag-io__key">IN</span>
          <span className="ag-io__val">{IO_EMPTY}</span>
        </span>
        <span className="ag-io__line" data-io="out">
          <span className="ag-io__key">OUT</span>
          <span className="ag-io__val">{IO_EMPTY}</span>
        </span>
      </div>
      {isContact ? (
        <div className="ag-approval" data-part="approval-panel" aria-hidden="true">
          <button type="button" className="ag-btn ag-btn--approve" tabIndex={-1} disabled>
            Approve and send
          </button>
          <button type="button" className="ag-btn ag-btn--deny" tabIndex={-1} disabled>
            Deny
          </button>
        </div>
      ) : null}
    </div>
  );
}
