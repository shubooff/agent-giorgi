import { Fragment, type ReactNode } from "react";
import type { LayoutNode } from "@/lib/graph/layout";
import type { AgentConfig } from "@/lib/schema";
import { nodeAttributes } from "./node-shell";

// The agent's rail: three steps in the order a run goes through them, in space `layout.ts` always
// reserves below the body, so lighting one never moves anything. The words are the phases' own,
// shortened to one each, and the step that is lit comes from `useAgentPhase()` (G-5).
export const RAIL_STEPS: readonly string[] = Object.freeze(["PLAN", "ROUTE", "SYNTHESIZE"]);

/**
 * The core agent node (spec 07 section 3.1), server-rendered in its idle state: the status dot, the
 * URI, the role badge, the phase pill at `IDLE` and the footer.
 *
 * The footer's idle words are the model id and the number of tool nodes, both read from the
 * configuration. Spec 07 section 3.1 drafted a longer line, with `--ms` where a duration will be
 * and the word `READY` at the end; both are gone and the spec is corrected here. The dashes are a
 * placeholder for a number nobody has measured, which rule 3 asks to leave out rather than mark,
 * and the full sentence is 39 characters, which does not fit 280px at the telemetry size — it was
 * ellipsised mid-word at 1440 × 900 before this was shortened.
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
  const model = config.model.id.toUpperCase();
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
        <span className="ag-pill" data-part="phase-pill">
          IDLE
        </span>
        <p className="ag-node__footer" data-part="telemetry" data-telemetry>
          <span>{`MODEL: ${model} · ${String(toolCount)} TOOLS`}</span>
        </p>
      </article>
      <div className="ag-rail" data-part="rail" aria-hidden="true">
        {RAIL_STEPS.map((step, index) => (
          /* A fragment, because a step and its separator are both flex children of the rail. */
          <Fragment key={step}>
            <span className="ag-rail__step" data-rail-step={step} data-status="idle">
              {step}
            </span>
            {index < RAIL_STEPS.length - 1 ? <span className="ag-rail__sep" /> : null}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
