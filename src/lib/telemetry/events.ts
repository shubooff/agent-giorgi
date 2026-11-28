import type {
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

// The stage's footer (spec 03 section 3, spec 07 section 3.10): the run's totals exactly as
// `run-finish` carried them. A `null` token count is an empty side of the pair, never a zero
// (rule 3), and nothing here is summed — `totalMs` and `steps` are the event's own fields.
export function runFinishTelemetry(usage: Usage, totalMs: number): string {
  const input = usage.inputTokens === null ? "" : String(usage.inputTokens);
  const output = usage.outputTokens === null ? "" : String(usage.outputTokens);
  return [
    `${totalMs}ms`,
    `${input}/${output} TOK`,
    `${usage.steps} STEPS`,
    usage.finishReason,
  ].join(" · ");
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
