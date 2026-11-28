import type { ReactNode } from "react";
import type { LayoutNode } from "@/lib/graph/layout";
import type { AgentConfig } from "@/lib/schema";
import { AgentRail, AgentState } from "../state/AgentState";
import { nodeAttributes } from "./node-shell";

/**
 * The core agent node (spec 07 section 3.1), server-rendered: the status dot, the URI, the role
 * badge, and below the body the rail in space `layout.ts` always reserves.
 *
 * The pill, the footer and the rail are the one client part each: they read `useAgentPhase()` and
 * the run's own meta, and the server renders them at `IDLE` so the page is right before any script
 * (spec 02 section 6).
 */
export function AgentNode({
  node,
  config,
  toolCount,
}: {
  node: LayoutNode;
  config: AgentConfig;
  toolCount: number;
}): ReactNode {
  return (
    <div className="ag-agent">
      <article
        {...nodeAttributes(node)}
        className="ag-node ag-node--agent"
        data-status="idle"
        data-phase="IDLE"
      >
        <div className="ag-node__head">
          <span className="ag-dot" data-part="status-dot" />
          <span className="ag-node__uri" data-part="uri">
            {node.uri}
          </span>
        </div>
        <div className="ag-node__row">
          <h3 className="ag-badge" data-part="role-badge">
            {config.identity.role}
          </h3>
        </div>
        <AgentState model={config.model.id} toolCount={toolCount} />
      </article>
      <AgentRail />
    </div>
  );
}
