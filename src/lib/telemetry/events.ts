import type {
  AgentPhase,
  EvalCheck,
  EvalVerdict,
  NodeKind,
  ToolCallEvent,
  ToolErrorEvent,
  ToolResultEvent,
  Usage,
} from "@/lib/schema";

// Every string here is built from fields of the event it is given (rule 3). No function in this
// file counts, averages, rounds or reads a clock: a number on screen is a number the run recorded.

const CHECK_WORD: Readonly<Record<EvalCheck["name"], string>> = {
  schema: "SCHEMA",
  grounding: "GROUNDING",
  "tool-use": "TOOL USE",
  completion: "COMPLETION",
};

export const AWAITING_APPROVAL_TELEMETRY = "AWAITING APPROVAL";
export const SENDING_TELEMETRY = "SENDING…";
export const DENIED_TELEMETRY = "DENIED";

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null;
}

export function summariseInput(input: unknown): string {
  if (input === undefined || input === null) return "—";
  if (!isRecord(input)) return String(input);
  const parts = Object.entries(input).map(([key, value]) =>
    isRecord(value) ? `${key}: ${JSON.stringify(value)}` : `${key}: ${String(value)}`,
  );
  return parts.length > 0 ? parts.join(" · ") : "{}";
}

export function toolCallTelemetry(event: ToolCallEvent): string {
  return `${event.tool} · ${summariseInput(event.input)}`;
}

export function toolResultTelemetry(event: ToolResultEvent, kind: NodeKind | undefined): string {
  return kind === "memory"
    ? `${event.itemCount} items · ${event.durationMs}ms`
    : `${event.summary} · ${event.durationMs}ms`;
}

export function toolErrorTelemetry(event: ToolErrorEvent): string {
  return event.message;
}

// The agent node's footer, one line per phase (spec 07 section 3.1). Every number in it is a field
// of an event: `steps` is the count of `tool-call`s the run has made, which the store holds as its
// own call records and is not an estimate; `totalMs` and `usage` are `run-finish`'s own; the error
// line is `run-error`'s own message. A phase with no number of its own keeps the resting line,
// which names the model and how many tools are wired and claims no measurement.
//
// The resting line is deliberately short. Spec 07's draft put `· --ms ·` in the middle and `READY`
// at the end; the dashes stand for a number nobody has measured, which rule 3 asks to leave out
// rather than mark, and the full sentence does not fit `size.node-agent-w` at the telemetry size.
export type AgentFooter = {
  readonly phase: AgentPhase;
  readonly model: string;
  readonly toolCount: number;
  readonly steps: number;
  readonly usage: Usage | null;
  readonly totalMs: number | null;
  readonly errorMessage: string | null;
  readonly firstFailingCheck: EvalCheck["name"] | null;
};

export function agentFooterTelemetry(at: AgentFooter): string {
  const resting = `MODEL: ${at.model.toUpperCase()} · ${at.toolCount} TOOLS`;
  if (at.phase === "ERROR") return at.errorMessage ?? resting;
  if (at.phase === "AWAITING_APPROVAL") return AWAITING_APPROVAL_TELEMETRY;
  if (at.phase === "VERIFIED" || at.phase === "FAILED") {
    if (at.totalMs === null) return resting;
    const tokens =
      at.usage === null
        ? null
        : `${at.usage.inputTokens ?? "?"}/${at.usage.outputTokens ?? "?"} TOK`;
    const steps = at.usage?.steps === undefined ? null : `${at.usage.steps} STEPS`;
    const failing =
      at.phase === "FAILED" && at.firstFailingCheck !== null
        ? CHECK_WORD[at.firstFailingCheck]
        : null;
    return [`${at.totalMs}ms`, tokens, steps, failing].filter((part) => part !== null).join(" · ");
  }
  if (at.phase === "ROUTING") return `${at.steps} STEPS`;
  return resting;
}

// The evaluator's line: every check with its mark, and the first failing check's own `detail` after
// them, so the reason is the evaluator's words rather than ours.
export function verdictTelemetry(checks: readonly EvalCheck[], verdict: EvalVerdict): string {
  const marks = checks.map((check) => `${CHECK_WORD[check.name]} ${check.pass ? "✓" : "✗"}`);
  const line = marks.join(" · ");
  if (verdict === "ungrounded") return `${line} · UNGROUNDED`;
  const firstFailing = checks.find((check) => !check.pass);
  return firstFailing ? `${line} · ${firstFailing.detail}` : line;
}
