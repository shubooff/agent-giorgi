"use client";

import { Fragment, type ReactNode, useRef } from "react";
import {
  useAgentPhase,
  useCalls,
  useEvalChecks,
  useRunErrorMessage,
  useRunMeta,
} from "@/lib/graph/store";
import { agentFooterTelemetry } from "@/lib/telemetry/events";
import { NODE_SELECTOR, useAncestorAttribute } from "./node-attribute";
import { iconFor, StatusIcon } from "./StatusIcon";

export const RAIL_STEPS: readonly string[] = Object.freeze(["PLAN", "ROUTE", "SYNTHESIZE"]);

// How far through a run each phase is, so the rail can say which step is running and which are
// behind it. `AWAITING_APPROVAL` sits on the last step rather than past it: the run has not
// finished, it is waiting for a human.
const PHASE_ORDER: Readonly<Record<string, number>> = Object.freeze({
  IDLE: -1,
  PLANNING: 0,
  ROUTING: 1,
  SYNTHESIZING: 2,
  AWAITING_APPROVAL: 2,
  VERIFIED: 3,
  FAILED: 3,
  ERROR: 3,
});

export function railStatus(phase: string, index: number): "idle" | "active" | "done" {
  const at = PHASE_ORDER[phase] ?? -1;
  if (at < 0) return "idle";
  if (at === index) return "active";
  return at > index ? "done" : "idle";
}

const AWAITING_LABEL = "AWAITING APPROVAL";

/**
 * The agent node's phase: `data-phase` on the node, the pill's word and the footer's line. One
 * component for all three, because they are three readings of one slice and the pill and the
 * footer are adjacent in the node's markup.
 *
 * Every number in the footer is a field of an event, through `src/lib/telemetry/`: the step count
 * is the run's own calls, the duration and the token counts are `run-finish`'s, the error line is
 * `run-error`'s message. Nothing is counted or timed here (rule 3).
 */
export function AgentState({ model, toolCount }: { model: string; toolCount: number }): ReactNode {
  const ref = useRef<HTMLSpanElement | null>(null);
  const phase = useAgentPhase();
  const meta = useRunMeta();
  const calls = useCalls();
  const checks = useEvalChecks();
  const errorMessage = useRunErrorMessage();

  useAncestorAttribute(ref, NODE_SELECTOR, "data-phase", phase);

  const footer = agentFooterTelemetry({
    phase,
    model,
    toolCount,
    steps: calls.length,
    usage: meta.usage,
    totalMs: meta.totalMs,
    errorMessage,
    firstFailingCheck: checks?.find((check) => !check.pass)?.name ?? null,
  });

  // Ruling P16 and spec 07 section 3.7: a coral phase is coral **and** its icon **and** its words.
  const icon = iconFor(phase);

  return (
    <Fragment>
      <span ref={ref} className="ag-pill" data-part="phase-pill">
        {icon === null ? null : <StatusIcon kind={icon} />}
        {phase === "AWAITING_APPROVAL" ? AWAITING_LABEL : phase}
      </span>
      <p className="ag-node__footer" data-part="telemetry" data-telemetry>
        {icon === null ? null : <StatusIcon kind={icon} />}
        <span>{footer}</span>
      </p>
    </Fragment>
  );
}

/** The rail below the agent, in space the layout always reserves. Lit by the same one slice. */
export function AgentRail(): ReactNode {
  const phase = useAgentPhase();
  return (
    <div className="ag-rail" data-part="rail" aria-hidden="true">
      {RAIL_STEPS.map((step, index) => (
        /* A fragment, because a step and its separator are both flex children of the rail. */
        <Fragment key={step}>
          <span
            className="ag-rail__step"
            data-rail-step={step}
            data-status={railStatus(phase, index)}
          >
            {step}
          </span>
          {index < RAIL_STEPS.length - 1 ? <span className="ag-rail__sep" /> : null}
        </Fragment>
      ))}
    </div>
  );
}
